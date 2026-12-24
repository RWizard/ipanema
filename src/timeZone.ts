import { DAY_MS } from "./dates";

export type ZoneOption = { value: string; label: string; hint: string };

/** Имя пояса из справочника. Голое смещение вроде «+03:00» — не пояс: оно не знает о летнем времени. */
export function isTimeZone(id: string): boolean {
  if (!/^[A-Za-z]/.test(id)) return false;
  try {
    new Intl.DateTimeFormat("ru", { timeZone: id });
    return true;
  } catch {
    return false;
  }
}

const nameOf = (id: string, style: Intl.DateTimeFormatOptions["timeZoneName"], at: Date) =>
  new Intl.DateTimeFormat("ru", { timeZone: id, timeZoneName: style }).formatToParts(at).find(({ type }) => type === "timeZoneName")?.value ?? id;

const isOffset = (name: string) => /^(GMT|UTC)/.test(name);

const LETTERS = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"];

/** Страны, в которых действует пояс. Списка стран у Intl нет, поэтому перебираются все двухбуквенные коды. */
function countriesByZone(): Map<string, string> {
  const names = new Intl.DisplayNames("ru", { type: "region", fallback: "none" });
  const pairs = LETTERS.flatMap((first) => LETTERS.map((second) => first + second)).flatMap((code) => {
    const country = names.of(code);
    // Метод новый: в браузере без него пояс находится по городу, английскому имени и смещению.
    const zones = country ? (new Intl.Locale("und", { region: code }) as LocaleWithZones).getTimeZones?.() : undefined;
    return (zones ?? []).map((zone) => [zone, country!] as const);
  });
  return new Map(pairs);
}
type LocaleWithZones = Intl.Locale & { getTimeZones?: () => string[] | undefined };

/** «Москва, UTC+3»; смещение — на указанный момент. Где у пояса нет названия, берётся город. */
export function zoneLabel(id: string, at: Date): string {
  const city = id.split("/").at(-1)!.replaceAll("_", " ");
  const name = nameOf(id, "long", at).replace(/, (стандартное|летнее) время$/, "");
  return `${isOffset(name) ? city : name}, ${nameOf(id, "shortOffset", at).replace("GMT", "UTC")}`;
}

const wallFormats = new Map<string, Intl.DateTimeFormat>();
const WALL = { hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" } as const;

/** Что показывают часы пояса в этот момент, записанное как время UTC. */
function wallClock(instant: number, timeZone: string): number {
  const format = wallFormats.get(timeZone) ?? new Intl.DateTimeFormat("en-US", { timeZone, ...WALL });
  wallFormats.set(timeZone, format);
  const part = Object.fromEntries(format.formatToParts(instant).map(({ type, value }) => [type, Number(value)]));
  return Date.UTC(part.year!, part.month! - 1, part.day, part.hour, part.minute, part.second);
}

/** Момент по часам пояса со смещением: «2027-01-14T18:00:00+03:00». */
export function isoIn(timeZone: string, at: Date): string {
  const wall = wallClock(at.getTime(), timeZone);
  const offset = Math.round((wall - at.getTime()) / 60_000);
  const two = (value: number) => String(Math.trunc(value)).padStart(2, "0");
  return `${new Date(wall).toISOString().slice(0, 19)}${offset < 0 ? "-" : "+"}${two(Math.abs(offset) / 60)}:${two(Math.abs(offset) % 60)}`;
}

/** Какое в поясе число в этот момент. */
export const dateIn = (timeZone: string, at: Date): string => new Date(wallClock(at.getTime(), timeZone)).toISOString().slice(0, 10);

/** Число и час, которые пояс показывает в этот момент: «13:30–14:30». Конец считается по часам пояса, поэтому всегда на час позже. */
export function wallTime(at: Date, timeZone: string): { date: string; time: string } {
  const wall = new Date(wallClock(at.getTime(), timeZone));
  const [hour, minutes] = [wall.getUTCHours(), String(wall.getUTCMinutes()).padStart(2, "0")];
  // «24:00» — конец суток; час, перешедший за полночь, кончается уже в «0:30».
  const end = hour === 23 && minutes !== "00" ? 0 : hour + 1;
  return { date: wall.toISOString().slice(0, 10), time: `${hour}:${minutes}–${end}:${minutes}` };
}

/**
 * Момент, когда часы пояса показывают начало этого часа. null — такого часа в этот день нет: часы перевели вперёд.
 * Из часа, который после перевода назад бывает дважды, берётся первый.
 */
export function startOfHour(date: string, hour: number, timeZone: string): Date | null {
  const wall = Date.parse(`${date}T00:00:00Z`) + hour * (DAY_MS / 24);
  // Смещения за сутки до и после: при переводе часов они разные.
  const found = [wall - DAY_MS, wall + DAY_MS]
    .map((near) => wall - (wallClock(near, timeZone) - near))
    .filter((instant) => wallClock(instant, timeZone) === wall);
  return found.length > 0 ? new Date(Math.min(...found)) : null;
}

function describe(id: string, at: Date, country: string | undefined): ZoneOption {
  // Одно место на пояс: город, а если пояс в стране один — страна.
  const place = nameOf(id, "shortGeneric", at);
  return {
    value: id,
    label: zoneLabel(id, at),
    hint: [...new Set([isOffset(place) ? undefined : place, country, id.replaceAll("_", " ")])].filter(Boolean).join(" · "),
  };
}

function readDirectory(): ZoneOption[] {
  const now = new Date();
  const countries = countriesByZone();
  return Intl.supportedValuesOf("timeZone").map((id) => describe(id, now, countries.get(id)));
}
// Справочник собирается десятки миллисекунд, поэтому один раз за жизнь страницы.
let directory: ZoneOption[] | undefined;

/** Весь справочник поясов; смещения — на сегодня. Нынешний пояс есть в списке, даже если справочник его не называет. */
export function zoneOptions(current: string): ZoneOption[] {
  directory ??= readDirectory();
  return directory.some(({ value }) => value === current) ? directory : [describe(current, new Date(), undefined), ...directory];
}
