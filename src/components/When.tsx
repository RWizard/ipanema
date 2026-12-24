import { dayMonth, weekday } from "@/dates";
import { DAYS_LONG } from "@/schedule";
import { zoneLabel } from "@/timeZone";

type Props = {
  date: string;
  /** «11:00–12:00». */
  time: string;
  timeZone: string;
  /** Момент начала: смещение пояса берётся на него. */
  at: Date;
};

/** Время записи в окне: день, часы и пояс календаря. */
export function When({ date, time, timeZone, at }: Props) {
  return (
    <div className="rounded-lg bg-surface-subtle p-4">
      <p className="text-[17px]/6 font-semibold">{DAYS_LONG[weekday(date)]}, {dayMonth(date)}, {time}</p>
      <p className="text-[13px]/[19px] text-text-secondary">{zoneLabel(timeZone, at)} · 60 минут</p>
    </div>
  );
}
