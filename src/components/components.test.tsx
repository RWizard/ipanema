import { renderToStaticMarkup as html } from "react-dom/server";
import { expect, test } from "vitest";
import { Cell } from "./Cell";
import { Field } from "./Field";
import { WeekGrid } from "./WeekGrid";

test("шахматка: дни сверху, часы слева, обе границы входят", () => {
  const seen: string[] = [];
  const markup = html(<WeekGrid label="Расписание" hours={[9, 11]} cell={(day, hour) => { seen.push(`${day}-${hour}`); return null; }} />);
  expect(markup).toMatch(/Пн.*Вт.*Ср.*Чт.*Пт.*Сб.*Вс.*9:00.*10:00.*11:00/);
  expect(markup).not.toContain("12:00");
  expect(seen).toHaveLength(21);
  expect(seen.slice(0, 2)).toEqual(["0-9", "1-9"]);
  expect(seen.at(-1)).toBe("6-11");
});

test("ячейка, которую можно выбрать, — кнопка с полным именем", () => {
  const markup = html(<Cell look="group" icon="people" text="5 мест" short="5" label="Вторник, 9:00–10:00: 5 мест" button={{ id: "c" }} />);
  expect(markup).toMatch(/^<button[^>]*type="button"/);
  expect(markup).toContain('aria-label="Вторник, 9:00–10:00: 5 мест"');
});

test("ячейка, которую выбрать нельзя, — не кнопка, но состояние читается вслух", () => {
  const markup = html(<Cell look="off" label="Недоступно" />);
  expect(markup).not.toContain("<button");
  expect(markup).toContain(">Недоступно<");
});

test("ошибка поля связана с ним для чтения вслух", () => {
  const markup = html(<Field label="Номер телефона" error="Проверьте номер" />);
  const id = markup.match(/aria-describedby="([^"]+)"/)?.[1];
  expect(id).toBeTruthy();
  expect(markup).toContain('aria-invalid="true"');
  expect(markup).toMatch(new RegExp(`id="${id}"[^>]*>.*Проверьте номер`));
});

test("полоска заполнения есть только у частично занятой ячейки", () => {
  const bar = (level: number) => html(<Cell look="group" label="Групповая" level={level} />).includes("width:");
  expect([bar(0), bar(0.4), bar(1)]).toEqual([false, true, false]);
});
