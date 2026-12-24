import type { AdminBooking } from "@/adminBookings";
import { bookingsLabel, kindOf } from "@/schedule";

export const fullName = ({ firstName, lastName }: AdminBooking) => `${firstName} ${lastName}`;

/**
 * Занятость времени. Число мест берётся из нынешней ячейки; если её сменили и записи в неё
 * уже не помещаются, показано только их число, а вид — тот, что был при записи.
 */
export function occupancy(seatsNow: number, list: AdminBooking[]) {
  const taken = list.filter(({ cancelled }) => !cancelled).length;
  const fits = seatsNow > 0 && taken <= seatsNow;
  return { taken, seats: fits ? seatsNow : ((list.find(({ cancelled }) => !cancelled) ?? list[0])?.seats ?? 1), text: fits ? `Занято ${taken} из ${seatsNow}` : bookingsLabel(taken) };
}

/** Как выглядит ячейка шахматки. Отменённые записи в ней не считаются. */
export function cellView(seatsNow: number, list: AdminBooking[]) {
  const active = list.filter(({ cancelled }) => !cancelled);
  const [first] = active;
  const taken = active.length;
  if (!first && seatsNow === 0) return { look: "off" } as const;
  if (seatsNow === 0 || taken > seatsNow || (kindOf(seatsNow) === "solo" && first)) {
    if (taken > 1) return { look: "solo", icon: "people", text: bookingsLabel(taken), short: taken, label: bookingsLabel(taken) } as const;
    return { look: "solo", icon: "check", text: `${first!.firstName} ${first!.lastName[0]}.`, short: `${first!.firstName[0]}${first!.lastName[0]}`, label: fullName(first!) } as const;
  }
  if (kindOf(seatsNow) === "solo") return { look: "free", icon: "person", text: "Свободно", label: "свободно, индивидуальная" } as const;
  const look = taken === 0 ? "free" : taken < seatsNow ? "group" : "full";
  return { look, icon: "people", text: `${taken} из ${seatsNow}`, short: `${taken}/${seatsNow}`, level: taken / seatsNow, label: `групповая, занято ${taken} из ${seatsNow}` } as const;
}

const groupBy = <T,>(items: T[], key: (item: T) => string): [string, T[]][] =>
  [...new Set(items.map(key))].map((value) => [value, items.filter((item) => key(item) === value)]);

/** Записи по дням и часам; порядок тот, в каком их отдал сервер, — от ранней к поздней. */
export const byDay = (list: AdminBooking[]) =>
  groupBy(list, ({ date }) => date).map(([date, day]) => [date, groupBy(day, ({ time }) => time)] as const);
