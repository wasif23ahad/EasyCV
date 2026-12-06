import readline from "node:readline";

/**
 * Normalize an EasyCV base URL or `/mcp` URL into the canonical endpoint URL.
 * @param {string | undefined} rawUrl
 * @returns {string}
 */
export function resolveMcpEndpoint(rawUrl) {
  const base = (rawUrl ?? "http://127.0.0.1:3000").trim().replace(/\/+$/, "");
  if (!base) {
    throw new Error("EASYCV_URL must be a valid http(s) URL.");
  }
  const parsed = new URL(base);
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("EASYCV_URL must use http:// or https://.");
  }
  return base.endsWith("/mcp") ? base : `${base}/mcp`;
}

/**
 * Extract JSON-RPC payload strings from either a JSON response or SSE stream.
 * @param {string} contentType
 * @param {string} bodyText
 * @returns {string[]}
 */
export function parseMcpHttpResponseFrames(contentType, bodyText) {
  const trimmed = bodyText.trim();
  if (!trimmed) {
    return [];
  }

  if (contentType.toLowerCase().includes("text/event-stream")) {
    const frames = [];
    let dataBuffer = [];
    for (const line of bodyText.split(/\r?\n/)) {
      if (line.startsWith("data:")) {
        dataBuffer.push(line.slice(5).trimStart());
      } else if (line.trim() === "" && dataBuffer.length > 0) {
        const joined = dataBuffer.join("\n").trim();
        if (joined) frames.push(joined);
        dataBuffer = [];
      }
    }
    if (dataBuffer.length > 0) {
      const joined = dataBuffer.join("\n").trim();
      if (joined) frames.push(joined);
    }
    return frames;
  }

  // Minify single JSON response to one newline-delimited frame for stdio
  const parsed = JSON.parse(trimmed);
  return [JSON.stringify(parsed)];
}

/**
 * Forward one stdio JSON-RPC line to the EasyCV HTTP MCP endpoint.
 * @param {object} options
 * @param {string} options.endpoint
 * @param {string} options.apiKey
 * @param {string} options.rawLine
 * @param {typeof fetch} [options.fetchImpl]
 * @returns {Promise<string[]>}
 */
export async function forwardJsonRpcLine({
  endpoint,
  apiKey,
  rawLine,
  fetchImpl = globalThis.fetch,
}) {
  const line = rawLine.trim();
  if (!line) {
    return [];
  }

  let parsedMessage;
  try {
    parsedMessage = JSON.parse(line);
  } catch {
    return [
      JSON.stringify({
        jsonrpc: "2.0",
        id: null,
        error: { code: -32700, message: "Parse error: invalid JSON on stdin." },
      }),
    ];
  }

  const hasId =
    parsedMessage !== null &&
    typeof parsedMessage === "object" &&
    "id" in parsedMessage &&
    parsedMessage.id !== undefined;

  let response;
  try {
    response = await fetchImpl(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
      },
      body: JSON.stringify(parsedMessage),
    });
  } catch (error) {
    if (!hasId) return [];
    const detail = error instanceof Error ? error.message : String(error);
    return [
      JSON.stringify({
        jsonrpc: "2.0",
        id: parsedMessage.id,
        error: {
          code: -32000,
          message: `EasyCV MCP network error: ${detail}`,
        },
      }),
    ];
  }

  if (response.status === 202 || response.status === 204) {
    return [];
  }

  const bodyText = await response.text();
  const contentType = response.headers.get("content-type") ?? "";

  if (!response.ok) {
    if (!hasId) return [];
    let reason = `HTTP ${response.status}`;
    try {
      const errBody = JSON.parse(bodyText);
      if (errBody && typeof errBody.message === "string") {
        reason = `${reason}: ${errBody.message}`;
      }
    } catch {
      if (bodyText.trim()) {
        reason = `${reason}: ${bodyText.trim().slice(0, 200)}`;
      }
    }
    return [
      JSON.stringify({
        jsonrpc: "2.0",
        id: parsedMessage.id,
        error: { code: -32000, message: `EasyCV MCP ${reason}` },
      }),
    ];
  }

  try {
    return parseMcpHttpResponseFrames(contentType, bodyText);
  } catch (error) {
    if (!hasId) return [];
    const detail = error instanceof Error ? error.message : String(error);
    return [
      JSON.stringify({
        jsonrpc: "2.0",
        id: parsedMessage.id,
        error: {
          code: -32603,
          message: `EasyCV MCP bridge failed to parse HTTP response: ${detail}`,
        },
      }),
    ];
  }
}

/**
 * Start reading newline-delimited JSON-RPC messages from `input` and writing
 * bridged responses to `output`. Diagnostic errors go strictly to `errorOutput`.
 * @param {object} options
 * @param {string} options.endpoint
 * @param {string} options.apiKey
 * @param {NodeJS.ReadableStream} [options.input]
 * @param {NodeJS.WritableStream} [options.output]
 * @param {NodeJS.WritableStream} [options.errorOutput]
 * @param {typeof fetch} [options.fetchImpl]
 */
export function startStdioBridge({
  endpoint,
  apiKey,
  input = process.stdin,
  output = process.stdout,
  errorOutput = process.stderr,
  fetchImpl = globalThis.fetch,
}) {
  const rl = readline.createInterface({
    input,
    crlfDelay: Infinity,
  });

  /** @type {Promise<void>} */
  let chain = Promise.resolve();

  rl.on("line", (line) => {
    chain = chain
      .then(async () => {
        const frames = await forwardJsonRpcLine({
          endpoint,
          apiKey,
          rawLine: line,
          fetchImpl,
        });
        for (const frame of frames) {
          output.write(`${frame}\n`);
        }
      })
      .catch((error) => {
        const message = error instanceof Error ? error.message : String(error);
        errorOutput.write(`[easycv-mcp] bridge error: ${message}\n`);
      });
  });

  const done = new Promise((resolve) => {
    rl.on("close", () => {
      void chain.finally(() => resolve(undefined));
    });
  });

  return {
    close: () => rl.close(),
    done,
  };
}
