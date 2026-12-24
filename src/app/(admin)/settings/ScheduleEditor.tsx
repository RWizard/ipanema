import { type RefObject, useState } from "react";
import { Cell } from "@/components/Cell";
import { Legend, WeekGrid } from "@/components/WeekGrid";
import { DAYS, DAYS_LONG, HOURS_IN_DAY, hoursLabel, isInside, kindOf, seatsLabel, toggleDay } from "@/schedule";
import { useCabinet } from "../cabinet";
import { cellId, isSameCell } from "./cellId";
import { Picker } from "./Picker";
import type { Selection } from "./useSelection";

const LOOKS = { none: { look: "off" }, solo: { look: "solo", icon: "person" }, group: { look: "group", icon: "people" } } as const;
const KIND_NAMES = { none: () => "недоступно", solo: () => "индивидуальная", group: (seats: number) => `групповая, ${seatsLabel(seats)}` };

const LEGEND = [
  { cell: <Cell {...LOOKS.solo} label="" />, text: "Индивидуальная" },
  { cell: <Cell {...LOOKS.group} label="" />, text: "Групповая и число мест" },
  { cell: <Cell {...LOOKS.none} label="" />, text: "Недоступно" },
];

/** Столько мест получает групповая ячейка, пока администратор не выбрал своё число. */
const DEFAULT_SEATS = 5;

type Props = {
  editor: RefObject<HTMLDivElement | null>;
  selection: Selection;
  /** Есть — изменения можно сохранить прямо из панели выделения. */
  onSave?: () => void;
};

/** Расписание недели: ячейки выделяют и дают им вид, дни включают и выключают сверху. */
export function ScheduleEditor({ editor, selection, onSave }: Props) {
  const { settings: { schedule }, change } = useCabinet();
  const { range, dragging, cursor, clear, handlers } = selection;
  /** Число мест, выбранное последним: с него начинают следующие групповые ячейки. */
  const [lastSeats, setLastSeats] = useState(DEFAULT_SEATS);

  const head = (day: number) => <DaySwitch day={day} open={schedule[day]!.open} onToggle={() => change((settings) => ({ schedule: toggleDay(settings.schedule, day) }))} />;
  const cell = (day: number, hour: number) => {
    const { open, seats: all } = schedule[day]!;
    const seats = all[hour]!;
    const kind = kindOf(seats);
    const at = { day, hour };
    return (
      <div className={`size-full ${open ? "" : "opacity-35"}`}>
        <Cell
          {...LOOKS[kind]}
          text={kind === "group" ? String(seats) : undefined}
          short={kind === "group" ? seats : undefined}
          label={`${DAYS_LONG[day]}, ${hoursLabel(hour)}: ${KIND_NAMES[kind](seats)}${open ? "" : ", день выключен"}`}
          button={{ id: cellId(at), tabIndex: isSameCell(cursor, at) ? 0 : -1, "aria-pressed": range !== null && isInside(range, at) }}
        />
      </div>
    );
  };

  return (
    <section aria-labelledby="schedule-title" className="flex min-w-0 flex-col gap-2">
      <h2 id="schedule-title" className="text-[17px]/6 font-semibold">Расписание</h2>
      <p className="text-[13px]/[19px] text-text-secondary">Выделите часы и выберите вид. Чтобы выделить несколько, ведите мышью; на телефоне задержите палец и ведите. Что не выбрано, клиентам недоступно.</p>
      <div ref={editor} {...handlers} className="select-none [-webkit-touch-callout:none] [&_td_button]:scroll-my-32 [&_td_button]:cursor-cell [&_td_button]:touch-pan-y">
        <WeekGrid label="Расписание недели" hours={[0, HOURS_IN_DAY - 1]} head={head} cell={cell} dense>
          <Legend items={LEGEND} />
          {range && <Picker range={range} hidden={dragging} lastSeats={lastSeats} onSeats={setLastSeats} onClose={clear} onSave={onSave} />}
        </WeekGrid>
      </div>
    </section>
  );
}

function DaySwitch({ day, open, onToggle }: { day: number; open: boolean; onToggle: () => void }) {
  return (
    <button type="button" role="switch" aria-checked={open} aria-label={`${DAYS_LONG[day]}: принимать записи`} onClick={onToggle} className="group flex min-h-control w-full flex-col items-center justify-center gap-[5px] rounded-sm aria-[checked=false]:text-text-secondary">
      {DAYS[day]}
      <span className="h-5 w-[34px] rounded-full bg-gray-400 p-[3px] transition-colors duration-150 group-aria-checked:bg-ink-950">
        <span className="block size-3.5 rounded-full bg-paper-0 transition-transform duration-150 group-aria-checked:translate-x-3.5" />
      </span>
    </button>
  );
}
