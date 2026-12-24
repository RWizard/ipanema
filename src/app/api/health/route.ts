import type { QueryConfig } from "pg";
import { db } from "@/db";

export const dynamic = "force-dynamic";

/** Зависшая база — тоже отказ: без предела проверка ждала бы её вместе со всеми. */
const TIMEOUT_MS = 5000;

export async function GET() {
  try {
    await db.$client.query({ text: "select 1", query_timeout: TIMEOUT_MS } as QueryConfig);
    return Response.json({ status: "ok" });
  } catch (error) {
    console.error("Проверка здоровья: база не отвечает", error);
    return Response.json({ status: "error" }, { status: 503 });
  }
}
