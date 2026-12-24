import { execFileSync } from "node:child_process";

const IMAGE = "postgres:18.7-alpine"; // та же версия, что в compose.yaml и compose.prod.yaml
const LIFETIME_SECONDS = "1200"; // база сама остановится, даже если прогон оборвали

const docker = (...args: string[]) => execFileSync("docker", args, { encoding: "utf8", timeout: 120_000 }).trim();

/**
 * Каждому прогону — своя база в памяти на случайном порту. Адрес всегда перезаписывается,
 * поэтому тесты не дотянутся до данных стенда, даже если его переменные есть в окружении.
 */
export default async function setup() {
  const id = docker("run", "--detach", "--rm", "--tmpfs", "/var/lib/postgresql", "--publish", "127.0.0.1::5432",
    "--env", "POSTGRES_HOST_AUTH_METHOD=trust", "--env", "POSTGRES_DB=ipanema_test",
    IMAGE, "timeout", LIFETIME_SECONDS, "docker-entrypoint.sh", "postgres");
  const stop = () => { docker("stop", "--time", "1", id); };
  try {
    // По TCP сервер отвечает только после создания базы: временный сервер первого запуска слушает лишь сокет.
    docker("exec", id, "timeout", "60", "sh", "-c", "until pg_isready -q -h 127.0.0.1; do sleep 0.1; done");
    const port = docker("port", id, "5432/tcp").split(":").at(-1);
    Object.assign(process.env, { PGHOST: "127.0.0.1", PGPORT: port, PGUSER: "postgres", PGPASSWORD: "", PGDATABASE: "ipanema_test", JWT_SECRET: "ключ-подписи-только-для-тестов-ipanema", APP_URL: "http://localhost:3095" });
    // Здесь, а не в файлах тестов: они идут одновременно и применяли бы миграции наперегонки.
    const [{ migrateDatabase }, { db }] = await Promise.all([import("./src/db/migrate"), import("./src/db")]);
    await migrateDatabase();
    await db.$client.end();
  } catch (error) {
    stop();
    throw error;
  }
  return stop;
}
