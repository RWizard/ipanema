import { migrateDatabase } from "./db/migrate";
import { checkEnv } from "./env";

/** Запуск: без переменных или с необновлённой базой приложение не работает, а завершается с причиной в журнале. */
export async function start() {
  try {
    checkEnv(process.env);
    await migrateDatabase();
  } catch (error) {
    console.error("Приложение не запущено.", error);
    process.exit(1);
  }
}
