import { expect, test } from "vitest";
import type { AdminBooking } from "@/adminBookings";
import { byDay, cellView, occupancy } from "./view";

const booking = (id: string, rest: Partial<AdminBooking> = {}): AdminBooking =>
  ({ id, date: "2027-01-13", time: "11:00–12:00", hour: 11, seats: 1, cancelled: false, past: false, firstName: "Вера", lastName: "Титова", phone: "+79000000001", ...rest });
const cell = (seats: number, list: AdminBooking[] = []) => cellView(seats, list);

test("занятость считается по нынешней ячейке, а если записи в неё не помещаются — показано их число", () => {
  expect(occupancy(8, [booking("a"), booking("b"), booking("c", { cancelled: true })])).toEqual({ taken: 2, seats: 8, text: "Занято 2 из 8" });
  expect(occupancy(0, [booking("a", { seats: 3 })])).toEqual({ taken: 1, seats: 3, text: "1 запись" });
  expect(occupancy(1, [booking("a"), booking("b")])).toMatchObject({ text: "2 записи" });
});

test("вид ячейки: недоступная, свободная, занятая, групповая", () => {
  expect(cell(0)).toEqual({ look: "off" });
  // Отменённая запись не занимает места и не оживляет недоступную ячейку.
  expect(cell(0, [booking("a", { cancelled: true })])).toEqual({ look: "off" });
  expect(cell(1)).toMatchObject({ look: "free", icon: "person", text: "Свободно" });
  expect(cell(1, [booking("a")])).toMatchObject({ look: "solo", icon: "check", text: "Вера Т.", short: "ВТ", label: "Вера Титова" });
  expect(cell(0, [booking("a")])).toMatchObject({ look: "solo", text: "Вера Т." });
  expect(cell(1, [booking("a"), booking("b")])).toMatchObject({ look: "solo", icon: "people", text: "2 записи", short: 2 });
  expect(cell(8)).toMatchObject({ look: "free", icon: "people", text: "0 из 8", short: "0/8" });
  expect(cell(8, [booking("a"), booking("b"), booking("c")])).toMatchObject({ look: "group", text: "3 из 8", short: "3/8", level: 0.375, label: "групповая, занято 3 из 8" });
  expect(cell(2, [booking("a"), booking("b")])).toMatchObject({ look: "full", text: "2 из 2" });
});

test("список поделён на дни и часы", () => {
  const list = [booking("a"), booking("b"), booking("c", { time: "13:30–14:30", hour: 13 }), booking("d", { date: "2027-01-14" })];
  expect(byDay(list).map(([date, times]) => [date, times.map(([time, here]) => [time, here.map((b) => b.id)])])).toEqual([
    ["2027-01-13", [["11:00–12:00", ["a", "b"]], ["13:30–14:30", ["c"]]]],
    ["2027-01-14", [["11:00–12:00", ["d"]]]],
  ]);
});
