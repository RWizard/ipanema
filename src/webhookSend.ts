import { and, desc, eq, inArray, isNotNull, lt, lte, notExists, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "./db";
import { bookings, calendars, people, webhookDeliveries as deliveries } from "./db/schema";
import { DAY_MS } from "./dates";
import { kindOf } from "./schedule";
import { isoIn } from "./timeZone";
import { type Event, exampleValues, toRequest, type Values, type Webhook } from "./webhook";

const TIMEOUT_MS = 10_000;
/** Паузы перед повторами, секунды. Попыток на одну больше. */
const PAUSES = [10, 60, 300];
/** На столько отправка занята. Не успели отметить итог (перезапуск) — после этого она уйдёт снова. */
const LEASE_SECONDS = 60;
const BATCH = 20;
const IDLE_MS = 1000;

const after = (seconds: number) => sql`now() + make_interval(secs => ${seconds})`;

type Delivery = typeof deliveries.$inferSelect;
type Calendar = { slug: string | null; businessName: string | null };

const calendarValues = ({ slug, businessName }: Calendar) => ({ "calendar.url": new URL(slug ?? "", process.env.APP_URL).href, "calendar.businessName": businessName ?? "" });

/** Запрос и его итог. Ни адрес, ни токен в журнал и в итог не попадают. */
async function send(webhook: Webhook, values: Values, timeoutMs: number) {
  try {
    const { url, ...init } = toRequest(webhook, values);
    // Перенаправление не выполняется: токен не должен уйти туда, куда администратор его не посылал.
    const response = await fetch(url, { ...init, redirect: "manual", signal: AbortSignal.timeout(timeoutMs) });
    await response.body?.cancel();
    return { delivered: response.ok, result: `ответ ${response.status}` };
  } catch (error) {
    const late = error instanceof Error && error.name === "TimeoutError";
    return { delivered: false, result: late ? "нет ответа за отведённое время" : "не удалось соединиться" };
  }
}

const outcome = ({ event, delivered, result, nextAttemptAt, attemptedAt }: Delivery) => ({ event: event as Event, delivered: delivered!, result: result!, retry: nextAttemptAt !== null, at: attemptedAt!.toISOString() });
export type Outcome = ReturnType<typeof outcome>;

async function finish(id: string, result: { delivered: boolean; result: string }, pause?: number) {
  const [saved] = await db
    .update(deliveries)
    .set({ ...result, attemptedAt: sql`now()`, nextAttemptAt: pause === undefined ? null : after(pause) })
    .where(eq(deliveries.id, id))
    .returning();
  return outcome(saved!);
}

async function deliver({ id, bookingId, event, attempts }: Delivery, timeoutMs: number) {
  const [row] = await db
    .select({
      webhook: calendars.webhook,
      timeZone: calendars.timeZone,
      slug: calendars.slug,
      businessName: calendars.businessName,
      startsAt: bookings.startsAt,
      seats: bookings.seats,
      firstName: people.firstName,
      lastName: people.lastName,
      phone: people.phone,
    })
    .from(bookings)
    .innerJoin(calendars, eq(calendars.id, bookings.calendarId))
    .innerJoin(people, eq(people.id, bookings.clientId))
    .where(eq(bookings.id, bookingId!));
  // Вебхук убрали, пока отправка ждала: слать некуда.
  if (!row?.webhook) return void (await finish(id, { delivered: false, result: "вебхук убран до отправки" }));
  const timeZone = row.timeZone!;
  const result = await send(
    row.webhook,
    {
      event,
      deliveryId: id,
      sentAt: isoIn(timeZone, new Date()),
      "booking.id": bookingId!,
      "booking.start": isoIn(timeZone, row.startsAt),
      "booking.end": isoIn(timeZone, new Date(row.startsAt.getTime() + DAY_MS / 24)),
      "booking.timeZone": timeZone,
      "booking.type": kindOf(row.seats) === "group" ? "group" : "individual",
      // По событию, а не по записи: повтор о создании говорит то же, что и первая попытка.
      "booking.status": event === "booking.cancelled" ? "cancelled" : "active",
      "client.firstName": row.firstName,
      "client.lastName": row.lastName,
      "client.phone": row.phone,
      ...calendarValues(row),
    },
    timeoutMs,
  );
  await finish(id, result, result.delivered ? undefined : PAUSES[attempts - 1]);
}

/** Отправляет всё, чему подошло время. Занятые строки другой проход не берёт. */
export async function sendDue(timeoutMs = TIMEOUT_MS) {
  // Об отмене не говорим, пока не ушло (или не брошено) сообщение о самой записи: иначе повтор придёт после отмены.
  const earlier = alias(deliveries, "earlier");
  const waiting = db.select({ id: earlier.id }).from(earlier).where(and(eq(earlier.bookingId, deliveries.bookingId), lt(earlier.id, deliveries.id), isNotNull(earlier.nextAttemptAt)));
  const due = db.select({ id: deliveries.id }).from(deliveries).where(and(lte(deliveries.nextAttemptAt, sql`now()`), notExists(waiting))).orderBy(deliveries.nextAttemptAt).limit(BATCH).for("update", { skipLocked: true });
  const claimed = await db.update(deliveries).set({ nextAttemptAt: after(LEASE_SECONDS), attempts: sql`${deliveries.attempts} + 1` }).where(inArray(deliveries.id, due)).returning();
  await Promise.all(claimed.map((delivery) => deliver(delivery, timeoutMs).catch((error: Error) => console.error(`Отправка вебхука ${delivery.id} не обработана:`, error.cause ?? error.name))));
}

/** Отправляет по очереди всё время работы приложения; очередь лежит в базе и переживает перезапуск. */
export function startSender() {
  // ponytail: один проход за раз, поэтому молчащий приёмник задерживает чужие отправки на время ожидания.
  const tick = async () => {
    await sendDue().catch((error: Error) => console.error("Очередь вебхуков не прочитана:", error.cause ?? error.name));
    setTimeout(tick, IDLE_MS).unref();
  };
  void tick();
}

/** Проверка по значениям из формы: уходит сразу, без повторов, и тоже становится последней отправкой. */
export async function sendCheck(calendarId: string, calendar: Calendar & { timeZone: string | null }, webhook: Webhook) {
  const [{ id }] = (await db.insert(deliveries).values({ calendarId, event: "webhook.check", attempts: 1, nextAttemptAt: null }).returning({ id: deliveries.id })) as [{ id: string }];
  const values: Values = { ...exampleValues(), ...calendarValues(calendar), event: "webhook.check", deliveryId: id, sentAt: isoIn(calendar.timeZone ?? "UTC", new Date()) };
  return finish(id, await send(webhook, values, TIMEOUT_MS));
}

export async function lastOutcome(calendarId: string): Promise<Outcome | null> {
  const [found] = await db
    .select()
    .from(deliveries)
    .where(sql`${eq(deliveries.calendarId, calendarId)} and ${isNotNull(deliveries.attemptedAt)}`)
    .orderBy(desc(deliveries.attemptedAt), desc(deliveries.id))
    .limit(1);
  return found ? outcome(found) : null;
}
