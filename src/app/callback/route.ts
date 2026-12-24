import { desc, notInArray } from "drizzle-orm";
import { db } from "@/db";
import { callbackRequests } from "@/db/schema";

/**
 * Пробный приёмник вебхука: POST записывает запрос, GET показывает журнал в браузере.
 * Открыт всем и предназначен только для пробных данных: значение токена не хранится, размер ограничен.
 */
const KEPT = 100;
const MAX_BODY = 16_000;

export async function POST(request: Request) {
  const body = (await request.text()).slice(0, MAX_BODY).replaceAll("\0", "");
  await db.insert(callbackRequests).values({
    contentType: request.headers.get("content-type"),
    authorized: request.headers.has("authorization"),
    body,
  });
  const latest = db.select({ id: callbackRequests.id }).from(callbackRequests).orderBy(desc(callbackRequests.id)).limit(KEPT);
  await db.delete(callbackRequests).where(notInArray(callbackRequests.id, latest));
  return Response.json({ received: true });
}

const ENTITIES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" };
const escape = (value: string) => value.replace(/[&<>"]/g, (sign) => ENTITIES[sign]!);
const TIME = new Intl.DateTimeFormat("ru", { timeZone: "Europe/Moscow", dateStyle: "long", timeStyle: "medium" });

/** JSON — с отступами, остальное — как пришло. */
function readable(body: string) {
  try {
    return JSON.stringify(JSON.parse(body), null, 2);
  } catch {
    return body;
  }
}

function entry({ receivedAt, contentType, authorized, body }: typeof callbackRequests.$inferSelect) {
  return `<article><h2>${TIME.format(receivedAt)} (Москва)</h2><p>POST · ${escape(contentType ?? "тип не указан")} · ${authorized ? "Токен передан (значение скрыто)" : "Без токена"}</p><pre>${escape(readable(body))}</pre></article>`;
}

export async function GET() {
  const rows = await db.select().from(callbackRequests).orderBy(desc(callbackRequests.id)).limit(KEPT);
  return new Response(
    `<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="robots" content="noindex"><title>Журнал callback — Ipanema</title>
<style>body{font:15px/1.5 system-ui,sans-serif;max-width:760px;margin:0 auto;padding:24px;background:#f7f7f5;color:#151515}article{background:#fff;border-radius:12px;padding:16px;margin-top:16px}h2{font-size:15px;margin:0}p{color:#63635e;margin:4px 0}pre{overflow-x:auto;font-size:13px;margin:8px 0 0}</style></head>
<body><h1>Журнал callback</h1><p>Последние ${KEPT} запросов, новые сверху. Обновите страницу, чтобы увидеть новые.</p>
${rows.map(entry).join("") || "<article>Запросов ещё не было.</article>"}</body></html>`,
    { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } },
  );
}
