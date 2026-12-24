import { expect, test } from "vitest";
import { checkEnv } from "./env";

const full = { PGHOST: "db", PGUSER: "ipanema", PGPASSWORD: "x", PGDATABASE: "ipanema" };

test("называет каждую незаданную переменную", () => {
  expect(() => checkEnv({ ...full, PGPASSWORD: undefined, PGHOST: " " })).toThrow("PGHOST, PGPASSWORD");
});

test("пропускает, когда всё задано", () => {
  expect(() => checkEnv(full)).not.toThrow();
});
