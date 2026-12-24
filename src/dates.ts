/** Даты календаря — строки «ГГГГ-ММ-ДД». Счёт идёт в UTC, чтобы не вмешивался пояс того, кто считает. */
export const DAY_MS = 24 * 60 * 60 * 1000;

const utc = (date: string) => new Date(`${date}T00:00:00Z`);
/** Середина дня: смещение пояса на эту дату берётся по ней. */
export const noon = (date: string): Date => new Date(`${date}T12:00:00Z`);

export const addDays = (date: string, days: number): string => new Date(utc(date).getTime() + days * DAY_MS).toISOString().slice(0, 10);
/** День недели; 0 — понедельник. */
export const weekday = (date: string): number => (utc(date).getUTCDay() + 6) % 7;
export const weekStart = (date: string): string => addDays(date, -weekday(date));

const DAY_MONTH = new Intl.DateTimeFormat("ru", { day: "numeric", month: "long", timeZone: "UTC" });
const DAY_MONTH_YEAR = new Intl.DateTimeFormat("ru", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

export const dayMonth = (date: string): string => DAY_MONTH.format(utc(date));
/** «12–18 января 2027»: неделя, начинающаяся с этого понедельника. */
export const weekLabel = (monday: string): string => DAY_MONTH_YEAR.formatRange(utc(monday), utc(addDays(monday, 6))).replace(/\s+г\./g, "");
