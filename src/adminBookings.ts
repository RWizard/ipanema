import { and, asc, eq } from "drizzle-orm";
import { z } from "zod";
import type { AdminCalendar } from "./auth/admin";
import { overlaps, within } from "./booking";
import { addDays, weekStart } from "./dates";
import { db } from "./db";
import { bookings, people } from "./db/schema";
import { DAYS, HOURS_IN_DAY, hourRange, seatsAt } from "./schedule";
import { dateIn, startOfHour, wallTime } from "./timeZone";

/** Неделя записей глазами администратора: занятость по часам и сами записи, отменённые тоже. */
export async function readBookings({ id, timeZone: saved, schedule }: AdminCalendar, requested: string | null, now: Date) {
  // Пояс появляется вместе с расписанием; до первого сохранения записей нет, и считать нечего.
  const timeZone = saved ?? "UTC";
  const today = dateIn(timeZone, now);
  // Год 9999 — край того, что даты умеют считать: дальше него не листается.
  const asked = z.iso.date().safeParse(requested).data;
  const week = weekStart(asked && asked < "9999" ? asked : today);
  const times = DAYS.map((_, day) => Array.from({ length: HOURS_IN_DAY }, (_, hour) => startOfHour(addDays(week, day), hour, timeZone)));
  const real = times.flat().filter((time) => time !== null);
  const rows = await db
    .select({ id: bookings.id, startsAt: bookings.startsAt, seats: bookings.seats, cancelledAt: bookings.cancelledAt, firstName: people.firstName, lastName: people.lastName, phone: people.phone })
    .from(bookings)
    .innerJoin(people, eq(people.id, bookings.clientId))
    .where(and(eq(bookings.calendarId, id), within(real[0]!, real.at(-1))))
    .orderBy(asc(bookings.startsAt), asc(bookings.createdAt), asc(bookings.id));

  const cells = times.map((day, index) =>
    day.map((time, hour) => ({
      seats: schedule ? seatsAt(schedule, { day: index, hour }) : 0,
      past: !time || time <= now,
      ids: time ? rows.filter(({ startsAt }) => overlaps(startsAt, time)).map((row) => row.id) : [],
    })),
  );
  const shown = new Set(cells.flat().flatMap((cell) => cell.ids));
  const found = rows
    .map(({ startsAt, cancelledAt, ...row }) => ({ ...row, ...wallTime(startsAt, timeZone), hour: Number(wallTime(startsAt, timeZone).time.split(":")[0]), cancelled: cancelledAt !== null, past: startsAt <= now }))
    // За краями недели захвачены записи соседних: они нужны, только если пересекают её часы.
    .filter((row) => weekStart(row.date) === week || shown.has(row.id));
  const [first] = await db.select({ id: bookings.id }).from(bookings).where(eq(bookings.calendarId, id)).limit(1);
  return { week, today, timeZone, hours: schedule ? hourRange(schedule) : null, any: first !== undefined, cells, bookings: found };
}

export type AdminWeek = Awaited<ReturnType<typeof readBookings>>;
export type AdminBooking = AdminWeek["bookings"][number];
