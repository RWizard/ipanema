import { migrateDatabase } from "./db/migrate";
import { checkEnv } from "./env";
import { startSender } from "./webhookSend";

/** Запуск: без переменных или с необновлённой базой приложение не работает, а завершается с причиной в журнале. */
export async function start() {
  try {
    checkEnv(process.env);
    await migrateDatabase();
    startSender();
  } catch (error) {
    console.error("Приложение не запущено.", error);
    process.exit(1);
  }
}
