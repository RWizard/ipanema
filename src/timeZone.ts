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

function describe(id: string, at: Date, country: string | undefined): ZoneOption {
  const city = id.split("/").at(-1)!.replaceAll("_", " ");
  const name = nameOf(id, "long", at).replace(/, (стандартное|летнее) время$/, "");
  // Одно место на пояс: город, а если пояс в стране один — страна.
  const place = nameOf(id, "shortGeneric", at);
  return {
    value: id,
    label: `${isOffset(name) ? city : name}, ${nameOf(id, "shortOffset", at).replace("GMT", "UTC")}`,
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
