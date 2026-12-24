import { eq } from "drizzle-orm";
import { db } from "./db";
import { calendars, people } from "./db/schema";

type Person = { phone: string; firstName: string; lastName: string };

/** Человек с этим номером: новый заводится, у знакомого имя и фамилия остаются прежними. */
export async function ensurePerson(tx: Pick<typeof db, "insert" | "select">, { phone, firstName, lastName }: Person): Promise<string> {
  await tx.insert(people).values({ phone, firstName, lastName }).onConflictDoNothing({ target: people.phone });
  const [person] = await tx.select({ id: people.id }).from(people).where(eq(people.phone, phone));
  if (!person) throw new Error("База не вернула записанного человека");
  return person.id;
}

/** Кто вошёл; isAdmin — у него есть свой календарь. */
export async function findPerson(id: string) {
  const [found] = await db
    .select({ firstName: people.firstName, lastName: people.lastName, phone: people.phone, calendarId: calendars.id })
    .from(people)
    .leftJoin(calendars, eq(calendars.adminId, people.id))
    .where(eq(people.id, id));
  if (!found) return undefined;
  const { calendarId, ...person } = found;
  return { ...person, isAdmin: calendarId !== null };
}

export type Me = NonNullable<Awaited<ReturnType<typeof findPerson>>>;
