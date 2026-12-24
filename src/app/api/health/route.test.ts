import { afterEach, expect, test, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.resetModules();
});

test("отвечает 200, когда база доступна", async () => {
  const { GET } = await import("./route");
  const response = await GET();
  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ status: "ok" });
});

test("отвечает 503 без подробностей, когда базы нет", async () => {
  vi.stubEnv("PGPORT", "1");
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const { GET } = await import("./route");
  const response = await GET();
  expect(response.status).toBe(503);
  expect(await response.json()).toEqual({ status: "error" });
  expect(log).toHaveBeenCalled();
});
