import { eq } from "drizzle-orm";
import { expect, test } from "vitest";
import { db } from "./index";
import { migrateDatabase } from "./migrate";
import { people } from "./schema";

const phone = "+79000000101";

test("повторный запуск миграций не ломает базу и сохраняет данные", async () => {
  await migrateDatabase();
  await db.insert(people).values({ phone, firstName: "Мария", lastName: "Орлова" });

  await migrateDatabase();

  expect(await db.select({ phone: people.phone }).from(people).where(eq(people.phone, phone))).toEqual([{ phone }]);
});
