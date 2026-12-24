import { eq } from "drizzle-orm";
import { db } from "@/db";
import { calendars, people } from "@/db/schema";
import { personOf } from "./token";

const findCalendar = async (personId: string) => {
  const [calendar] = await db
    .select({
      id: calendars.id,
      businessName: calendars.businessName,
      slug: calendars.slug,
      timeZone: calendars.timeZone,
      schedule: calendars.schedule,
      webhook: calendars.webhook,
      admin: { firstName: people.firstName, lastName: people.lastName },
    })
    .from(calendars)
    .innerJoin(people, eq(people.id, calendars.adminId))
    .where(eq(calendars.adminId, personId));
  return calendar;
};

export type AdminCalendar = NonNullable<Awaited<ReturnType<typeof findCalendar>>>;

/**
 * Маршрут администратора. Обработчик получает календарь того, кто вошёл: номер календаря из запроса
 * не принимается, поэтому до чужого не дотянуться. 401 — не вошёл; 403 — вошёл, но календаря нет: это клиент.
 */
export function adminRoute<Context = unknown>(handler: (calendar: AdminCalendar, request: Request, context: Context) => Promise<Response> | Response) {
  return async (request: Request, context?: Context): Promise<Response> => {
    const personId = await personOf(request);
    if (!personId) return Response.json({ error: "Нужно войти" }, { status: 401 });
    const calendar = await findCalendar(personId);
    return calendar ? handler(calendar, request, context!) : Response.json({ error: "Календаря у этого номера нет" }, { status: 403 });
  };
}
