import { once } from "node:events";
import { createServer, type IncomingMessage } from "node:http";
import type { AddressInfo } from "node:net";
import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import { db } from "@/db";
import { bookings } from "@/db/schema";
import { applySeats, emptySchedule } from "@/schedule";
import { sendDue } from "@/webhookSend";
import { GET as readSettings, POST as saveSettings } from "./calendar/route";
import { GET as lastDelivery, POST as check } from "./calendar/webhook/route";
import { POST as bookTime } from "./calendars/[slug]/bookings/route";
import { POST as cancelAsAdmin } from "./calendar/bookings/[id]/cancel/route";
import { POST as cancelAsClient } from "./my/bookings/[id]/cancel/route";
import { POST as register } from "./register/route";

type Received = { method: string; url: URL; headers: IncomingMessage["headers"]; body: string };
let received: Received[] = [];
/** Чем отвечает приёмник; null — молчит. */
let answer: number | null = 200;
const receiver = createServer(async (request, response) => {
  let body = "";
  for await (const chunk of request) body += chunk;
  received.push({ method: request.method!, url: new URL(request.url!, "http://receiver"), headers: request.headers, body });
  if (answer !== null) response.writeHead(answer).end();
});
let hook = "";
beforeAll(async () => {
  await once(receiver.listen(0, "127.0.0.1"), "listening");
  hook = `http://127.0.0.1:${(receiver.address() as AddressInfo).port}/hook`;
});
afterAll(() => { receiver.closeAllConnections(); receiver.close(); });
beforeEach(() => { received = []; answer = 200; });

const request = (body?: unknown, token?: string) =>
  new Request("http://localhost/api", { method: body === undefined ? "GET" : "POST", body: JSON.stringify(body), headers: token ? { authorization: `Bearer ${token}` } : {} });

/** Все часы всех дней открыты, поэтому тесты не зависят от того, какой сегодня день. */
const schedule = applySeats(emptySchedule(), { from: { day: 0, hour: 0 }, to: { day: 6, hour: 23 } }, 1);
const DATE = "2099-01-14";
let phones = 0;
const newPhone = () => `+7903000${String(++phones).padStart(4, "0")}`;

async function admin(webhook?: { url?: string; method?: "GET" | "POST"; token?: string }) {
  const { token } = await (await register(request({ phone: newPhone(), code: "0000", firstName: "Анна", lastName: "Соколова", businessName: "Студия «Утро»" }))).json();
  const settings = { schedule, timeZone: "Europe/Moscow", ...(webhook && { webhook: { url: hook, method: "POST", token: "", ...webhook } }) };
  const { slug } = await (await saveSettings(request(settings, token))).json();
  return { token: token as string, slug: slug as string, settings };
}
const book = (slug: string, hour = 18) =>
  bookTime(request({ date: DATE, hour, phone: newPhone(), code: "0000", firstName: "Мария", lastName: "Орлова" }), { params: Promise.resolve({ slug }) });
const cancel = () => db.update(bookings).set({ cancelledAt: new Date() });
/** Подходит время всех ждущих повторов. */
const skipPause = () => db.execute(sql`update webhook_deliveries set next_attempt_at = now() where next_attempt_at is not null`);
const last = async (token: string) => (await lastDelivery(request(undefined, token))).json();

test("запись и отмена уходят методом POST в JSON, с токеном", async () => {
  const { slug, token } = await admin({ token: "secret-token-1" });
  expect((await book(slug)).status).toBe(201);
  expect(received).toHaveLength(0); // запись никого не ждёт
  await sendDue();

  expect(received).toHaveLength(1);
  const [created] = received as [Received];
  expect(created.method).toBe("POST");
  expect(created.headers.authorization).toBe("Bearer secret-token-1");
  expect(created.headers["content-type"]).toBe("application/json");
  const sent = JSON.parse(created.body);
  expect(sent).toEqual({
    event: "booking.created",
    deliveryId: expect.any(String),
    sentAt: expect.stringMatching(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\+03:00$/),
    booking: { id: expect.any(String), start: `${DATE}T18:00:00+03:00`, end: `${DATE}T19:00:00+03:00`, timeZone: "Europe/Moscow", type: "individual", status: "active" },
    client: { firstName: "Мария", lastName: "Орлова", phone: expect.stringMatching(/^\+7903/) },
    calendar: { url: `http://localhost:3095/${slug}`, businessName: "Студия «Утро»" },
  });
  expect(await last(token)).toMatchObject({ event: "booking.created", delivered: true, result: "ответ 200", retry: false });

  await cancel().where(eq(bookings.id, sent.booking.id));
  await sendDue();
  expect(JSON.parse(received[1]!.body)).toMatchObject({ event: "booking.cancelled", booking: { id: sent.booking.id, status: "cancelled" } });
  expect(received[1]!.body).not.toContain(sent.deliveryId);
});

