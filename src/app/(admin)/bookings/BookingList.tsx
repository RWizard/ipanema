import type { AdminBooking, AdminWeek } from "@/adminBookings";
import { dayMonth, weekday } from "@/dates";
import { DAYS_LONG, kindOf } from "@/schedule";
import { KindBadge, People } from "./People";
import { byDay, occupancy } from "./view";

/** Список записей недели, поделённый на дни. */
export function BookingList({ week, list, onCancel }: { week: AdminWeek; list: AdminBooking[]; onCancel: (booking: AdminBooking) => void }) {
  return byDay(list).map(([date, times]) => (
    <section key={date} className="flex flex-col gap-2">
      <h2 className="text-[17px]/6 font-semibold">{DAYS_LONG[weekday(date)]}, {dayMonth(date)}{date === week.today && " · сегодня"}</h2>
      {times.map(([time, here]) => {
        const { seats, text } = occupancy(week.cells[weekday(date)]![here[0]!.hour]!.seats, here);
        return (
          <div key={time} className="grid gap-2 rounded-lg border border-border-default bg-surface-panel px-4 py-4 tablet:grid-cols-[190px_1fr] tablet:gap-4 tablet:px-6">
            <div className="flex items-center justify-between gap-2 tablet:flex-col tablet:items-start tablet:justify-start">
              <span className="text-[17px]/6 font-semibold">{time}</span>
              <KindBadge seats={seats} />
              {kindOf(seats) === "group" && <span className="text-[13px]/[19px] text-text-secondary">{text}</span>}
            </div>
            <People list={here} onCancel={onCancel} />
          </div>
        );
      })}
    </section>
  ));
}
