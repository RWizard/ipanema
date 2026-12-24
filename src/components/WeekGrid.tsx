import type { ReactNode } from "react";
import { addDays } from "@/dates";
import { DAYS } from "@/schedule";

type Props = {
  label: string;
  /** Первый и последний показанный час, оба включительно. */
  hours: readonly [from: number, to: number];
  /** Содержимое ячейки; день 0 — понедельник. */
  cell: (day: number, hour: number) => ReactNode;
  /** Шапка дня; без неё — короткое название. */
  head?: (day: number) => ReactNode;
  /** Низкие строки: на экран помещаются все сутки. */
  dense?: boolean;
  /** Под сеткой в той же карточке: обозначения, панель выбора. */
  children?: ReactNode;
};

/** Шахматка «дни × часы»: одна на настройки, календарь клиента и записи администратора. */
export function WeekGrid({ label, hours: [from, to], cell, head = (day) => DAYS[day], dense, children }: Props) {
  const hours = Array.from({ length: to - from + 1 }, (_, i) => from + i);
  return (
    <div className="-mx-2.5 rounded-lg border border-border-default bg-surface-panel px-1.5 pb-3 shadow-soft tablet:mx-0 tablet:rounded-xl tablet:px-4 tablet:pb-4">
      <table aria-label={label} className="w-full table-fixed border-separate border-spacing-0.5 tablet:border-spacing-1">
        <colgroup><col className="w-9 tablet:w-12" /><col span={7} /></colgroup>
        <thead>
          <tr>
            <th className="sticky top-header-phone z-2 bg-surface-panel tablet:top-header"><span className="sr-only">Время</span></th>
            {DAYS.map((name, day) => (
              <th key={name} scope="col" className="sticky top-header-phone z-2 bg-surface-panel pt-3 pb-2 text-[13px]/[18px] font-semibold tablet:top-header">{head(day)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {hours.map((hour) => (
            <tr key={hour}>
              <th scope="row" className="pr-0.5 text-right align-top text-[11px]/4 font-medium text-text-secondary tablet:pr-1 tablet:text-xs/4">{hour}:00</th>
              {DAYS.map((name, day) => <td key={name} className={`h-[46px] p-0 ${dense ? "tablet:h-[34px]" : "tablet:h-[52px]"}`}>{cell(day, hour)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
      {children}
    </div>
  );
}

/** Шапка дня с числом; сегодняшнее — в тёмном кружке. */
export const dateHead = (monday: string, today: string) => function DateHead(day: number) {
  const date = addDays(monday, day);
  return <>{DAYS[day]}<b className={`mx-auto block w-8 rounded-full text-[17px]/[26px] ${date === today ? "bg-ink-950 text-paper-0" : ""}`}>{Number(date.slice(8))}</b></>;
};

/** Шахматка, пока данные не пришли. */
export function GridBones() {
  return (
    <div role="status" aria-label="Загрузка">
      <WeekGrid label="Загрузка" hours={[9, 17]} cell={() => <span className="block size-full animate-pulse rounded-sm bg-surface-subtle" />} />
    </div>
  );
}

/** Обозначения под шахматкой: те же ячейки с пояснениями. */
export function Legend({ items }: { items: { cell: ReactNode; text: string }[] }) {
  return (
    <ul aria-label="Обозначения" className="flex flex-wrap gap-x-5 gap-y-2 px-1 pt-3 text-[13px]/[19px] tablet:px-0">
      {items.map(({ cell, text }) => <li key={text} className="flex items-center gap-2"><span className="h-7 w-[34px] flex-none *:flex-row">{cell}</span>{text}</li>)}
    </ul>
  );
}