test("методом GET те же данные идут параметрами адреса, свои параметры адреса сохраняются", async () => {
  const { slug } = await admin({ method: "GET", url: `${hook}?key=1` });
  await book(slug);
  await sendDue();

  const [{ method, url, body, headers }] = received as [Received];
  expect({ method, body }).toEqual({ method: "GET", body: "" });
  expect(headers.authorization).toBeUndefined();
  expect(Object.fromEntries(url.searchParams)).toMatchObject({ key: "1", event: "booking.created", "booking.start": `${DATE}T18:00:00+03:00`, "client.firstName": "Мария", "calendar.businessName": "Студия «Утро»" });
});

test("без вебхука ничего не копится: добавленный позже не получает прежние записи", async () => {
  const { slug, token, settings } = await admin();
  await book(slug);
  await saveSettings(request({ ...settings, webhook: { url: hook, method: "POST", token: "" } }, token));
  await sendDue();
  expect(received).toHaveLength(0);
});

test("при сбое — ещё три попытки с растущей паузой и тем же номером отправки", async () => {
  const { slug, token } = await admin({});
  answer = 500;
  await book(slug);
  for (let attempt = 1; attempt <= 6; attempt++) {
    await sendDue();
    await sendDue(); // пауза ещё не прошла
    expect(received).toHaveLength(Math.min(attempt, 4));
    await skipPause();
  }
  expect(new Set(received.map(({ body }) => JSON.parse(body).deliveryId)).size).toBe(1);
  expect(await last(token)).toMatchObject({ delivered: false, result: "ответ 500", retry: false });
});

test("отмена не обгоняет повтор сообщения о записи", async () => {
  const { slug } = await admin({});
  answer = 500;
  await book(slug);
  await sendDue();
  await cancel().where(eq(bookings.id, JSON.parse(received[0]!.body).booking.id));
  answer = 200;
  await sendDue(); // создание ждёт паузы — отмена ждёт вместе с ним
  expect(received).toHaveLength(1);
  await skipPause();
  await sendDue();
  await sendDue();
  expect(received.map(({ body }) => JSON.parse(body).event)).toEqual(["booking.created", "booking.created", "booking.cancelled"]);
});

test("отмена клиентом и администратором через приложение доходит до вебхука", async () => {
  const { slug, token } = await admin({});
  for (const [hour, cancelRoute] of [[10, cancelAsClient], [11, cancelAsAdmin]] as const) {
    received = [];
    const { token: client } = await (await book(slug, hour)).json();
    await sendDue();
    const { id } = JSON.parse(received[0]!.body).booking;
    const response = await cancelRoute(request({}, cancelRoute === cancelAsClient ? client : token), { params: Promise.resolve({ id }) });
    expect(response.status).toBe(200);
    await sendDue();
    expect(JSON.parse(received[1]!.body)).toMatchObject({ event: "booking.cancelled", booking: { id, status: "cancelled" } });
  }
});

test("молчащий приёмник и перенаправление — сбой, отправка ждёт повтора", async () => {
  const { slug, token } = await admin({});
  answer = 302;
  await book(slug);
  await sendDue();
  expect(await last(token)).toMatchObject({ delivered: false, result: "ответ 302", retry: true });

  answer = null;
  await skipPause();
  await sendDue(200);
  expect(await last(token)).toMatchObject({ delivered: false, result: "нет ответа за отведённое время", retry: true });
});

test("проверка уходит сразу по значениям из формы, ещё не сохранённым", async () => {
  const { token } = await admin();
  const response = await check(request({ url: hook, method: "POST", token: "draft-token" }, token));

  expect(await response.json()).toMatchObject({ event: "webhook.check", delivered: true, result: "ответ 200", retry: false });
  expect(received[0]!.headers.authorization).toBe("Bearer draft-token");
  expect(JSON.parse(received[0]!.body).event).toBe("webhook.check");
  expect(await last(token)).toMatchObject({ event: "webhook.check", delivered: true });
});

test("негодные адрес и токен не сохраняются, причина названа", async () => {
  const { token, settings } = await admin({});
  for (const webhook of [{ url: "crm.example", token: "" }, { url: "ftp://crm.example", token: "" }, { url: "http://user@crm.example", token: "" }, { url: hook, token: "два слова" }]) {
    const response = await saveSettings(request({ ...settings, webhook: { method: "POST", ...webhook } }, token));
    expect(response.status).toBe(400);
    expect((await response.json()).errors.webhook).toBeTruthy();
    expect((await check(request({ method: "POST", ...webhook }, token))).status).toBe(400);
  }
  expect((await (await readSettings(request(undefined, token))).json()).webhook).toEqual({ url: hook, method: "POST", token: "" });
  expect(received).toHaveLength(0);
});

test("вебхук и его отправки — только для администратора и только свои", async () => {
  const { slug } = await admin({});
  const other = await admin();
  await book(slug);
  await sendDue();
  expect(await last(other.token)).toBeNull();
  expect((await lastDelivery(request())).status).toBe(401);
  expect((await check(request({ url: hook, method: "POST", token: "" }))).status).toBe(401);
});
