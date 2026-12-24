import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { applySeats, emptySchedule, type Schedule, toggleDay } from "@/schedule";
import { POST as saveSettings } from "./calendar/route";
import { POST as clientLogin } from "./client/login/route";
import { POST as clientRegister } from "./client/register/route";
import { GET as readWeek } from "./calendars/[slug]/route";
import { POST as bookTime } from "./calendars/[slug]/bookings/route";
import { POST as cancelBooking } from "./my/bookings/[id]/cancel/route";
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
const to = (slug: string) => ({ params: Promise.resolve({ slug }) });

const at = (day: number, from: number, last = from) => ({ from: { day, hour: from }, to: { day, hour: last } });
const fill = (...steps: [ReturnType<typeof at>, number][]): Schedule => steps.reduce((schedule, [range, seats]) => applySeats(schedule, range, seats), emptySchedule());

let phones = 0;
const newPhone = () => `+7901000${String(++phones).padStart(4, "0")}`;

async function calendar(schedule: Schedule, timeZone = "Europe/Moscow", businessName: string | null = "Студия «Утро»") {
  const { token } = await (await register(request({ phone: newPhone(), code: "0000", firstName: "Анна", lastName: "Соколова", businessName }))).json();
  const { slug } = await (await saveSettings(request({ schedule, timeZone }, token))).json();
  return { slug: slug as string, token: token as string };
}

const week = async (slug: string, monday?: string, token?: string) => (await readWeek(request(undefined, token, monday ? `?week=${monday}` : ""), to(slug))).json();

test("неделя по ссылке: часы из настроек, свободные места и недоступное", async () => {
  // Понедельник 9–10 индивидуально, среда 11 на пять мест, воскресенье выключено.
  const { slug } = await calendar(toggleDay(fill([at(0, 9, 10), 1], [at(2, 11), 5], [at(6, 23), 1]), 6));

  const seen = await week(slug);

  expect(seen).toMatchObject({
    title: "Студия «Утро»", adminName: "Анна Соколова", timeZone: "Europe/Moscow",
    week: "2027-01-11", today: "2027-01-12", hours: [9, 11], me: null, own: false,
  });
  expect(seen.cells[2][11]).toEqual({ seats: 5, left: 5, mine: false });
  expect(seen.cells[2][9]).toBeNull();
  expect(seen.cells[0][9]).toBeNull(); // понедельник прошёл
  expect(seen.cells[6][23]).toBeNull(); // день выключен
  expect((await week(slug, "2027-01-18")).cells[0][9]).toEqual({ seats: 1, left: 1, mine: false });
});

test("прошедшие недели не показываются, будущие — без ограничения", async () => {
  const { slug } = await calendar(fill([at(0, 9), 1]));
  expect((await week(slug, "2026-12-28")).week).toBe("2027-01-11");
  expect((await week(slug, "чепуха")).week).toBe("2027-01-11");
  expect((await week(slug, "2099-06-03")).week).toBe("2099-06-01");
});

test("по несуществующей ссылке — 404", async () => {
  const response = await readWeek(request(), to("net-takoi"));
  expect(response.status).toBe(404);
});

const client = (phone = newPhone()) => ({ firstName: "Вера", lastName: "Титова", phone, code: "0000" });
const book = (slug: string, date: string, hour: number, who: object | string = client()) =>
  bookTime(typeof who === "string" ? request({ date, hour }, who) : request({ date, hour, ...who }), to(slug));
const statuses = (responses: Response[]) => responses.map(({ status }) => status).sort();
const reason = async (response: Response) => (await response.json()).reason;

test("клиент записывается с именем и кодом, а дальше — по токену", async () => {
  const { slug } = await calendar(fill([at(2, 11, 12), 1]));

  const first = await book(slug, "2027-01-13", 11);
  expect(first.status).toBe(201);
  const { token } = await first.json();
  expect((await book(slug, "2027-01-13", 12, token)).status).toBe(201);

  const seen = await week(slug, undefined, token);
  expect(seen.me).toMatchObject({ firstName: "Вера", lastName: "Титова" });
  expect(seen.cells[2][11]).toEqual({ seats: 1, left: 0, mine: true });
  expect((await week(slug)).cells[2][11]).toEqual({ seats: 1, left: 0, mine: false });
});

