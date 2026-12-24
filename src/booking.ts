import { and, asc, eq, gt, isNull, lt, type SQL } from "drizzle-orm";
import { z } from "zod";
import { personOf } from "./auth/token";
import { addDays, DAY_MS, weekday, weekStart } from "./dates";
import { db } from "./db";
import { bookings, calendars, people } from "./db/schema";
import { findPerson } from "./people";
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
  // Ссылка заводится вместе с поясом и расписанием, поэтому у найденного по ней они есть.
  return { ...calendar, timeZone: calendar.timeZone!, schedule: calendar.schedule!, ...heading(calendar.businessName, firstName, lastName) };
}

/** Как календарь назван для клиента: бизнес и администратор, а без бизнеса — только администратор. */
function heading(businessName: string | null, firstName: string, lastName: string) {
  const name = `${firstName} ${lastName}`;
  return { title: businessName ?? name, adminName: businessName ? name : null };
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

export const active = (calendarId: string) => and(eq(bookings.calendarId, calendarId), isNull(bookings.cancelledAt));

/**
 * Занимает ли запись этот час. Сравниваются не начала, а сами часы: после смены пояса на полчаса
 * прежняя запись пересекает две соседние ячейки и занимает место в обеих.
 */
export const overlaps = (booked: Date, hour: Date) => Math.abs(booked.getTime() - hour.getTime()) < HOUR_MS;
/** То же условие для запроса: записи, пересекающие часы с первого по последний. */
export const within = (first: Date, last = first) => and(gt(bookings.startsAt, new Date(first.getTime() - HOUR_MS)), lt(bookings.startsAt, new Date(last.getTime() + HOUR_MS)));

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
  const me = personId ? await findPerson(personId) : undefined;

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

/** Все записи клиента во всех календарях, от ранней к поздней. Начавшаяся запись — уже прошедшая. */
export async function readMine(clientId: string, now: Date) {
  const rows = await db
    .select({
      id: bookings.id,
      startsAt: bookings.startsAt,
      seats: bookings.seats,
      cancelledAt: bookings.cancelledAt,
      slug: calendars.slug,
      timeZone: calendars.timeZone,
      businessName: calendars.businessName,
      firstName: people.firstName,
      lastName: people.lastName,
    })
    .from(bookings)
    .innerJoin(calendars, eq(calendars.id, bookings.calendarId))
    .innerJoin(people, eq(people.id, calendars.adminId))
    .where(eq(bookings.clientId, clientId))
    .orderBy(asc(bookings.startsAt), asc(bookings.id));
  return rows.map(({ id, slug, timeZone, startsAt, seats, cancelledAt, businessName, firstName, lastName }) => {
    const status: "cancelled" | "past" | "upcoming" = cancelledAt ? "cancelled" : startsAt <= now ? "past" : "upcoming";
    // Записаться можно только по ссылке, поэтому она и пояс у такого календаря есть.
    return { id, slug: slug!, ...heading(businessName, firstName, lastName), timeZone: timeZone!, startsAt: startsAt.toISOString(), seats, status };
  });
}

export type MyBooking = Awaited<ReturnType<typeof readMine>>[number];

/**
 * Отмена записи среди своих: у клиента — его, у администратора — из его календаря.
 * "missing" — такой записи среди них нет; "late" — она уже началась или отменена.
 * Замок календаря не нужен: отмена только освобождает место.
 */
async function cancelAmong(bookingId: string, theirs: SQL, now: Date): Promise<CancelRefusal | null> {
  if (!z.uuid().safeParse(bookingId).success) return "missing";
  const own = and(eq(bookings.id, bookingId), theirs);
  const cancelled = await db.update(bookings).set({ cancelledAt: now }).where(and(own, isNull(bookings.cancelledAt), gt(bookings.startsAt, now))).returning({ id: bookings.id });
  if (cancelled.length > 0) return null;
  const [found] = await db.select({ id: bookings.id }).from(bookings).where(own);
  return found ? "late" : "missing";
}

export type CancelRefusal = "missing" | "late";

export const cancelMine = (bookingId: string, clientId: string, now: Date) => cancelAmong(bookingId, eq(bookings.clientId, clientId), now);
export const cancelInCalendar = (bookingId: string, calendarId: string, now: Date) => cancelAmong(bookingId, eq(bookings.calendarId, calendarId), now);
