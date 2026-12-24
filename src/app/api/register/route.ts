import { eq } from "drizzle-orm";
import { issueToken } from "@/auth/token";
import { db } from "@/db";
import { calendars, people } from "@/db/schema";
import { inputRoute, Registration } from "@/input";

/** Заводит календарь. У номера он уже есть — просто впускает: повторная отправка формы ничего не меняет. */
export const POST = inputRoute(Registration, async ({ phone, firstName, lastName, businessName }) => {
  const personId = await db.transaction(async (tx) => {
    await tx.insert(people).values({ phone, firstName, lastName }).onConflictDoNothing({ target: people.phone });
    const [person] = await tx.select({ id: people.id }).from(people).where(eq(people.phone, phone));
    if (!person) throw new Error("База не вернула записанного человека");
    const created = await tx.insert(calendars).values({ adminId: person.id, businessName }).onConflictDoNothing({ target: calendars.adminId }).returning();
    // Клиент, который стал администратором, мог поправить подставленное имя.
    if (created.length > 0) await tx.update(people).set({ firstName, lastName }).where(eq(people.id, person.id));
    return person.id;
  });
  return Response.json({ token: await issueToken(personId) });
});
