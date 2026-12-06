import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";

export async function GET(): Promise<NextResponse> {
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
