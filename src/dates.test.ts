import { expect, test } from "vitest";
import { addDays, dayMonth, weekday, weekLabel, weekStart } from "./dates";

test("неделя начинается с понедельника, даты считаются без перевода часов", () => {
  expect([weekday("2027-01-11"), weekday("2027-01-17")]).toEqual([0, 6]);
  expect([weekStart("2027-01-17"), weekStart("2027-01-18")]).toEqual(["2027-01-11", "2027-01-18"]);
  expect([addDays("2027-03-27", 2), addDays("2027-01-01", -1)]).toEqual(["2027-03-29", "2026-12-31"]);
});

test("подписи недели: внутри месяца, на стыке месяцев и лет", () => {
  const plain = (text: string) => text.replace(/\s+/g, " ");
  expect(dayMonth("2027-01-12")).toBe("12 января");
  expect(["2027-01-11", "2027-03-29", "2026-12-28"].map((monday) => plain(weekLabel(monday)))).toEqual(["11–17 января 2027", "29 марта – 4 апреля 2027", "28 декабря 2026 – 3 января 2027"]);
});

test("пояс браузера клиента не сдвигает ни числа, ни подписи недели", () => {
  const own = process.env.TZ;
  const shown = () => [weekday("2027-01-11"), dayMonth("2027-01-11"), weekLabel("2027-01-11").replace(/\s+/g, " ")];
  try {
    for (const zone of ["Pacific/Kiritimati", "America/Los_Angeles"]) {
      process.env.TZ = zone;
      expect(shown()).toEqual([0, "11 января", "11–17 января 2027"]);
    }
  } finally {
    process.env.TZ = own;
  }
});
