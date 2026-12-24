import { useId, useState } from "react";
import { Button } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { applySeats, blockLabel, type Kind, kindOf, makeGroup, MIN_GROUP_SEATS, type Range, type Schedule, seatsIn, stepSeats } from "@/schedule";
import { useCabinet } from "../cabinet";

const KINDS = [
  { kind: "solo", text: "Индивидуальная", icon: "person" },
  { kind: "group", text: "Групповая", icon: "people" },
  { kind: "none", text: "Недоступно", icon: "x" },
] as const;

type Props = {
  range: Range;
  hidden: boolean;
  /** Сколько мест дать новым групповым ячейкам. */
  lastSeats: number;
  onSeats: (seats: number) => void;
  onClose: () => void;
  /** Есть — изменения можно сохранить. */
  onSave?: () => void;
};

const parseSeats = (text: string): number | null => {
  const seats = /^\d+$/.test(text.trim()) ? Number(text) : 0;
  return Number.isSafeInteger(seats) && seats >= MIN_GROUP_SEATS ? seats : null;
};

/** Панель под сеткой: вид выделенных ячеек и число мест. Меняет сразу все выделенные. */
export function Picker({ range, hidden, lastSeats, onSeats, onClose, onSave }: Props) {
  const { settings: { schedule }, status, change } = useCabinet();
  const { when, count } = blockLabel(range);
  /** Набранное неверное число мест: пока оно в поле, сохранить нельзя. К другому выделению не относится. */
  const [typed, setTyped] = useState<{ when: string; text: string } | null>(null);
  const wrongText = typed?.when === when ? typed.text : null;

  const seats = seatsIn(schedule, range);
  const isAll = (kind: Kind) => seats.every((value) => kindOf(value) === kind);
  const edit = (next: (schedule: Schedule) => Schedule) => { setTyped(null); change((settings) => ({ schedule: next(settings.schedule) })); };
  const apply = (kind: Kind) => {
    if (kind === "group") return edit((current) => makeGroup(current, range, seats.find((value) => kindOf(value) === "group") ?? lastSeats));
    edit((current) => applySeats(current, range, kind === "solo" ? 1 : 0));
  };
  const type = (text: string) => {
    const value = parseSeats(text);
    if (value === null) return setTyped({ when, text });
    onSeats(value);
    edit((current) => applySeats(current, range, value));
  };
  const step = (by: number) => {
    const next = stepSeats(schedule, range, by);
    onSeats(seatsIn(next, range)[0]!);
    edit(() => next);
  };

  return (
    <div role="group" aria-label="Вид выделенных часов" className={`sticky bottom-2 z-3 mt-3 grid grid-cols-[1fr_auto] items-center gap-x-2 gap-y-3 rounded-lg bg-surface-inverse p-3 text-text-inverse shadow-raised tablet:bottom-3 tablet:px-4 ${hidden ? "invisible" : ""}`}>
      <p aria-live="polite" className="font-semibold">{when} <span className="text-[13px]/[19px] opacity-70">· {count}</span></p>
      {/* В разметке вид стоит раньше кнопок: с клавиатуры из сетки сразу попадают на него. */}
      <div className="col-span-2 row-start-2 flex flex-wrap items-center gap-x-4 gap-y-3">
        <div className="flex flex-[1_1_100%] gap-1 tablet:flex-none">
          {KINDS.map(({ kind, text, icon }) => (
            <button key={kind} type="button" aria-pressed={isAll(kind)} onClick={() => apply(kind)} className="inline-flex min-h-[54px] flex-1 flex-col items-center justify-center gap-0.5 rounded-md border border-gray-600 px-1 text-xs/4 font-semibold hover:border-paper-0 aria-pressed:border-paper-0 aria-pressed:bg-paper-0 aria-pressed:text-ink-950 max-[385px]:text-[11px] tablet:min-h-control tablet:flex-none tablet:flex-row tablet:gap-1.5 tablet:px-3 tablet:text-[13px]/[18px]"><Icon name={icon} />{text}</button>
          ))}
        </div>
        {isAll("group") && <Seats seats={seats} wrongText={wrongText} onType={type} onStep={step} />}
        {status === "failed" && <p role="alert" className="basis-full text-[13px]/[19px]">Не удалось сохранить, изменения остались на экране</p>}
      </div>
      <div className="col-start-2 row-start-1 flex items-center gap-2">
        {onSave && <Button kind="accent" disabled={wrongText !== null} onClick={onSave}>{status === "failed" ? "Повторить" : "Сохранить"}</Button>}
        <Button kind="inverse" square aria-label="Снять выделение" onClick={onClose}><Icon name="x" /></Button>
      </div>
    </div>
  );
}

type SeatsProps = { seats: number[]; wrongText: string | null; onType: (text: string) => void; onStep: (by: number) => void };

function Seats({ seats, wrongText, onType, onStep }: SeatsProps) {
  const id = useId();
  const common = seats.every((value) => value === seats[0]) ? String(seats[0]) : "";
  const wrong = wrongText !== null;
  return (
    <div className="flex flex-wrap items-center gap-1">
      <label htmlFor={id} className="text-[13px]/[19px]">Мест</label>
      <Button kind="inverse" square aria-label="Меньше мест" disabled={seats.every((value) => value === MIN_GROUP_SEATS)} onClick={() => onStep(-1)}><Icon name="minus" /></Button>
      <input
        id={id}
        inputMode="numeric"
        autoComplete="off"
        value={wrongText ?? common}
        placeholder="разное"
        aria-invalid={wrong || undefined}
        aria-describedby={wrong ? `${id}-error` : undefined}
        onChange={(event) => onType(event.target.value)}
        className="h-control w-16 rounded-md border border-gray-600 bg-transparent text-center text-base font-semibold placeholder:text-xs placeholder:text-text-inverse aria-invalid:border-coral-500"
      />
      <Button kind="inverse" square aria-label="Больше мест" onClick={() => onStep(1)}><Icon name="plus" /></Button>
      {wrong && <p id={`${id}-error`} role="alert" className="text-[13px]/[19px] text-coral-500">Целое число, не меньше {MIN_GROUP_SEATS}</p>}
    </div>
  );
}
