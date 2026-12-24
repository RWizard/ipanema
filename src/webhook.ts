/**
 * Формат вебхука. Из этого описания строятся и настоящая отправка, и объяснение на экране настроек,
 * поэтому они не расходятся. Файл идёт и в браузер: ни базы, ни Node здесь нет.
 */
export const METHODS = ["POST", "GET"] as const;
export type Webhook = { url: string; method: (typeof METHODS)[number]; token: string };
export const NO_WEBHOOK: Webhook = { url: "", method: "POST", token: "" };

/** Поля отправки: имя (точка — вложенность в JSON), объяснение и пример значения. */
export const FIELDS = [
  ["event", "booking.created — новая запись, booking.cancelled — отмена, webhook.check — проверка", "booking.created"],
  ["deliveryId", "номер отправки; одинаков при повторах", "01999f21-7c3a-7a10-9d2e-5b1f0c4a8e11"],
  ["sentAt", "время отправки", "2027-01-12T10:20:00+03:00"],
  ["booking.id", "номер записи", "01999f20-11aa-7bcd-8e01-2f3a4b5c6d7e"],
  ["booking.start", "начало", "2027-01-14T18:00:00+03:00"],
  ["booking.end", "конец", "2027-01-14T19:00:00+03:00"],
  ["booking.timeZone", "часовой пояс календаря", "Europe/Moscow"],
  ["booking.type", "вид ячейки: individual или group", "group"],
  ["booking.status", "состояние: active или cancelled", "active"],
  ["client.firstName", "имя клиента", "Мария"],
  ["client.lastName", "фамилия клиента", "Орлова"],
  ["client.phone", "телефон клиента", "+79001234567"],
  ["calendar.url", "ссылка на календарь", "https://ipanema.example/anna7k2m"],
  ["calendar.businessName", "название бизнеса; пустое, если не указано", "Студия «Утро»"],
] as const;

export type FieldName = (typeof FIELDS)[number][0];
export type Values = Record<FieldName, string>;
export type Event = "booking.created" | "booking.cancelled" | "webhook.check";

export const exampleValues = () => Object.fromEntries(FIELDS.map(([name, , example]) => [name, example])) as Values;

function nested(values: Values) {
  const body: Record<string, string | Record<string, string>> = {};
  for (const [name] of FIELDS) {
    const [group, key] = name.split(".") as [string, string?];
    if (key) body[group] = { ...(body[group] as Record<string, string> | undefined), [key]: values[name] };
    else body[group] = values[name];
  }
  return body;
}

/** Запрос во внешнюю систему: POST несёт JSON, GET — те же данные параметрами адреса. */
export function toRequest({ url, method, token }: Webhook, values: Values) {
  const target = new URL(url);
  if (method === "GET") for (const [name] of FIELDS) target.searchParams.set(name, values[name]);
  const headers: Record<string, string> = {
    ...(token && { authorization: `Bearer ${token}` }),
    ...(method === "POST" && { "content-type": "application/json" }),
  };
  return { url: target.href, method, headers, body: method === "POST" ? JSON.stringify(nested(values), null, 2) : undefined };
}

/** Что не так с адресом; null — годится. Пустой адрес — «вебхука нет», это решает тот, кто спрашивает. */
export function urlError(raw: string): string | null {
  const url = URL.parse(raw.trim());
  if (!url || !/^https?:$/.test(url.protocol)) return "Нужен адрес вида https://example.com/путь";
  return url.username || url.password ? "Уберите логин и пароль из адреса, для этого есть токен" : null;
}

/** Токен уходит в заголовок запроса, а туда помещаются не любые знаки. */
export const tokenError = (token: string): string | null => (/^[\x21-\x7e]*$/.test(token.trim()) ? null : "Только латиница, цифры и знаки, без пробелов");
