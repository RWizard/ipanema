"use client";

import { type KeyboardEvent, type MouseEvent, type RefObject, useEffect, useEffectEvent, useState } from "react";
import { type CellAt, DAYS, HOURS_IN_DAY, type Range } from "@/schedule";
import { cellId, cellOf, isSameCell } from "./cellId";
import { dragCells } from "./dragCells";

const ARROWS: Record<string, CellAt> = { ArrowUp: { day: 0, hour: -1 }, ArrowDown: { day: 0, hour: 1 }, ArrowLeft: { day: -1, hour: 0 }, ArrowRight: { day: 1, hour: 0 } };
const FIRST_CURSOR: CellAt = { day: 0, hour: 9 };

const clamp = (value: number, count: number) => Math.min(count - 1, Math.max(0, value));
const focusCell = (cell: CellAt, options?: FocusOptions) => document.getElementById(cellId(cell))?.focus(options);
const isOnly = (range: Range | null, cell: CellAt) => range !== null && isSameCell(range.from, cell) && isSameCell(range.to, cell);

/** Выделенный прямоугольник ячеек: мышью, пальцем или с клавиатуры. */
export function useSelection(editor: RefObject<HTMLElement | null>) {
  const [chosen, setChosen] = useState<Range | null>(null);
  const [preview, setPreview] = useState<Range | null>(null);
  /** Ячейка, на которую попадает Tab. */
  const [cursor, setCursor] = useState(FIRST_CURSOR);

  /** Повторное нажатие на единственную выделенную ячейку снимает выделение. */
  const toggle = (cell: CellAt) => { setChosen(isOnly(chosen, cell) ? null : { from: cell, to: cell }); setCursor(cell); };
  const clear = () => { setChosen(null); focusCell(cursor, { preventScroll: true }); };

  const done = useEffectEvent((range: Range, moved: boolean) => {
    setPreview(null);
    if (moved || !isSameCell(range.from, range.to)) { setChosen(range); setCursor(range.to); } else toggle(range.from);
    focusCell(range.to, { preventScroll: true });
  });

  useEffect(() => {
    if (!editor.current) return;
    return dragCells(editor.current, { preview: setPreview, done });
  }, [editor]);

  // Нажатие мимо сетки снимает выделение, но только если и началось мимо: выделяя, мышь часто отпускают снаружи.
  useEffect(() => {
    const listening = new AbortController();
    const options = { capture: true, signal: listening.signal };
    const inEditor = (event: Event) => event.target instanceof Node && editor.current?.contains(event.target) === true;
    let startedInside = false;
    document.addEventListener("pointerdown", (event) => { startedInside = inEditor(event); }, options);
    document.addEventListener("click", (event) => { if (!startedInside && !inEditor(event)) setChosen(null); }, options);
    return () => listening.abort();
  }, [editor]);

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Escape" && chosen) return clear();
    const from = cellOf(event.target);
    const step = ARROWS[event.key];
    if (!from || !step) return;
    event.preventDefault();
    const to = { day: clamp(from.day + step.day, DAYS.length), hour: clamp(from.hour + step.hour, HOURS_IN_DAY) };
    if (event.shiftKey) setChosen({ from: chosen && isSameCell(chosen.to, from) ? chosen.from : from, to });
    setCursor(to);
    focusCell(to);
  };
  // Мышь и палец обрабатывает dragCells; здесь — пробел, Enter и программы чтения с экрана: у их нажатий detail равен 0.
  const onClick = (event: MouseEvent) => {
    const cell = cellOf(event.target);
    if (cell && event.detail === 0) toggle(cell);
  };

  return { range: preview ?? chosen, dragging: preview !== null, cursor, clear, handlers: { onKeyDown, onClick } };
}

export type Selection = ReturnType<typeof useSelection>;