test("одновременные запросы не превышают число мест", async () => {
  const { slug } = await calendar(fill([at(2, 11), 3]));

  const responses = await Promise.all(Array.from({ length: 10 }, () => book(slug, "2027-01-13", 11)));

  expect(statuses(responses)).toEqual([201, 201, 201, 409, 409, 409, 409, 409, 409, 409]);
  const refused = await Promise.all(responses.filter(({ status }) => status === 409).map(reason));
  expect(new Set(refused)).toEqual(new Set(["taken"]));
  expect((await week(slug)).cells[2][11]).toEqual({ seats: 3, left: 0, mine: false });
});

test("на одно время второй раз записаться нельзя, на другое и в другой календарь — можно", async () => {
  const [mine, other] = [await calendar(fill([at(2, 11, 12), 5])), await calendar(fill([at(2, 11), 5]))];
  const who = client();

  const same = await Promise.all([1, 2, 3].map(() => book(mine.slug, "2027-01-13", 11, who)));
  expect(statuses(same)).toEqual([201, 409, 409]);
  expect(await reason(same.find(({ status }) => status === 409)!)).toBe("twice");
  expect((await book(mine.slug, "2027-01-13", 12, who)).status).toBe(201);
  expect((await book(mine.slug, "2027-01-20", 11, who)).status).toBe(201);
  expect((await book(other.slug, "2027-01-13", 11, who)).status).toBe(201);
});

test("время вне расписания, начавшееся и в выключенный день сервер не записывает", async () => {
  // Вторник 10:00 уже идёт, среда выключена.
  const { slug } = await calendar(toggleDay(fill([at(1, 10, 11), 1], [at(2, 11), 1]), 2));
  const closed = await Promise.all([
    book(slug, "2027-01-12", 10), // началось в 10:00, сейчас 10:20
    book(slug, "2027-01-05", 11), // прошлая неделя
    book(slug, "2027-01-13", 11), // день выключен
    book(slug, "2027-01-12", 12), // часа нет в расписании
  ]);
  expect(await Promise.all(closed.map(reason))).toEqual(["closed", "closed", "closed", "closed"]);
  expect((await book(slug, "2027-01-12", 11)).status).toBe(201);
});

test("чужие имена и телефоны не попадают в ответы, а имя знакомого номера не меняется при новой записи", async () => {
  const { slug } = await calendar(fill([at(2, 11), 5]), "Europe/Moscow", null);
  await book(slug, "2027-01-13", 11, { ...client("+79019990001"), firstName: "Секретнов", lastName: "Тайный" });

  const stranger = await (await book(slug, "2027-01-13", 11, { ...client(), firstName: "Пётр" })).json();
  expect(Object.keys(stranger)).toEqual(["token"]);
  const answers = JSON.stringify([stranger, await week(slug), await week(slug, undefined, stranger.token)]);
  expect(answers).not.toMatch(/Секретнов|Тайный|9019990001/);

  const again = await (await book(slug, "2027-01-20", 11, { ...client("+79019990001"), firstName: "Другое", lastName: "Имя" })).json();
  expect((await week(slug, undefined, again.token)).me).toEqual({ firstName: "Секретнов", lastName: "Тайный", phone: "+79019990001", isAdmin: false });
});

test("без имени, номера и верного кода не записаться", async () => {
  const { slug } = await calendar(fill([at(2, 11), 1]));
  const response = await book(slug, "2027-01-13", 11, { firstName: " ", lastName: "", phone: "8 900", code: "1234" });
  expect(response.status).toBe(400);
  expect(Object.keys((await response.json()).errors)).toEqual(["phone", "code", "firstName", "lastName"]);
  expect((await book(slug, "2027-02-30", 11)).status).toBe(400);
  expect((await book(slug, "2027-01-13", 24)).status).toBe(400);
  expect((await book("net-takoi", "2027-01-13", 11)).status).toBe(404);
  // Негодный токен — 401, по нему браузер забывает вход.
  expect((await book(slug, "2027-01-13", 11, "broken.token.value")).status).toBe(401);
  expect((await readWeek(request(undefined, "broken.token.value"), to(slug))).status).toBe(401);
  expect((await week(slug)).cells[2][11].left).toBe(1);
});

test("переход на летнее время: час, которого нет, недоступен, остальные не съезжают", async () => {
  vi.setSystemTime(new Date("2027-03-22T00:00:00Z"));
  // В Берлине в воскресенье 28 марта 2027 после 1:59 сразу 3:00.
  const { slug } = await calendar(fill([at(6, 1, 3), 1]), "Europe/Berlin");

  const sunday = (await week(slug)).cells[6];
  expect([sunday[1], sunday[2], sunday[3]].map((cell) => cell !== null)).toEqual([true, false, true]);
  expect(await reason(await book(slug, "2027-03-28", 2))).toBe("closed");

  // 3:00 по Берлину — уже 1:00 UTC: за минуту до этого записаться можно, в этот момент — нет.
  vi.setSystemTime(new Date("2027-03-28T01:00:00Z"));
  expect(await reason(await book(slug, "2027-03-28", 3))).toBe("closed");
  vi.setSystemTime(new Date("2027-03-28T00:59:00Z"));
  expect((await book(slug, "2027-03-28", 3)).status).toBe(201);
});

