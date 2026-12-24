import type { CellAt } from "@/schedule";

const PREFIX = "cell";

export const cellId = ({ day, hour }: CellAt) => `${PREFIX}-${day}-${hour}`;

/** Ячейка, к которой относится элемент на экране; null — это не ячейка. */
export function cellOf(target: EventTarget | null): CellAt | null {
  const id = target instanceof Element ? target.closest(`button[id^="${PREFIX}-"]`)?.id : undefined;
  if (!id) return null;
  const [, day, hour] = id.split("-").map(Number);
  return { day: day!, hour: hour! };
}

export const isSameCell = (a: CellAt, b: CellAt) => a.day === b.day && a.hour === b.hour;
