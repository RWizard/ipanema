import { migrate } from "drizzle-orm/node-postgres/migrator";
import { db } from "./index";

/** Применяет недостающие миграции; уже применённые пропускает. */
export const migrateDatabase = () => migrate(db, { migrationsFolder: "drizzle" });
