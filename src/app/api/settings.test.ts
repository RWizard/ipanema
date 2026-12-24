import { expect, test } from "vitest";
import { applySeats, emptySchedule, makeGroup, type Schedule, toggleDay } from "@/schedule";
import { GET, POST as save } from "./calendar/route";
import { POST as register } from "./register/route";

const URL = "http://localhost/api/calendar";
const signedIn = (token?: string) => ({ headers: token ? { authorization: `Bearer ${token}` } : undefined });
const registered = async (phone: string): Promise<string> =>
  (await (await register(new Request(URL, { method: "POST", body: JSON.stringify({ phone, code: "0000", firstName: "Анна", lastName: "Соколова" }) }))).json()).token;
const send = (token: string | undefined, body: unknown) => save(new Request(URL, { method: "POST", body: JSON.stringify(body), ...signedIn(token) }));
const open = async (token: string) => (await GET(new Request(URL, signedIn(token)))).json();

const at = (day: number, from: number, to = from) => ({ from: { day, hour: from }, to: { day, hour: to } });
const schedule: Schedule = toggleDay(applySeats(makeGroup(emptySchedule(), at(0, 12, 14), 8), at(0, 14), 1), 6);
const settings = { schedule, timeZone: "Europe/Moscow" };

test("до первого сохранения ни расписания, ни ссылки нет", async () => {
  expect(await open(await registered("+79000002001"))).toMatchObject({ slug: null, timeZone: null, schedule: null });
});

test("сохранённое расписание читается обратно, ссылка появляется и больше не меняется", async () => {
  const token = await registered("+79000002002");
  const response = await send(token, settings);
  expect(response.status).toBe(200);
  const { slug } = await response.json();
  expect(slug).toMatch(/^[a-z0-9]{12}$/);
  expect(await open(token)).toMatchObject({ ...settings, slug });

  const changed = { schedule: applySeats(schedule, at(2, 9), 3), timeZone: "Asia/Yekaterinburg" };
  expect(await (await send(token, changed)).json()).toEqual({ slug });
  expect(await open(token)).toMatchObject({ ...changed, slug });
});

test("одновременные первые сохранения дают одну и ту же ссылку", async () => {
  const token = await registered("+79000002003");
  const answers = await Promise.all([1, 2, 3, 4].map(async () => (await send(token, settings)).json()));
  expect(new Set(answers.map(({ slug }) => slug)).size).toBe(1);
  expect((await open(token)).slug).toBe(answers[0].slug);
});

test("чужой календарь изменить нельзя, даже назвав его в запросе", async () => {
  const [anna, ilya] = await Promise.all([registered("+79000002004"), registered("+79000002005")]);
  const { slug } = await (await send(anna, settings)).json();
  const before = await open(anna);

  const answer = await (await send(ilya, { schedule: emptySchedule(), timeZone: "UTC", slug, adminId: "x", id: "x" })).json();

  expect(answer.slug).not.toBe(slug);
  expect(await open(anna)).toEqual(before);
  expect((await send(undefined, settings)).status).toBe(401);
});

test("неверные настройки не сохраняются", async () => {
  const token = await registered("+79000002006");
  const withSeats = (seats: unknown) => ({ ...settings, schedule: schedule.map((day, i) => (i ? day : { ...day, seats: [seats, ...day.seats.slice(1)] })) });
  const wrong = [
    withSeats(1.5), withSeats(-1), withSeats("2"), withSeats(null), withSeats(1e300),
    { ...settings, schedule: schedule.slice(1) },
    { ...settings, schedule: schedule.map((day) => ({ ...day, seats: day.seats.slice(1) })) },
    { ...settings, schedule: schedule.map(({ seats }) => ({ seats })) },
    { ...settings, timeZone: "Moscow" }, { ...settings, timeZone: "+03:00" }, { schedule }, null,
  ];
  expect(await Promise.all(wrong.map(async (body) => (await send(token, body)).status))).toEqual(wrong.map(() => 400));
  expect((await open(token)).slug).toBeNull();
});
