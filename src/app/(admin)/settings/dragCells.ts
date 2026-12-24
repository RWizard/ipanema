import type { CellAt, Range } from "@/schedule";
import { cellOf, isSameCell } from "./cellId";

/** Столько палец держат на месте, чтобы начать выделять: обычное движение прокручивает страницу. */
const HOLD_MS = 280;
/** Дрожание руки, которое ещё не движение, в пикселях. */
const SLOP = 8;
/** У края экрана страница едет сама. */
const EDGE = 70;
const SCROLL_STEP = 8;

type Point = { x: number; y: number };
type Drag = { pointer: number; start: Point; now: Point; range: Range; moved: boolean; active: boolean };
type Handlers = { preview: (range: Range | null) => void; done: (range: Range, moved: boolean) => void };

/** Куда ехать странице, чтобы открыть строки сетки, спрятанные за краем экрана. */
function edgeScroll(editor: HTMLElement, y: number): number {
  const head = editor.querySelector("thead th")!.getBoundingClientRect().bottom;
  const rows = editor.querySelector("tbody")!.getBoundingClientRect();
  if (rows.top < head && y < head + EDGE / 2) return -SCROLL_STEP;
  if (rows.bottom > window.innerHeight && y > window.innerHeight - EDGE) return SCROLL_STEP;
  return 0;
}

/** Выделение ячеек мышью, пером и пальцем. Возвращает функцию, которая всё отключает. */
export function dragCells(editor: HTMLElement, { preview, done }: Handlers): () => void {
  const listening = new AbortController();
  const { signal } = listening;
  let drag: Drag | null = null;
  let timer = 0;
  let frame = 0;

  const stop = () => {
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    drag = null;
  };
  const follow = () => {
    if (!drag) return;
    const to = cellOf(document.elementFromPoint(drag.now.x, drag.now.y));
    if (!to || isSameCell(to, drag.range.to)) return;
    drag = { ...drag, range: { ...drag.range, to } };
    preview(drag.range);
  };
  // Каждый кадр, а не только по движению: пока страница едет, под неподвижным указателем меняются ячейки.
  const track = () => {
    if (!drag) return;
    const step = drag.moved ? edgeScroll(editor, drag.now.y) : 0;
    if (step) window.scrollBy({ top: step, behavior: "instant" });
    follow();
    frame = requestAnimationFrame(track);
  };
  const begin = () => {
    if (!drag) return;
    drag = { ...drag, active: true };
    preview(drag.range);
    track();
  };

  editor.addEventListener("pointerdown", (event) => {
    const cell: CellAt | null = cellOf(event.target);
    if (!cell || event.button !== 0 || drag) return;
    const start = { x: event.clientX, y: event.clientY };
    drag = { pointer: event.pointerId, start, now: start, range: { from: cell, to: cell }, moved: false, active: false };
    if (event.pointerType === "mouse") begin();
    else timer = window.setTimeout(begin, HOLD_MS);
  }, { signal });

  window.addEventListener("pointermove", (event) => {
    if (event.pointerId !== drag?.pointer) return;
    const now = { x: event.clientX, y: event.clientY };
    const moved = drag.moved || Math.hypot(now.x - drag.start.x, now.y - drag.start.y) >= SLOP;
    // Палец поехал раньше задержки — человек прокручивает страницу.
    if (moved && !drag.active) return stop();
    drag = { ...drag, now, moved };
  }, { signal });

  window.addEventListener("pointerup", (event) => {
    if (event.pointerId !== drag?.pointer) return;
    // Быстрое движение могло кончиться раньше, чем его увидел очередной кадр.
    if (drag.active) follow();
    const { range, moved } = drag;
    stop();
    done(range, moved);
  }, { signal });

  window.addEventListener("pointercancel", (event) => {
    if (event.pointerId !== drag?.pointer) return;
    stop();
    preview(null);
  }, { signal });

  // passive: false — иначе браузер не даст отменить прокрутку во время выделения.
  editor.addEventListener("touchmove", (event) => { if (drag?.active) event.preventDefault(); }, { signal, passive: false });
  // Долгое нажатие на телефоне открывает меню поверх сетки.
  editor.addEventListener("contextmenu", (event) => { if (cellOf(event.target)) event.preventDefault(); }, { signal });

  return () => { stop(); listening.abort(); };
}
