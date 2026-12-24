import { eq } from "drizzle-orm";
import { issueToken } from "@/auth/token";
import { db } from "@/db";
import { calendars, people } from "@/db/schema";
import { inputRoute, Registration } from "@/input";
import { ensurePerson } from "@/people";

/** Заводит календарь. У номера он уже есть — просто впускает: повторная отправка формы ничего не меняет. */
export const POST = inputRoute(Registration, async ({ phone, firstName, lastName, businessName }) => {
  const personId = await db.transaction(async (tx) => {
    const id = await ensurePerson(tx, { phone, firstName, lastName });
    const created = await tx.insert(calendars).values({ adminId: id, businessName }).onConflictDoNothing({ target: calendars.adminId }).returning();
    // Клиент, который стал администратором, мог поправить подставленное имя.
    if (created.length > 0) await tx.update(people).set({ firstName, lastName }).where(eq(people.id, id));
    return id;
  });
  return Response.json({ token: await issueToken(personId) });
});
