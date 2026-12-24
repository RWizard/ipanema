import { eq } from "drizzle-orm";
import { SignJWT } from "jose";
import { afterEach, expect, test, vi } from "vitest";
import { issueToken } from "@/auth/token";
import { db } from "@/db";
import { people } from "@/db/schema";
import { GET } from "./calendar/route";
import { POST as login } from "./login/route";
import { POST as register } from "./register/route";

const CODE = "0000";
const NOT_SET_UP = { slug: null, timeZone: null, schedule: null, webhook: null };
const post = (body: unknown) => new Request("http://localhost/api", { method: "POST", body: JSON.stringify(body) });
const openCalendar = (token?: string) => GET(new Request("http://localhost/api/calendar", { headers: token ? { authorization: `Bearer ${token}` } : {} }));
const personIn = (token: string): string => JSON.parse(Buffer.from(token.split(".")[1]!, "base64url").toString()).sub;
const registered = async (phone: string, firstName: string): Promise<string> =>
  (await (await register(post({ phone, code: CODE, firstName, lastName: "Проверкина" }))).json()).token;

afterEach(() => { vi.useRealTimers(); });

test("новый администратор регистрируется и видит свой календарь", async () => {
  const response = await register(post({ phone: "8 900 000-10-01", code: CODE, firstName: " Анна ", lastName: "Соколова", businessName: "Студия «Утро»" }));
  expect(response.status).toBe(200);
  const { token } = await response.json();

  const calendar = await openCalendar(token);

  expect(calendar.status).toBe(200);
  expect(await calendar.json()).toEqual({ ...NOT_SET_UP, businessName: "Студия «Утро»", admin: { firstName: "Анна", lastName: "Соколова" } });
});

test("название бизнеса можно не указывать", async () => {
  const response = await register(post({ phone: "+79000001002", code: CODE, firstName: "Илья", lastName: "Громов", businessName: " " }));
  const { token } = await response.json();
  expect(await (await openCalendar(token)).json()).toEqual({ ...NOT_SET_UP, businessName: null, admin: { firstName: "Илья", lastName: "Громов" } });
});

test("регистрация называет ошибку у каждого поля", async () => {
  const response = await register(post({ phone: "8 900 000", code: "1234", firstName: " ", lastName: "" }));
  expect(response.status).toBe(400);
  expect(await response.json()).toEqual({ errors: {
    phone: "Проверьте номер: цифр не хватает или есть лишние",
    code: "Код не подошёл. Проверьте и введите ещё раз",
    firstName: "Укажите имя",
    lastName: "Укажите фамилию",
  } });
});

test("запрос без полей или не в JSON — ошибка запроса, а не сервера", async () => {
  expect((await register(post({}))).status).toBe(400);
  expect((await register(new Request("http://localhost/api", { method: "POST", body: "не json" }))).status).toBe(400);
});

test("одновременная повторная отправка регистрации не ломается и оставляет один календарь", async () => {
  const send = () => register(post({ phone: "+79000001003", code: CODE, firstName: "Пётр", lastName: "Лебедев" }));
  const responses = await Promise.all([send(), send(), send()]);
  expect(responses.map(({ status }) => status)).toEqual([200, 200, 200]);
  const { token } = await responses[0]!.json();
  expect((await openCalendar(token)).status).toBe(200);
});

test("регистрация с занятым номером впускает и не меняет уже заведённый календарь", async () => {
  await register(post({ phone: "+79000001012", code: CODE, firstName: "Артём", lastName: "Зайцев", businessName: "Мастерская" }));
  const { token } = await (await register(post({ phone: "+79000001012", code: CODE, firstName: "Другое", lastName: "Имя" }))).json();
  expect(await (await openCalendar(token)).json()).toEqual({ ...NOT_SET_UP, businessName: "Мастерская", admin: { firstName: "Артём", lastName: "Зайцев" } });
});

