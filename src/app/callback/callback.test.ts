import { expect, test } from "vitest";
import { GET, POST } from "./route";

const send = (body: string, headers: Record<string, string> = {}) => POST(new Request("http://localhost/callback", { method: "POST", body, headers }));
const page = async () => (await GET()).text();

test("принятое по POST видно на странице: время, тело, тип; токен и разметка не выполняются и не раскрываются", async () => {
  expect(await page()).toContain("Запросов ещё не было");

  const response = await send('{"event":"booking.created","client":{"firstName":"<script>x</script>"}}', { "content-type": "application/json", authorization: "Bearer very-secret-token" });
  expect(response.status).toBe(200);
  const answer = await GET();
  expect(answer.headers.get("content-type")).toBe("text/html; charset=utf-8");
  const html = await answer.text();

  expect(html).toContain("booking.created");
  expect(html).toContain("application/json");
  expect(html).toContain("Токен передан");
  expect(html).toMatch(/\d\d:\d\d:\d\d/);
  expect(html).toContain("&lt;script&gt;");
  expect(html).not.toContain("<script>x");
  expect(html).not.toContain("very-secret-token");
});

test("хранятся последние 100 запросов, новые сверху, длинное тело обрезается", async () => {
  for (let number = 1; number <= 101; number++) await send(`запрос-${number}.`);
  await send("я".repeat(50_000));
  const html = await page();

  expect(html).not.toContain("запрос-2.");
  expect(html).toContain("запрос-3.");
  expect(html.indexOf("запрос-101.")).toBeLessThan(html.indexOf("запрос-3."));
  expect(html).not.toContain("я".repeat(16_001));
});
