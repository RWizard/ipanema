import { expect, test } from "vitest";
import { checkEnv } from "./env";

const full = { PGHOST: "db", PGUSER: "ipanema", PGPASSWORD: "x", PGDATABASE: "ipanema", JWT_SECRET: "x".repeat(32), APP_URL: "http://localhost" };

test("называет каждую незаданную переменную", () => {
  expect(() => checkEnv({ ...full, PGPASSWORD: undefined, PGHOST: " " })).toThrow("PGHOST, PGPASSWORD");
  expect(() => checkEnv({ ...full, JWT_SECRET: undefined })).toThrow("JWT_SECRET");
});

test("не пускает короткий ключ подписи и не показывает его", () => {
  expect(() => checkEnv({ ...full, JWT_SECRET: "короткий" })).toThrow(/^JWT_SECRET короче 32 символов$/);
});

test("пропускает, когда всё задано", () => {
  expect(() => checkEnv(full)).not.toThrow();
});
