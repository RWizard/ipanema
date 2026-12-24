import { randomUUID } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { adminRoute } from "@/auth/admin";
import { db } from "@/db";
import { calendars } from "@/db/schema";
import { inputRoute, Settings } from "@/input";

const SLUG_LENGTH = 12;
const newSlug = () => randomUUID().replaceAll("-", "").slice(0, SLUG_LENGTH);

export const GET = adminRoute(({ businessName, slug, timeZone, schedule, webhook, admin }) => Response.json({ businessName, slug, timeZone, schedule, webhook, admin }));

/** Сохраняет настройки. Ссылка заводится при первом сохранении; coalesce не даёт сменить её и при одновременных запросах. */
export const POST = adminRoute(({ id }, request) =>
  inputRoute(Settings, async ({ webhook, ...settings }) => {
    const [saved] = await db
      .update(calendars)
      .set({ ...settings, webhook: webhook && (webhook.url ? webhook : null), slug: sql`coalesce(${calendars.slug}, ${newSlug()})` })
      .where(eq(calendars.id, id))
      .returning({ slug: calendars.slug });
    return Response.json(saved);
  })(request),
);
