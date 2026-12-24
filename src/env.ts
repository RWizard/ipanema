/** Обязательные переменные. Каждая описана в .env.example или задана в compose.yaml. */
const REQUIRED = ["PGHOST", "PGUSER", "PGPASSWORD", "PGDATABASE", "JWT_SECRET", "APP_URL"] as const;
/** Короче — подпись HS256 можно подобрать. */
const MIN_SECRET_LENGTH = 32;

export function checkEnv(env: Record<string, string | undefined>): void {
  const missing = REQUIRED.filter((name) => !env[name]?.trim());
  if (missing.length > 0) throw new Error(`Не заданы переменные окружения: ${missing.join(", ")}`);
  if (env.JWT_SECRET!.trim().length < MIN_SECRET_LENGTH) throw new Error(`JWT_SECRET короче ${MIN_SECRET_LENGTH} символов`);
}
