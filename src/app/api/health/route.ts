import { withRequestLimits } from "@/lib/security/request";
import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";

async function GETHandler(): Promise<NextResponse> {
  let database: "connected" | "unavailable" = "unavailable";

  try {
    await db.execute(sql`SELECT 1`);
    database = "connected";
  } catch {
    database = "unavailable";
  }

  return NextResponse.json({
    status: "ok",
    app: "easycv",
    database,
  });
}

export const GET = withRequestLimits(GETHandler);