test("переход на зимнее время: повторившийся час — одна ячейка", async () => {
  vi.setSystemTime(new Date("2027-10-25T00:00:00Z"));
  const { slug } = await calendar(fill([at(6, 2), 1]), "Europe/Berlin");

  expect((await book(slug, "2027-10-31", 2)).status).toBe(201);
  expect((await week(slug)).cells[6][2]).toEqual({ seats: 1, left: 0, mine: false });
  // Первый из двух часов «2:00» начинается в 0:00 UTC.
  vi.setSystemTime(new Date("2027-10-31T00:00:00Z"));
  expect((await week(slug)).cells[6][2]).toBeNull();
});

test("пояс того, кто смотрит, ничего не меняет: день и час — по поясу календаря", async () => {
  const own = process.env.TZ;
  // В Окленде уже среда 13 января, по UTC ещё вторник.
  const { slug } = await calendar(fill([at(2, 9, 10), 1]), "Pacific/Auckland");
  vi.setSystemTime(new Date("2027-01-12T20:30:00Z"));
  try {
    const seen = await Promise.all(["Pacific/Kiritimati", "America/Los_Angeles", "UTC"].map(async (zone) => {
      process.env.TZ = zone;
      return week(slug);
    }));
    expect(seen[1]).toEqual(seen[0]);
    expect(seen[2]).toEqual(seen[0]);
    expect(seen[0]).toMatchObject({ today: "2027-01-13", week: "2027-01-11" });
    // В Окленде сейчас 9:30: девятичасовая ячейка уже идёт, десятичасовая ещё впереди.
    expect([seen[0].cells[2][9], seen[0].cells[2][10]]).toEqual([null, { seats: 1, left: 1, mine: false }]);
  } finally {
    process.env.TZ = own;
  }
});

test("свою запись клиент видит и после того, как время убрали из расписания", async () => {
  const { slug, token: admin } = await calendar(fill([at(2, 9), 1], [at(2, 15), 1]));
  const { token } = await (await book(slug, "2027-01-13", 15)).json();

  await saveSettings(request({ schedule: fill([at(2, 9), 1]), timeZone: "Europe/Moscow" }, admin));

  const seen = await week(slug, undefined, token);
  expect(seen.hours).toEqual([9, 15]);
  expect(seen.cells[2][15]).toEqual({ seats: 0, left: 0, mine: true });
  const others = await week(slug);
  expect([others.hours, others.cells[2][15]]).toEqual([[9, 9], null]);
});

test("после смены пояса на полчаса прежняя запись занимает обе ячейки, которые пересекает", async () => {
  const { slug, token: admin } = await calendar(fill([at(2, 11), 1]));
  const who = client();
  await book(slug, "2027-01-13", 11, who);

  // 11:00 по Москве — это 13:30 в Калькутте.
  await saveSettings(request({ schedule: fill([at(2, 13, 15), 1]), timeZone: "Asia/Kolkata" }, admin));

  const cells = (await week(slug)).cells[2];
  expect([cells[13].left, cells[14].left, cells[15].left]).toEqual([0, 0, 1]);
  expect(await reason(await book(slug, "2027-01-13", 13))).toBe("taken");
  expect(await reason(await book(slug, "2027-01-13", 14, who))).toBe("twice");
});

const mine = async (token?: string) => (await myBookings(request(undefined, token))).json();
/** Записывает и отдаёт токен клиента. */
const booked = async (slug: string, date: string, hour: number, who: object | string = client()) =>
  typeof who === "string" ? (await book(slug, date, hour, who), who) : ((await (await book(slug, date, hour, who)).json()).token as string);

