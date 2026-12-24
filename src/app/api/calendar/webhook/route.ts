import { adminRoute } from "@/auth/admin";
import { inputRoute, WebhookCheck } from "@/input";
import { lastOutcome, sendCheck } from "@/webhookSend";

/** Итог последней отправки; null — отправок не было. */
export const GET = adminRoute(async ({ id }) => Response.json(await lastOutcome(id)));

/** «Проверить»: отправляет webhook.check по присланным адресу, методу и токену, ничего не сохраняя. */
export const POST = adminRoute((calendar, request) => inputRoute(WebhookCheck, async (webhook) => Response.json(await sendCheck(calendar.id, calendar, webhook)))(request));
