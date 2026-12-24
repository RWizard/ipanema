import { eq } from "drizzle-orm";
import { issueToken } from "@/auth/token";
import { db } from "@/db";
import { people } from "@/db/schema";
import { inputRoute, PhoneAndCode } from "@/input";

/** Вход клиента. Номер незнаком — вместо токена пустые имя и фамилия: их спросят и пришлют в регистрацию. */
export const POST = inputRoute(PhoneAndCode, async ({ phone }) => {
  const [person] = await db.select({ id: people.id }).from(people).where(eq(people.phone, phone));
  return Response.json(person ? { token: await issueToken(person.id) } : { token: null, firstName: "", lastName: "" });
});
