import { z } from "zod";
import { FIRST_NAME_ERROR, LAST_NAME_ERROR } from "./names";
import { normalizePhone, PHONE_ERROR } from "./phone";
import { DAYS, HOURS_IN_DAY } from "./schedule";
import { isTimeZone } from "./timeZone";
import { METHODS, tokenError, urlError } from "./webhook";

const CONFIRMATION_CODE = "0000";
const CODE_ERROR = "Код не подошёл. Проверьте и введите ещё раз";

/** PostgreSQL не хранит нулевой символ: без проверки запрос падал бы уже в базе. */
const text = (message?: string) => z.string(message).trim().refine((value) => !value.includes("\0"), "Уберите лишние символы");
const filled = (message: string) => text(message).min(1, message);

/** Номер в любом привычном виде и код к нему: одинаково для входа и для регистрации. */
export const PhoneAndCode = z.object({
  phone: z.string(PHONE_ERROR).transform((raw, context) => {
    const phone = normalizePhone(raw);
    if (phone) return phone;
    context.addIssue(PHONE_ERROR);
    return z.NEVER;
  }),
  code: z.string(CODE_ERROR).trim().refine((code) => code === CONFIRMATION_CODE, CODE_ERROR),
});

/** Номер и код вместе с тем, как человека зовут. */
export const Person = PhoneAndCode.extend({ firstName: filled(FIRST_NAME_ERROR), lastName: filled(LAST_NAME_ERROR) });

export const Registration = Person.extend({
  businessName: text().nullish().transform((name) => name || null),
});

/** Время записи: дата и час по поясу календаря. */
export const Time = z.object({ date: z.iso.date(), hour: z.int().min(0).max(HOURS_IN_DAY - 1) });
/** Запись того, кто ещё не вошёл: вместе со временем — кто он. */
export const GuestBooking = Person.extend(Time.shape);

const passes = (check: (value: string) => string | null) =>
  text().superRefine((value, context) => {
    const error = check(value);
    if (error) context.addIssue(error);
  });
const hook = { method: z.enum(METHODS), token: passes(tokenError) };
export const WebhookCheck = z.object({ url: passes(urlError), ...hook });

export const Settings = z.object({
  schedule: z.array(z.object({ open: z.boolean(), seats: z.array(z.int().nonnegative()).length(HOURS_IN_DAY) })).length(DAYS.length),
  timeZone: z.string().refine(isTimeZone, "Такого пояса нет в справочнике"),
  /** Пустой адрес — вебхука нет; поле не прислано — прежний остаётся. */
  webhook: z.object({ url: passes((url) => (url ? urlError(url) : null)), ...hook }).optional(),
});

/** В журнал идёт только причина: сама ошибка запроса к базе содержит телефон и имя. */
function failed(error: Error): Response {
  console.error("Запрос не выполнен:", error.cause ?? error);
  return Response.json({ error: "Не удалось выполнить запрос" }, { status: 500 });
}

/** Маршрут с проверенными данными. Ошибки возвращаются по одной на поле: { errors: { поле: текст } }. */
export function inputRoute<Schema extends z.ZodType>(schema: Schema, handler: (input: z.output<Schema>) => Promise<Response>) {
  return async (request: Request): Promise<Response> => {
    const result = schema.safeParse(await request.json().catch(() => null));
    if (result.success) return handler(result.data).catch(failed);
    const fields = Object.entries(z.flattenError(result.error).fieldErrors as Record<string, string[]>);
    return Response.json({ errors: Object.fromEntries(fields.map(([field, messages]) => [field, messages[0]])) }, { status: 400 });
  };
}
