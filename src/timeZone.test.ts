import { expect, test } from "vitest";
import { isTimeZone, wallTime, zoneOptions } from "./timeZone";

const find = (query: string, current = "Europe/Moscow") =>
  zoneOptions(current).filter(({ label, hint }) => `${label} ${hint}`.toLowerCase().includes(query)).map(({ value }) => value);

test("пояс подписан по-русски со смещением", () => {
  expect(zoneOptions("Europe/Moscow").find(({ value }) => value === "Europe/Moscow")?.label).toBe("Москва, UTC+3");
  expect(zoneOptions("Asia/Yekaterinburg").find(({ value }) => value === "Asia/Yekaterinburg")?.label).toBe("Екатеринбург, UTC+5");
});

test("пояс находится по городу или стране по-русски, по английскому имени и по смещению", () => {
  expect(find("нью-йорк")).toContain("America/New_York");
  expect(find("германия")).toContain("Europe/Berlin");
  expect(find("россия")).toEqual(expect.arrayContaining(["Europe/Moscow", "Asia/Vladivostok", "Europe/Samara"]));
  expect(find("new york")).toContain("America/New_York");
  expect(find("utc+3")).toContain("Europe/Moscow");
});

test("нынешний пояс есть в списке, даже если справочник называет его иначе", () => {
  expect(zoneOptions("UTC").filter(({ value }) => value === "UTC")).toHaveLength(1);
  expect(zoneOptions("Europe/Moscow").filter(({ value }) => value === "Europe/Moscow")).toHaveLength(1);
});

test("в справочнике есть старые и новые имена, но нет выдуманных и голых смещений", () => {
  expect(["Europe/Moscow", "Europe/Kyiv", "Europe/Kiev", "UTC"].map(isTimeZone)).toEqual([true, true, true, true]);
  expect(["Moscow", "", "+03:00", "Europe/Moscow\0"].map(isTimeZone)).toEqual([false, false, false, false]);
});

test("число и час записи — по поясу календаря, и после смены пояса на полчаса тоже", () => {
  const at = new Date("2027-01-13T08:00:00Z");
  expect(wallTime(at, "Europe/Moscow")).toEqual({ date: "2027-01-13", time: "11:00–12:00" });
  expect(wallTime(at, "Asia/Kolkata")).toEqual({ date: "2027-01-13", time: "13:30–14:30" });
  // 23:00 по Москве: конец суток — 24:00, число не меняется.
  expect(wallTime(new Date("2027-01-13T20:00:00Z"), "Europe/Moscow")).toEqual({ date: "2027-01-13", time: "23:00–24:00" });
  // А начавшаяся в 23:30 кончается уже в новых сутках.
  expect(wallTime(new Date("2027-01-13T18:00:00Z"), "Asia/Kolkata")).toEqual({ date: "2027-01-13", time: "23:30–0:30" });
});