test("символ, который база не хранит, — ошибка у поля", async () => {
  const response = await register(post({ phone: "+79000001013", code: CODE, firstName: "Ан\0на", lastName: "Соколова", businessName: "\0" }));
  expect(response.status).toBe(400);
  expect(Object.keys((await response.json()).errors)).toEqual(["firstName", "businessName"]);
});

test("повторный вход — тем же номером в другой записи, без регистрации", async () => {
  await registered("+7 900 000-10-04", "Ольга");
  const response = await login(post({ phone: "8 (900) 000 10 04", code: CODE }));
  expect(response.status).toBe(200);
  const { token } = await response.json();
  expect((await (await openCalendar(token)).json()).admin.firstName).toBe("Ольга");
});

test("новый номер при входе отправляется на регистрацию", async () => {
  const response = await login(post({ phone: "+79000001005", code: CODE }));
  expect(await response.json()).toEqual({ token: null, firstName: "", lastName: "" });
});

test("клиентский номер отправляется на регистрацию с именем и фамилией и становится администратором", async () => {
  await db.insert(people).values({ phone: "+79000001006", firstName: "Мария", lastName: "Орлова" });
  expect(await (await login(post({ phone: "+79000001006", code: CODE }))).json()).toEqual({ token: null, firstName: "Мария", lastName: "Орлова" });

  await registered("+79000001006", "Мария");

  expect((await (await login(post({ phone: "+79000001006", code: CODE }))).json()).token).toEqual(expect.any(String));
});

test("вход с неверным кодом не раскрывает имя и не впускает", async () => {
  await registered("+79000001007", "Тимур");
  const response = await login(post({ phone: "+79000001007", code: "1234" }));
  expect(response.status).toBe(400);
  expect(await response.json()).toEqual({ errors: { code: "Код не подошёл. Проверьте и введите ещё раз" } });
});

test("без токена, с испорченным и с чужой подписью — 401", async () => {
  const token = await registered("+79000001008", "Юлия");
  const foreign = await new SignJWT().setProtectedHeader({ alg: "HS256" }).setSubject(personIn(token)).setExpirationTime("1h").sign(new TextEncoder().encode("совсем другой ключ подписи, не наш"));
  const unsigned = `${Buffer.from('{"alg":"none"}').toString("base64url")}.${token.split(".")[1]}.`;
  const statuses = await Promise.all([undefined, "broken.token", foreign, unsigned, token].map(async (value) => (await openCalendar(value)).status));
  expect(statuses).toEqual([401, 401, 401, 401, 200]);
});

test("токен действует 30 дней, потом 401", async () => {
  const token = await registered("+79000001009", "Сергей");
  const day = 24 * 60 * 60 * 1000;
  const start = Date.now();
  vi.useFakeTimers({ toFake: ["Date"], now: start + 29 * day });
  expect((await openCalendar(token)).status).toBe(200);
  vi.setSystemTime(start + 31 * day);
  expect((await openCalendar(token)).status).toBe(401);
});

test("администратор видит только свой календарь, даже если назвал в запросе чужой", async () => {
  const [anna, ilya] = await Promise.all([registered("+79000001010", "Анна"), registered("+79000001011", "Илья")]);
  const own = async (token: string, query = "") => (await (await GET(new Request(`http://localhost/api/calendar${query}`, { headers: { authorization: `Bearer ${token}` } }))).json()).admin.firstName;
  expect([await own(anna), await own(ilya), await own(ilya, `?adminId=${personIn(anna)}`)]).toEqual(["Анна", "Илья", "Илья"]);
});

test("вошедший без календаря — клиент — получает 403, а не 401: его вход остаётся", async () => {
  await db.insert(people).values({ phone: "+79000001014", firstName: "Мария", lastName: "Орлова" });
  const [person] = await db.select().from(people).where(eq(people.phone, "+79000001014"));
  expect((await openCalendar(await issueToken(person!.id))).status).toBe(403);
});