test("клиент видит свои записи ко всем администраторам", async () => {
  const studio = await calendar(fill([at(2, 11), 5]));
  const solo = await calendar(fill([at(2, 9), 1]), "Asia/Yekaterinburg", null);

  const token = await booked(studio.slug, "2027-01-13", 11);
  await booked(solo.slug, "2027-01-13", 9, token);

  const seen = await mine(token);
  expect(seen.me).toMatchObject({ firstName: "Вера", lastName: "Титова", isAdmin: false });
  expect(seen.bookings).toEqual([
    { id: expect.any(String), slug: solo.slug, title: "Анна Соколова", adminName: null, timeZone: "Asia/Yekaterinburg", startsAt: "2027-01-13T04:00:00.000Z", seats: 1, status: "upcoming" },
    { id: expect.any(String), slug: studio.slug, title: "Студия «Утро»", adminName: "Анна Соколова", timeZone: "Europe/Moscow", startsAt: "2027-01-13T08:00:00.000Z", seats: 5, status: "upcoming" },
  ]);
});

const cancel = (id: string, token?: string) => cancelBooking(request({}, token), { params: Promise.resolve({ id }) });

test("после отмены место сразу свободно, и на него записывается другой человек", async () => {
  const { slug } = await calendar(fill([at(2, 11), 1]));
  const token = await booked(slug, "2027-01-13", 11);
  expect(await reason(await book(slug, "2027-01-13", 11))).toBe("taken");

  const [{ id }] = (await mine(token)).bookings;
  expect((await cancel(id, token)).status).toBe(200);

  expect((await week(slug)).cells[2][11]).toEqual({ seats: 1, left: 1, mine: false });
  expect((await book(slug, "2027-01-13", 11)).status).toBe(201);
  expect((await mine(token)).bookings).toMatchObject([{ id, status: "cancelled" }]);
});

test("начавшуюся или уже отменённую запись отменить нельзя", async () => {
  const { slug } = await calendar(fill([at(1, 11, 12), 1]));
  const token = await booked(slug, "2027-01-12", 11);
  await booked(slug, "2027-01-12", 12, token);
  const [eleven, noon] = (await mine(token)).bookings;

  expect((await cancel(noon.id, token)).status).toBe(200);
  expect((await cancel(noon.id, token)).status).toBe(409);
  // 11:00 по Москве: запись началась.
  vi.setSystemTime(new Date("2027-01-12T08:00:00Z"));
  expect((await cancel(eleven.id, token)).status).toBe(409);
  expect((await mine(token)).bookings).toMatchObject([{ status: "past" }, { status: "cancelled" }]);
  expect((await week(slug, undefined, token)).cells[1][12]).toEqual({ seats: 1, left: 1, mine: false });
});

test("чужую запись не увидеть и не отменить", async () => {
  const { slug, token: admin } = await calendar(fill([at(2, 11), 5]));
  const owner = await booked(slug, "2027-01-13", 11);
  const stranger = await booked(slug, "2027-01-13", 11);
  const [{ id }] = (await mine(owner)).bookings;

  expect((await mine(stranger)).bookings).toHaveLength(1);
  expect((await mine(stranger)).bookings[0].id).not.toBe(id);
  // Администратор отменяет записи в своём кабинете, а не как клиент.
  expect((await mine(admin)).bookings).toEqual([]);
  // Но кабинет у такого клиента есть, и шапка ведёт его туда.
  expect([(await mine(admin)).me.isAdmin, (await week(slug, undefined, admin)).me.isAdmin]).toEqual([true, true]);
  expect(await Promise.all([stranger, admin].map(async (token) => (await cancel(id, token)).status))).toEqual([404, 404]);
  expect((await cancel("чепуха", owner)).status).toBe(404);
  expect((await cancel(id)).status).toBe(401);
  expect((await cancel(id, "broken.token.value")).status).toBe(401);
  expect((await myBookings(request())).status).toBe(401);
  expect((await mine(owner)).bookings).toMatchObject([{ id, status: "upcoming" }]);
});

test("клиент входит по номеру; незнакомый номер сначала называет себя", async () => {
  const { slug } = await calendar(fill([at(2, 11), 5]));
  const who = client();
  await book(slug, "2027-01-13", 11, who);

  const known = await (await clientLogin(request({ phone: who.phone, code: "0000" }))).json();
  expect((await mine(known.token)).bookings).toHaveLength(1);

  const phone = newPhone();
  expect(await (await clientLogin(request({ phone, code: "0000" }))).json()).toEqual({ token: null, firstName: "", lastName: "" });
  expect((await clientRegister(request({ phone, code: "0000", firstName: " ", lastName: "" }))).status).toBe(400);
  const { token } = await (await clientRegister(request({ phone, code: "0000", firstName: "Пётр", lastName: "Лебедев" }))).json();
  expect(await mine(token)).toEqual({ me: { firstName: "Пётр", lastName: "Лебедев", phone, isAdmin: false }, bookings: [] });
  expect((await clientLogin(request({ phone, code: "1234" }))).status).toBe(400);
});
