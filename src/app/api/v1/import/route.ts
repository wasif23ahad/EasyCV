import { withRequestLimits } from "@/lib/security/request";
import { importUsingWorker } from "@/lib/worker/client";
import { headers } from "next/headers";
import { z } from "zod";
import { auth } from "@/lib/auth";
import {
  DOCX_MAX_BYTES,
  PDF_MAX_BYTES,
  type ImportSourceType,
} from "@/lib/import";
import { insertImportJob, listRecentImportJobs } from "@/lib/mcp/queries";
import {
  checkHttpRateLimit,
  rateLimitExceededResponse,
} from "@/lib/security/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_PASTE_CHARS = 200_000;

const pasteBodySchema = z.object({
  text: z.string().min(1, "Paste your resume text to import.").max(MAX_PASTE_CHARS),
  fileName: z.string().trim().max(180).optional(),
});

async function requireUserId(): Promise<string | null> {
  const session = await auth.api.getSession({ headers: await headers() });
  return session?.user?.id ?? null;
}

function detectFileSourceType(file: File): ImportSourceType | null {
  const lowerName = file.name.toLowerCase();
  const mime = file.type.toLowerCase();

  if (lowerName.endsWith(".pdf") || mime === "application/pdf") {
    return "pdf";
  }
  if (
    lowerName.endsWith(".docx") ||
    mime ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    return "docx";
  }
  if (lowerName.endsWith(".txt") || mime === "text/plain") {
    return "paste";
  }
  return null;
}

async function GETHandler(): Promise<Response> {
  const userId = await requireUserId();
  if (!userId) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  const rateDecision = checkHttpRateLimit({
    namespace: "import",
    key: userId,
    maxRequests: 20,
    windowMs: 60_000,
  });
  if (!rateDecision.allowed) {
    return rateLimitExceededResponse(rateDecision);
  }

  const rows = await listRecentImportJobs(userId, 15);
  return Response.json({
    imports: rows.map((row) => ({
      id: row.id,
      sourceType: row.sourceType,
      fileName: row.fileName,
      status: row.status,
      warnings: row.warnings ?? [],
      createdAt: row.createdAt.toISOString(),
    })),
  });
}

async function POSTHandler(request: Request): Promise<Response> {
  const userId = await requireUserId();
  if (!userId) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  const rateDecision = checkHttpRateLimit({
    namespace: "import",
    key: userId,
    maxRequests: 20,
    windowMs: 60_000,
  });
  if (!rateDecision.allowed) {
    return rateLimitExceededResponse(rateDecision);
  }

  const contentType = (request.headers.get("content-type") ?? "").toLowerCase();

  let sourceType: ImportSourceType = "paste";
  let fileName: string | null = null;
  let bytes: Uint8Array | undefined;
  let text: string | undefined;

  if (contentType.includes("multipart/form-data")) {
    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      return Response.json({ error: "invalid_form_data" }, { status: 400 });
    }

    const uploadedFile = formData.get("file");
    const pastedText = formData.get("text");

    if (uploadedFile instanceof File && uploadedFile.size > 0) {
      const detected = detectFileSourceType(uploadedFile);
      if (!detected) {
        return Response.json(
          {
            error: "unsupported_file_type",
            message: "Supported formats: .pdf, .docx, or .txt.",
          },
          { status: 400 },
        );
      }

      const maxBytes = detected === "pdf" ? PDF_MAX_BYTES : DOCX_MAX_BYTES;
      if (uploadedFile.size > maxBytes) {
        return Response.json(
          {
            error: "file_too_large",
            message: "Uploaded files must be 5 MB or smaller.",
          },
          { status: 413 },
        );
      }

      sourceType = detected;
      fileName = uploadedFile.name.slice(0, 180);
      const rawBytes = new Uint8Array(await uploadedFile.arrayBuffer());
      if (detected === "paste") {
        text = new TextDecoder("utf-8").decode(rawBytes).slice(0, MAX_PASTE_CHARS);
      } else {
        bytes = rawBytes;
      }
    } else if (typeof pastedText === "string" && pastedText.trim().length > 0) {
      if (pastedText.length > MAX_PASTE_CHARS) {
        return Response.json(
          {
            error: "text_too_large",
            message: "Pasted text must be 200,000 characters or less.",
          },
          { status: 413 },
        );
      }
      sourceType = "paste";
      text = pastedText;
    } else {
      return Response.json(
        {
          error: "missing_input",
          message: "Upload a .pdf/.docx/.txt file or paste resume text.",
        },
        { status: 400 },
      );
    }
  } else {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return Response.json({ error: "invalid_json" }, { status: 400 });
    }
    const parsedBody = pasteBodySchema.safeParse(body);
    if (!parsedBody.success) {
      return Response.json(
        { error: "invalid_input", issues: parsedBody.error.issues },
        { status: 400 },
      );
    }
    sourceType = "paste";
    text = parsedBody.data.text;
    fileName = parsedBody.data.fileName ?? null;
  }

  const parsed = await importUsingWorker({
    sourceType,
    bytes,
    text,
    fileName,
  }, { owner: userId, signal: request.signal });

  const hasReadableContent = parsed.extractedText.trim().length > 0;
  const status = hasReadableContent ? "ready" : "failed";
  const errorMessage = hasReadableContent
    ? null
    : parsed.warnings[0]?.message ?? "No readable resume text found.";

  const jobRow = await insertImportJob({
    userId,
    sourceType,
    fileName,
    status,
    parsedDocument: parsed.document,
    warnings: parsed.warnings,
    errorMessage,
  });

  return Response.json(
    {
      importJobId: jobRow.id,
      sourceType: parsed.sourceType,
      fileName: parsed.fileName,
      status: jobRow.status,
      document: parsed.document,
      warnings: parsed.warnings,
      stats: parsed.stats,
      pageCount: parsed.pageCount ?? null,
    },
    { status: 201 },
  );
}

export const GET = withRequestLimits(GETHandler);
export const POST = withRequestLimits(POSTHandler);
