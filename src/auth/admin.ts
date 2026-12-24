import { eq } from "drizzle-orm";
import { db } from "@/db";
import { calendars, people } from "@/db/schema";
import { readToken } from "./token";

const findCalendar = async (personId: string) => {
  const [calendar] = await db
    .select({
      id: calendars.id,
      businessName: calendars.businessName,
      slug: calendars.slug,
      timeZone: calendars.timeZone,
      schedule: calendars.schedule,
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
 * не принимается, поэтому до чужого не дотянуться.
 */
export function adminRoute(handler: (calendar: AdminCalendar, request: Request) => Promise<Response> | Response) {
  return async (request: Request): Promise<Response> => {
    const token = request.headers.get("authorization")?.match(/^Bearer (\S+)$/i)?.[1];
    const personId = token ? await readToken(token) : null;
    const calendar = personId ? await findCalendar(personId) : undefined;
    return calendar ? handler(calendar, request) : Response.json({ error: "Нужно войти" }, { status: 401 });
  };
}
