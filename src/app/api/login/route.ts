import { eq } from "drizzle-orm";
import { issueToken } from "@/auth/token";
import { db } from "@/db";
import { calendars, people } from "@/db/schema";
import { inputRoute, PhoneAndCode } from "@/input";

/** Вход администратора. Календаря у номера ещё нет — вместо токена возвращаются имя и фамилия для регистрации. */
export const POST = inputRoute(PhoneAndCode, async ({ phone }) => {
  const [person] = await db
    .select({ id: people.id, firstName: people.firstName, lastName: people.lastName, calendarId: calendars.id })
    .from(people)
    .leftJoin(calendars, eq(calendars.adminId, people.id))
    .where(eq(people.phone, phone));
  if (person?.calendarId) return Response.json({ token: await issueToken(person.id) });
  return Response.json({ token: null, firstName: person?.firstName ?? "", lastName: person?.lastName ?? "" });
});
