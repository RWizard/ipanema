export const DAYS = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"] as const;
export const DAYS_LONG = ["Понедельник", "Вторник", "Среда", "Четверг", "Пятница", "Суббота", "Воскресенье"] as const;
export const HOURS_IN_DAY = 24;
/** Меньше двух мест — ячейка уже не групповая. */
export const MIN_GROUP_SEATS = 2;

/** День недели: seats[час] — число мест в ячейке. 0 — недоступная, 1 — индивидуальная, больше — групповая. */
export type Day = { open: boolean; seats: number[] };
/** Семь дней, первый — понедельник. */
export type Schedule = Day[];
export type Kind = "none" | "solo" | "group";

/** Ячейка недели; день 0 — понедельник. */
export type CellAt = { day: number; hour: number };
/** Прямоугольник ячеек: откуда начали выделять и докуда довели, в любую сторону. */
export type Range = { from: CellAt; to: CellAt };

export const emptySchedule = (): Schedule => DAYS.map(() => ({ open: true, seats: Array<number>(HOURS_IN_DAY).fill(0) }));

/** Сколько мест в ячейке для записи: в выключенном дне — нисколько. */
export const seatsAt = (schedule: Schedule, { day, hour }: CellAt): number => (schedule[day]?.open ? (schedule[day].seats[hour] ?? 0) : 0);

/** От самого раннего часа до самого позднего, открытых для записи; null — открытых нет. */
export function hourRange(schedule: Schedule): [from: number, to: number] | null {
  const hours = Array.from({ length: HOURS_IN_DAY }, (_, hour) => hour).filter((hour) => schedule.some((_, day) => seatsAt(schedule, { day, hour }) > 0));
  return hours.length > 0 ? [hours[0]!, hours.at(-1)!] : null;
}

export const kindOf = (seats: number): Kind => (seats === 0 ? "none" : seats < MIN_GROUP_SEATS ? "solo" : "group");

const bounds = ({ from, to }: Range) => ({
  days: [Math.min(from.day, to.day), Math.max(from.day, to.day)] as const,
  hours: [Math.min(from.hour, to.hour), Math.max(from.hour, to.hour)] as const,
});

export function isInside(range: Range, { day, hour }: CellAt): boolean {
  const { days, hours } = bounds(range);
  return day >= days[0] && day <= days[1] && hour >= hours[0] && hour <= hours[1];
}

export const block = (range: Range): CellAt[] =>
  DAYS.flatMap((_, day) => Array.from({ length: HOURS_IN_DAY }, (_, hour) => ({ day, hour }))).filter((cell) => isInside(range, cell));

export const seatsIn = (schedule: Schedule, range: Range): number[] => block(range).map(({ day, hour }) => schedule[day]?.seats[hour] ?? 0);

const changeSeats = (schedule: Schedule, range: Range, change: (seats: number) => number): Schedule =>
  schedule.map((day, index) => ({ ...day, seats: day.seats.map((seats, hour) => (isInside(range, { day: index, hour }) ? change(seats) : seats)) }));

export const applySeats = (schedule: Schedule, range: Range, seats: number): Schedule => changeSeats(schedule, range, () => seats);

/** Прибавляет или убавляет места у каждой ячейки, не опускаясь ниже наименьшего для групповой. */
export const stepSeats = (schedule: Schedule, range: Range, step: number): Schedule =>
  changeSeats(schedule, range, (current) => Math.max(MIN_GROUP_SEATS, current + step));

/** Делает ячейки групповыми; те, что уже групповые, сохраняют своё число мест. */
export const makeGroup = (schedule: Schedule, range: Range, seats: number): Schedule =>
  changeSeats(schedule, range, (current) => (kindOf(current) === "group" ? current : seats));

export const toggleDay = (schedule: Schedule, day: number): Schedule =>
  schedule.map((current, index) => (index === day ? { ...current, open: !current.open } : current));

export const isSameSchedule = (a: Schedule, b: Schedule): boolean =>
  a.every((day, index) => day.open === b[index]?.open && day.seats.every((seats, hour) => seats === b[index]?.seats[hour]));

/** «12:00–15:00»; конец суток — 24:00. */
export const hoursLabel = (first: number, last = first) => `${first}:00–${last + 1}:00`;

const CELLS = { one: "ячейка", few: "ячейки", many: "ячеек" } as Record<Intl.LDMLPluralRule, string>;
const SEATS = { one: "место", few: "места", many: "мест" } as Record<Intl.LDMLPluralRule, string>;
const plural = new Intl.PluralRules("ru");
const count = (number: number, words: Record<Intl.LDMLPluralRule, string>) => `${number} ${words[plural.select(number)]}`;
export const seatsLabel = (seats: number) => count(seats, SEATS);
const BOOKINGS = { one: "запись", few: "записи", many: "записей" } as Record<Intl.LDMLPluralRule, string>;
export const bookingsLabel = (number: number) => count(number, BOOKINGS);

export function blockLabel(range: Range) {
  const { days: [first, last], hours } = bounds(range);
  const days = first === last ? DAYS[first] : `${DAYS[first]}–${DAYS[last]}`;
  return { when: `${days}, ${hoursLabel(...hours)}`, count: count(block(range).length, CELLS) };
}
