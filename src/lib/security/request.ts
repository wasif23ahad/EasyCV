export class ServiceError extends Error {
  constructor(public readonly status: number, public readonly code: string, message: string, public readonly details?: Record<string, unknown>) {
    super(message);
  }
}

export const JSON_BODY_LIMIT = 5 * 1024 * 1024;
export const MULTIPART_BODY_LIMIT = 6 * 1024 * 1024;

/** Count bytes as they arrive; Content-Length alone does not cover chunked uploads. */
export async function readBoundedBody(request: Request, limit: number, timeoutMs = 10_000): Promise<Uint8Array> {
  const declared = request.headers.get("content-length");
  if (declared && (!/^\d+$/.test(declared) || Number(declared) > limit)) {
    void request.body?.cancel().catch(() => {});
    throw new ServiceError(413, "request_too_large", "Request body exceeds the allowed size.");
  }
  if (!request.body) return new Uint8Array();
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const expired = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new ServiceError(408, "request_timeout", "Request body timed out."));
      void reader.cancel().catch(() => {});
    }, timeoutMs);
  });
  try {
    while (true) {
      const { done, value } = await Promise.race([reader.read(), expired]);
      if (done) break;
      size += value.byteLength;
      if (size > limit) throw new ServiceError(413, "request_too_large", "Request body exceeds the allowed size.");
      chunks.push(value);
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
    return bytes;
  } finally {
    clearTimeout(timer);
    void reader.cancel().catch(() => {});
  }
}

export function serviceErrorResponse(error: ServiceError): Response {
  return Response.json({ error: error.code, message: error.message, ...error.details }, {
    status: error.status,
    headers: { "Cache-Control": "no-store", ...(error.status === 429 ? { "Retry-After": "30" } : {}) },
  });
}

/** Buffer only after enforcing the streaming cap, before JSON or multipart parsing. */
export function withRequestLimits<C>(handler: (request: Request, context: C) => Promise<Response>) {
  return async (request: Request, context: C): Promise<Response> => {
    try {
      if (request.body) {
        const limit = request.headers.get("content-type")?.includes("multipart/form-data") ? MULTIPART_BODY_LIMIT : JSON_BODY_LIMIT;
        const body = await readBoundedBody(request, limit);
        request = new Request(request.url, { method: request.method, headers: request.headers, body: Buffer.from(body), signal: request.signal });
      }
      const response = await handler(request, context);
      response.headers.set("Cache-Control", "no-store");
      return response;
    } catch (error) {
      if (error instanceof ServiceError) return serviceErrorResponse(error);
      // Do not disclose database queries, paths, document content or credentials.
      console.error("[api] request failed", error instanceof Error ? error.name : "UnknownError");
      return Response.json({ error: "internal_error", message: "Unable to complete this request." }, { status: 500, headers: { "Cache-Control": "no-store" } });
    }
  };
}
