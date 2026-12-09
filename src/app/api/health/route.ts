import { withRequestLimits } from "@/lib/security/request";
import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { checkReadiness } from "@/lib/security/readiness";
import { documentWorkerReady } from "@/lib/worker/client";

async function GETHandler(): Promise<NextResponse> {
  const readiness = await checkReadiness(() => db.execute(sql`SELECT 1`), documentWorkerReady);
  return NextResponse.json({ ...readiness, app: "easycv" }, { status: readiness.status === "ok" ? 200 : 503 });
}

export const GET = withRequestLimits(GETHandler);
