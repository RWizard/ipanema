import { sql } from "drizzle-orm";
import { pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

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
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
