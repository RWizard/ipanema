import { addDays, weekLabel } from "@/dates";
import { Button } from "./Button";
import { Icon } from "./Icon";

type Props = {
  /** Понедельник показанной недели. */
  monday: string;
  /** Понедельник самой ранней недели, до которой можно долистать. */
  min?: string;
  onChange: (monday: string) => void;
};

/** Листание недель над шахматкой. */
export function WeekNav({ monday, min, onChange }: Props) {
  return (
    <div className="flex w-full items-center gap-2 tablet:w-auto">
      <Button kind="plain" square aria-label="Предыдущая неделя" disabled={min !== undefined && monday <= min} onClick={() => onChange(addDays(monday, -7))}><Icon name="left" /></Button>
      <span aria-live="polite" className="flex-1 text-center font-semibold tablet:min-w-[210px]">{weekLabel(monday)}</span>
      <Button kind="plain" square aria-label="Следующая неделя" onClick={() => onChange(addDays(monday, 7))}><Icon name="right" /></Button>
    </div>
  );
}
