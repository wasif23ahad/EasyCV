import { withRequestLimits } from "@/lib/security/request";
import { headers } from "next/headers";
import { z } from "zod";
import { optionalTaskDateSchema } from "@/lib/jobs/date";
import { auth } from "@/lib/auth";
import {
  deleteJobTask,
  getJobRow,
  insertJobTask,
  updateJobTask,
} from "@/lib/mcp/queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const createTaskSchema = z.object({
  title: z.string().trim().min(1).max(200),
  dueAt: optionalTaskDateSchema,
});

const patchTaskSchema = z.object({
  taskId: z.uuid(),
  title: z.string().trim().min(1).max(200).optional(),
  dueAt: optionalTaskDateSchema,
  completed: z.boolean().optional(),
});

async function requireUserId(): Promise<string | null> {
  const session = await auth.api.getSession({ headers: await headers() });
  return session?.user?.id ?? null;
}

function parseOptionalDate(raw: string | null | undefined): Date | null | undefined {
  if (raw === undefined) return undefined;
  if (raw === null || raw === "") return null;
  const parsed = new Date(raw);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

async function POSTHandler(
  request: Request,
  { params }: { params: Promise<{ jobId: string }> },
): Promise<Response> {
  const userId = await requireUserId();
  if (!userId) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const { jobId } = await params;
  if (!z.uuid().safeParse(jobId).success) {
    return Response.json({ error: "invalid_id" }, { status: 400 });
  }
  const ownedJob = await getJobRow(userId, jobId);
  if (!ownedJob) {
    return Response.json({ error: "not_found" }, { status: 404 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "invalid_json" }, { status: 400 });
  }
  const parsed = createTaskSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: "invalid_input", issues: parsed.error.issues },
      { status: 422 },
    );
  }

  const row = await insertJobTask({
    userId,
    jobId,
    title: parsed.data.title,
    dueAt: parseOptionalDate(parsed.data.dueAt) ?? null,
  });

  return Response.json(
    {
      task: {
        id: row.id,
        jobId: row.jobId,
        title: row.title,
        dueAt: row.dueAt?.toISOString() ?? null,
        completed: row.completed,
        createdAt: row.createdAt.toISOString(),
      },
    },
    { status: 201 },
  );
}

async function PATCHHandler(
  request: Request,
  { params }: { params: Promise<{ jobId: string }> },
): Promise<Response> {
  const userId = await requireUserId();
  if (!userId) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const { jobId } = await params;
  if (!z.uuid().safeParse(jobId).success) {
    return Response.json({ error: "invalid_id" }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "invalid_json" }, { status: 400 });
  }
  const parsed = patchTaskSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: "invalid_input", issues: parsed.error.issues },
      { status: 422 },
    );
  }

  const dueAt = parseOptionalDate(parsed.data.dueAt);
  const updated = await updateJobTask(userId, jobId, parsed.data.taskId, {
    ...(parsed.data.title !== undefined ? { title: parsed.data.title } : {}),
    ...(dueAt !== undefined ? { dueAt } : {}),
    ...(parsed.data.completed !== undefined
      ? { completed: parsed.data.completed }
      : {}),
  });

  if (!updated) {
    return Response.json({ error: "not_found" }, { status: 404 });
  }

  return Response.json({
    task: {
      id: updated.id,
      jobId: updated.jobId,
      title: updated.title,
      dueAt: updated.dueAt?.toISOString() ?? null,
      completed: updated.completed,
      createdAt: updated.createdAt.toISOString(),
    },
  });
}

async function DELETEHandler(
  request: Request,
  { params }: { params: Promise<{ jobId: string }> },
): Promise<Response> {
  const userId = await requireUserId();
  if (!userId) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const { jobId } = await params;
  if (!z.uuid().safeParse(jobId).success) {
    return Response.json({ error: "invalid_id" }, { status: 400 });
  }
  const taskId = new URL(request.url).searchParams.get("taskId");
  if (!taskId || !z.uuid().safeParse(taskId).success) {
    return Response.json({ error: "invalid_task_id" }, { status: 400 });
  }
  const deleted = await deleteJobTask(userId, jobId, taskId);
  if (!deleted) {
    return Response.json({ error: "not_found" }, { status: 404 });
  }
  return Response.json({ deleted: true });
}

export const POST = withRequestLimits(POSTHandler);
export const PATCH = withRequestLimits(PATCHHandler);
export const DELETE = withRequestLimits(DELETEHandler);
