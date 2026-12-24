import { eq } from "drizzle-orm";
import type { db } from "./db";
import { people } from "./db/schema";

type Person = { phone: string; firstName: string; lastName: string };

/** Человек с этим номером: новый заводится, у знакомого имя и фамилия остаются прежними. */
export async function ensurePerson(tx: Pick<typeof db, "insert" | "select">, { phone, firstName, lastName }: Person): Promise<string> {
  await tx.insert(people).values({ phone, firstName, lastName }).onConflictDoNothing({ target: people.phone });
  const [person] = await tx.select({ id: people.id }).from(people).where(eq(people.phone, phone));
  if (!person) throw new Error("База не вернула записанного человека");
  return person.id;
}
