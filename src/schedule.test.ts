import { expect, test } from "vitest";
import { applySeats, block, blockLabel, emptySchedule, isSameSchedule, kindOf, makeGroup, seatsIn, stepSeats, toggleDay } from "./schedule";

const MONDAY = 0;
const cell = (day: number, hour: number) => ({ day, hour });
const at = (day: number, hour: number) => ({ from: cell(day, hour), to: cell(day, hour) });

test("новое расписание: семь включённых дней по 24 недоступных часа", () => {
  const schedule = emptySchedule();
  expect(schedule.map(({ open, seats }) => [open, seats.length, new Set(seats).size, kindOf(seats[0]!)])).toEqual(Array(7).fill([true, 24, 1, "none"]));
});

test("понедельник 12:00–15:00 групповые, потом только 14:00 индивидуальная", () => {
  const group = makeGroup(emptySchedule(), { from: cell(MONDAY, 12), to: cell(MONDAY, 14) }, 8);
  const schedule = applySeats(group, at(MONDAY, 14), 1);
  expect(schedule[MONDAY]!.seats.slice(11, 16)).toEqual([0, 8, 8, 1, 0]);
  expect(schedule.slice(1)).toEqual(emptySchedule().slice(1));
  expect([12, 14, 15].map((hour) => kindOf(schedule[MONDAY]!.seats[hour]!))).toEqual(["group", "solo", "none"]);
});

test("выделение по нескольким дням работает в любую сторону", () => {
  const back = { from: cell(2, 11), to: cell(0, 10) };
  expect(block(back)).toEqual([cell(0, 10), cell(0, 11), cell(1, 10), cell(1, 11), cell(2, 10), cell(2, 11)]);
  const schedule = applySeats(emptySchedule(), back, 1);
  expect(schedule.map(({ seats }) => seats.slice(9, 13))).toEqual([[0, 1, 1, 0], [0, 1, 1, 0], [0, 1, 1, 0], ...Array(4).fill([0, 0, 0, 0])]);
});

test("смена вида на групповой не трогает число мест у тех, что уже групповые", () => {
  const mixed = applySeats(applySeats(emptySchedule(), at(1, 10), 6), at(1, 11), 1);
  const range = { from: cell(1, 10), to: cell(1, 12) };
  expect(seatsIn(makeGroup(mixed, range, 9), range)).toEqual([6, 9, 9]);
});

test("прибавить и убавить места можно сразу у разных ячеек, но не меньше двух", () => {
  const range = { from: cell(1, 10), to: cell(1, 11) };
  const different = applySeats(applySeats(emptySchedule(), at(1, 10), 2), at(1, 11), 6);
  expect([stepSeats(different, range, 1), stepSeats(different, range, -1)].map((schedule) => seatsIn(schedule, range))).toEqual([[3, 7], [2, 5]]);
});

test("выключенный день хранит виды ячеек, и включение их возвращает", () => {
  const before = applySeats(emptySchedule(), at(3, 18), 4);
  const off = toggleDay(before, 3);
  expect([off[3]!.open, off[3]!.seats[18], off[2]!.open]).toEqual([false, 4, true]);
  expect(isSameSchedule(off, before)).toBe(false);
  expect(isSameSchedule(toggleDay(off, 3), before)).toBe(true);
  expect(isSameSchedule(applySeats(before, at(3, 18), 5), before)).toBe(false);
});

test("подпись выделения: дни, часы до конца последнего и число ячеек", () => {
  expect(blockLabel({ from: cell(0, 12), to: cell(0, 14) })).toEqual({ when: "Пн, 12:00–15:00", count: "3 ячейки" });
  expect(blockLabel({ from: cell(4, 23), to: cell(0, 23) })).toEqual({ when: "Пн–Пт, 23:00–24:00", count: "5 ячеек" });
  expect(blockLabel(at(6, 0))).toEqual({ when: "Вс, 0:00–1:00", count: "1 ячейка" });
});
