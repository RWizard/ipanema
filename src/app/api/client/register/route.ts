import { issueToken } from "@/auth/token";
import { db } from "@/db";
import { inputRoute, Person } from "@/input";
import { ensurePerson } from "@/people";

/** Новый клиент называет себя. Номер уже знаком — просто впускает, имя остаётся прежним. */
export const POST = inputRoute(Person, async (person) => Response.json({ token: await issueToken(await ensurePerson(db, person)) }));
