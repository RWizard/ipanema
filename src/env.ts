/** Обязательные переменные. Каждая описана в .env.example или задана в compose.yaml. */
const REQUIRED = ["PGHOST", "PGUSER", "PGPASSWORD", "PGDATABASE"] as const;

export function checkEnv(env: Record<string, string | undefined>): void {
  const missing = REQUIRED.filter((name) => !env[name]?.trim());
  if (missing.length > 0) throw new Error(`Не заданы переменные окружения: ${missing.join(", ")}`);
}
