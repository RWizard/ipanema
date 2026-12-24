import { sql } from "drizzle-orm";
import { boolean, integer, jsonb, pgTable, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import type { Schedule } from "@/schedule";
import type { Webhook } from "@/webhook";

/** Человек с номером телефона. Один и тот же может быть и администратором, и клиентом. */
export const people = pgTable("people", {
  id: uuid("id").primaryKey().default(sql`uuidv7()`),
  phone: text("phone").notNull().unique(),
  firstName: text("first_name").notNull(),
  lastName: text("last_name").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Календарь администратора. Администратор — это человек, у которого есть календарь; отдельной роли нет. */
export const calendars = pgTable("calendars", {
  id: uuid("id").primaryKey().default(sql`uuidv7()`),
  adminId: uuid("admin_id").notNull().unique().references(() => people.id),
  businessName: text("business_name"),
  /** Последняя часть ссылки для клиентов. Вместе с расписанием и поясом появляется при первом сохранении настроек. */
  slug: text("slug").unique(),
  timeZone: text("time_zone"),
  schedule: jsonb("schedule").$type<Schedule>(),
  /** Куда сообщать о записях и отменах; null — никуда. */
  webhook: jsonb("webhook").$type<Webhook>(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Место, занятое клиентом на одно время. Действующая — пока не отменена. */
export const bookings = pgTable(
  "bookings",
  {
    id: uuid("id").primaryKey().default(sql`uuidv7()`),
    calendarId: uuid("calendar_id").notNull().references(() => calendars.id),
    clientId: uuid("client_id").notNull().references(() => people.id),
    /** Момент начала: смена пояса календаря не сдвигает то, на что клиент записался. */
    startsAt: timestamp("starts_at", { withTimezone: true }).notNull(),
    /** Мест в ячейке на момент записи: расписание потом меняется, а вид записи — нет. */
    seats: integer("seats").notNull(),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  // У клиента не больше одной действующей записи на одно время в одном календаре.
  (table) => [uniqueIndex("bookings_active").on(table.calendarId, table.startsAt, table.clientId).where(sql`${table.cancelledAt} is null`)],
);

/**
 * Очередь и итоги отправок вебхука. Строки о записи и отмене ставит сама база (триггер в миграции),
 * в одной транзакции с записью, каким бы путём её ни изменили.
 */
export const webhookDeliveries = pgTable("webhook_deliveries", {
  id: uuid("id").primaryKey().default(sql`uuidv7()`),
  calendarId: uuid("calendar_id").notNull().references(() => calendars.id),
  /** Пусто у проверки. */
  bookingId: uuid("booking_id").references(() => bookings.id),
  event: text("event").notNull(),
  attempts: integer("attempts").notNull().default(0),
  /** Когда слать; null — больше не слать. */
  nextAttemptAt: timestamp("next_attempt_at", { withTimezone: true }).defaultNow(),
  attemptedAt: timestamp("attempted_at", { withTimezone: true }),
  delivered: boolean("delivered"),
  /** Ответ внешней системы словами: без адреса и токена. */
  result: text("result"),
});

/** Что пришло на пробный приёмник /callback. */
export const callbackRequests = pgTable("callback_requests", {
  id: uuid("id").primaryKey().default(sql`uuidv7()`),
  receivedAt: timestamp("received_at", { withTimezone: true }).notNull().defaultNow(),
  contentType: text("content_type"),
  authorized: boolean("authorized").notNull(),
  body: text("body").notNull(),
});
