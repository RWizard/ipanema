import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

// Адрес и пароль pg берёт сам из переменных PGHOST, PGPORT, PGUSER, PGPASSWORD, PGDATABASE.
const pool = new Pool({ connectionTimeoutMillis: 5000 });
// Без обработчика обрыв простаивающего соединения (перезапуск базы) роняет весь процесс.
pool.on("error", (error) => console.error("Соединение с базой оборвалось:", error));

export const db = drizzle(pool);
