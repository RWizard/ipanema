import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { applySeats, emptySchedule, type Schedule } from "@/schedule";
import { POST as cancelBooking } from "./calendar/bookings/[id]/cancel/route";
import { GET as readBookings } from "./calendar/bookings/route";
import { POST as saveSettings } from "./calendar/route";
import { GET as readWeek } from "./calendars/[slug]/route";
import { POST as bookTime } from "./calendars/[slug]/bookings/route";
import { GET as myBookings } from "./my/bookings/route";
import { POST as register } from "./register/route";

/** Вторник, 12 января 2027, 10:20 по Москве. */
const NOW = new Date("2027-01-12T07:20:00Z");

beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"], now: NOW }); });
afterEach(() => { vi.useRealTimers(); });

const request = (body?: unknown, token?: string, query = "") =>
  new Request(`http://localhost/api${query}`, {
    method: body === undefined ? "GET" : "POST",
    body: JSON.stringify(body),
    headers: token ? { authorization: `Bearer ${token}` } : {},
  });

const at = (day: number, from: number, last = from) => ({ from: { day, hour: from }, to: { day, hour: last } });
const fill = (...steps: [ReturnType<typeof at>, number][]): Schedule => steps.reduce((schedule, [range, seats]) => applySeats(schedule, range, seats), emptySchedule());

let phones = 0;
const newPhone = () => `+7902000${String(++phones).padStart(4, "0")}`;

async function calendar(schedule: Schedule, timeZone = "Europe/Moscow") {
  const { token } = await (await register(request({ phone: newPhone(), code: "0000", firstName: "Анна", lastName: "Соколова" }))).json();
  const { slug } = await (await saveSettings(request({ schedule, timeZone }, token))).json();
  return { slug: slug as string, token: token as string, save: (next: Schedule, zone = timeZone) => saveSettings(request({ schedule: next, timeZone: zone }, token)) };
}

/** Записывает нового клиента и отдаёт его номер и токен. */
async function booked(slug: string, date: string, hour: number, firstName = "Вера") {
  const phone = newPhone();
  const response = await bookTime(request({ date, hour, firstName, lastName: "Титова", phone, code: "0000" }), { params: Promise.resolve({ slug }) });
  expect(response.status).toBe(201);
  return { phone, token: (await response.json()).token as string };
}

const seen = async (token: string, monday?: string) => (await readBookings(request(undefined, token, monday ? `?week=${monday}` : ""))).json();
const cancel = (id: string, token?: string) => cancelBooking(request({}, token), { params: Promise.resolve({ id }) });

test("неделя администратора: часы из настроек, записи с именем и номером", async () => {
  const { slug, token } = await calendar(fill([at(2, 11), 8], [at(3, 15), 1]));
  const { phone } = await booked(slug, "2027-01-13", 11);

  const week = await seen(token);

  expect(week).toMatchObject({ week: "2027-01-11", today: "2027-01-12", hours: [11, 15], any: true });
  expect(week.bookings).toEqual([
    { id: expect.any(String), date: "2027-01-13", time: "11:00–12:00", hour: 11, seats: 8, cancelled: false, past: false, firstName: "Вера", lastName: "Титова", phone },
  ]);
  expect(week.cells[2][11]).toEqual({ seats: 8, past: false, ids: [week.bookings[0].id] });
  expect(week.cells[3][15]).toEqual({ seats: 1, past: false, ids: [] });
  expect(week.cells[0][11]).toEqual({ seats: 0, past: true, ids: [] });
});

test("недели листаются в обе стороны, пустая неделя не значит, что записей не было", async () => {
  const { slug, token } = await calendar(fill([at(2, 11), 1]));
  expect((await seen(token)).any).toBe(false);
  await booked(slug, "2027-01-20", 11);

  expect(await seen(token, "2027-01-04")).toMatchObject({ week: "2027-01-04", bookings: [], any: true });
  expect(await seen(token, "2027-01-21")).toMatchObject({ week: "2027-01-18", bookings: [{ date: "2027-01-20" }] });
  expect((await seen(token, "чепуха")).week).toBe("2027-01-11");
});

test("запись вне нынешних часов расписания остаётся в списке, после смены пояса — со своим временем", async () => {
  const { slug, token, save } = await calendar(fill([at(2, 11), 1]));
  await booked(slug, "2027-01-13", 11);

  await save(fill([at(2, 18), 1]));
  expect(await seen(token)).toMatchObject({ hours: [18, 18], bookings: [{ time: "11:00–12:00" }] });

  // Калькутта на 2,5 часа впереди Москвы: 11:00 по Москве — 13:30.
  await save(fill([at(2, 18), 1]), "Asia/Kolkata");
  const week = await seen(token);
  expect(week.bookings).toMatchObject([{ date: "2027-01-13", time: "13:30–14:30" }]);
  expect([13, 14].map((hour) => week.cells[2][hour].ids)).toEqual([[week.bookings[0].id], [week.bookings[0].id]]);
});

test("после отмены администратором место свободно, а запись отмечена отменённой", async () => {
  const { slug, token } = await calendar(fill([at(2, 11), 1]));
  const { token: client } = await booked(slug, "2027-01-13", 11);
  const [{ id }] = (await seen(token)).bookings;

  expect((await cancel(id, token)).status).toBe(200);

  expect((await (await myBookings(request(undefined, client))).json()).bookings).toMatchObject([{ status: "cancelled" }]);

  expect((await seen(token)).bookings).toMatchObject([{ id, cancelled: true }]);
  const free = await (await readWeek(request(), { params: Promise.resolve({ slug }) })).json();
  expect(free.cells[2][11]).toEqual({ seats: 1, left: 1, mine: false });
  expect((await cancel(id, token)).status).toBe(409);
});

test("начавшуюся запись отменить нельзя", async () => {
  const { slug, token } = await calendar(fill([at(1, 11), 1]));
  await booked(slug, "2027-01-12", 11);
  // 11:00 по Москве.
  vi.setSystemTime(new Date("2027-01-12T08:00:00Z"));
  const [{ id, past }] = (await seen(token)).bookings;
  expect(past).toBe(true);
  expect((await cancel(id, token)).status).toBe(409);
});

test("видны и отменяются записи только своего календаря", async () => {
  const mine = await calendar(fill([at(2, 11), 5]));
  const other = await calendar(fill([at(2, 11), 5]));
  const client = await booked(other.slug, "2027-01-13", 11);
  const [{ id }] = (await seen(other.token)).bookings;

  expect(await seen(mine.token)).toMatchObject({ bookings: [], any: false });
  expect((await cancel(id, mine.token)).status).toBe(404);
  expect((await cancel("чепуха", mine.token)).status).toBe(404);
  expect((await cancel(id)).status).toBe(401);
  expect((await cancel(id, client.token)).status).toBe(403);
  expect((await readBookings(request(undefined, client.token))).status).toBe(403);
  expect((await seen(other.token)).bookings).toMatchObject([{ cancelled: false }]);
});

test("без сохранённого расписания записей и часов нет", async () => {
  const { token } = await (await register(request({ phone: newPhone(), code: "0000", firstName: "Анна", lastName: "Соколова" }))).json();
  expect(await seen(token)).toMatchObject({ hours: null, bookings: [], any: false });
});
