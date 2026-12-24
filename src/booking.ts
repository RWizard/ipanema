import { and, eq, gt, isNull, lt } from "drizzle-orm";
import { z } from "zod";
import { personOf } from "./auth/token";
import { addDays, DAY_MS, weekday, weekStart } from "./dates";
import { db } from "./db";
import { bookings, calendars, people } from "./db/schema";
import { DAYS, HOURS_IN_DAY, hourRange, type Schedule, seatsAt } from "./schedule";
import { dateIn, startOfHour } from "./timeZone";

/** Ссылка состоит только из этих знаков; остальное до базы не доходит. */
const SLUG = /^[a-z0-9]{1,64}$/;

/** Календарь по ссылке клиента. */
export async function findBySlug(slug: string) {
  if (!SLUG.test(slug)) return undefined;
  const [found] = await db
    .select({
      id: calendars.id,
      adminId: calendars.adminId,
      businessName: calendars.businessName,
      timeZone: calendars.timeZone,
      schedule: calendars.schedule,
      firstName: people.firstName,
      lastName: people.lastName,
    })
    .from(calendars)
    .innerJoin(people, eq(people.id, calendars.adminId))
    .where(eq(calendars.slug, slug));
  if (!found) return undefined;
  const { firstName, lastName, ...calendar } = found;
  const adminName = `${firstName} ${lastName}`;
  // Ссылка заводится вместе с поясом и расписанием, поэтому у найденного по ней они есть.
  return { ...calendar, timeZone: calendar.timeZone!, schedule: calendar.schedule!, title: calendar.businessName ?? adminName, adminName: calendar.businessName ? adminName : null };
}

export type PublicCalendar = NonNullable<Awaited<ReturnType<typeof findBySlug>>>;

type Context = { params: Promise<{ slug: string }> };

/** Маршрут календаря по ссылке. Токен не обязателен, но негодный — 401, как и везде. */
export function linkRoute(handler: (calendar: PublicCalendar, personId: string | null, request: Request) => Promise<Response>) {
  return async (request: Request, { params }: Context): Promise<Response> => {
    const calendar = await findBySlug((await params).slug);
    if (!calendar) return Response.json({ error: "Календарь не найден" }, { status: 404 });
    const personId = await personOf(request);
    if (!personId && request.headers.has("authorization")) return Response.json({ error: "Нужно войти" }, { status: 401 });
    return handler(calendar, personId, request);
  };
}

const HOUR_MS = DAY_MS / 24;

/** Начало часа по поясу календаря; null — такого часа нет или он уже начался. */
function ahead(date: string, hour: number, timeZone: string, now: Date): Date | null {
  const startsAt = startOfHour(date, hour, timeZone);
  return startsAt && startsAt > now ? startsAt : null;
}

/** Время записи, если оно есть в расписании, день включён и час ещё не начался. */
function openTime(schedule: Schedule, timeZone: string, date: string, hour: number, now: Date) {
  const seats = seatsAt(schedule, { day: weekday(date), hour });
  const startsAt = seats > 0 ? ahead(date, hour, timeZone, now) : null;
  return startsAt ? { seats, startsAt } : null;
}

const active = (calendarId: string) => and(eq(bookings.calendarId, calendarId), isNull(bookings.cancelledAt));

/**
 * Занимает ли запись этот час. Сравниваются не начала, а сами часы: после смены пояса на полчаса
 * прежняя запись пересекает две соседние ячейки и занимает место в обеих.
 */
const overlaps = (booked: Date, hour: Date) => Math.abs(booked.getTime() - hour.getTime()) < HOUR_MS;
/** То же условие для запроса: записи, пересекающие часы с первого по последний. */
const within = (first: Date, last = first) => and(gt(bookings.startsAt, new Date(first.getTime() - HOUR_MS)), lt(bookings.startsAt, new Date(last.getTime() + HOUR_MS)));

/** null — выбрать нельзя: ячейка недоступна или уже прошла. */
export type CellState = { seats: number; left: number; mine: boolean } | null;

/**
 * Неделя календаря глазами клиента: только числа мест, без чужих имён и телефонов.
 * Раньше нынешней недели календарь не листается. Свою запись клиент видит, даже если время убрали из расписания.
 */
export async function readWeek(calendar: PublicCalendar, requested: string | null, personId: string | null, now: Date) {
  const { id, adminId, timeZone, schedule, title, adminName } = calendar;
  const today = dateIn(timeZone, now);
  const asked = z.iso.date().safeParse(requested).data;
  const week = weekStart(asked && asked > today ? asked : today);
  const times = DAYS.map((_, day) => Array.from({ length: HOURS_IN_DAY }, (_, hour) => ahead(addDays(week, day), hour, timeZone, now)));
  // Дни и часы идут по порядку, поэтому первый и последний — края недели.
  const coming = times.flat().filter((time) => time !== null);
  const taken = coming.length > 0 ? await db.select({ startsAt: bookings.startsAt, clientId: bookings.clientId }).from(bookings).where(and(active(id), within(coming[0]!, coming.at(-1)))) : [];
  const [me] = personId ? await db.select({ firstName: people.firstName, lastName: people.lastName, phone: people.phone }).from(people).where(eq(people.id, personId)) : [];

  const cells = times.map((day, index) =>
    day.map((time, hour): CellState => {
      if (!time) return null;
      const seats = seatsAt(schedule, { day: index, hour });
      const here = taken.filter(({ startsAt }) => overlaps(startsAt, time));
      const mine = here.some(({ clientId }) => clientId === personId);
      return seats > 0 || mine ? { seats, left: Math.max(0, seats - here.length), mine } : null;
    }),
  );
  // Часы из настроек и те, где у клиента уже есть запись.
  const shown = [...(hourRange(schedule) ?? []), ...cells.flatMap((day) => day.flatMap((cell, hour) => (cell?.mine ? [hour] : [])))];
  const hours: [from: number, to: number] | null = shown.length > 0 ? [Math.min(...shown), Math.max(...shown)] : null;
  return { title, adminName, timeZone, week, today, hours, cells, me: me ?? null, own: personId === adminId };
}

export type Week = Awaited<ReturnType<typeof readWeek>>;

/** Почему записать не вышло: время закрыто, мест не осталось или у клиента уже есть запись на него. */
export type Refusal = "closed" | "taken" | "twice";

/**
 * Занимает место. Записи в один календарь идут по очереди — строка календаря заперта до конца транзакции,
 * поэтому число мест не превысить и одновременными запросами.
 */
export function book(calendarId: string, clientId: string, date: string, hour: number, now: Date): Promise<Refusal | null> {
  return db.transaction(async (tx) => {
    const [calendar] = await tx.select({ timeZone: calendars.timeZone, schedule: calendars.schedule }).from(calendars).where(eq(calendars.id, calendarId)).for("no key update");
    const time = openTime(calendar!.schedule!, calendar!.timeZone!, date, hour, now);
    if (!time) return "closed";
    const here = await tx.select({ clientId: bookings.clientId }).from(bookings).where(and(active(calendarId), within(time.startsAt)));
    if (here.some((booking) => booking.clientId === clientId)) return "twice";
    if (here.length >= time.seats) return "taken";
    await tx.insert(bookings).values({ calendarId, clientId, startsAt: time.startsAt, seats: time.seats });
    return null;
  });
}
