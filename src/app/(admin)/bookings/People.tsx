import type { AdminBooking } from "@/adminBookings";
import { Button } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { formatPhone } from "@/phone";
import { kindOf } from "@/schedule";
import { fullName } from "./view";

/** Записанные на одно время: имя, номер и отмена. */
export function People({ list, onCancel }: { list: AdminBooking[]; onCancel: (booking: AdminBooking) => void }) {
  return (
    <ul className="divide-y divide-border-default">
      {list.map((booking) => (
        <li key={booking.id} className="flex min-h-[72px] items-center justify-between gap-3 py-1">
          <div className="min-w-0">
            <span className={`font-semibold wrap-anywhere ${booking.cancelled ? "text-text-secondary line-through" : ""}`}>{fullName(booking)}</span>
            <a href={`tel:${booking.phone}`} className="flex min-h-control items-center text-[13px]/[19px] text-text-secondary">{formatPhone(booking.phone)}</a>
          </div>
          {booking.cancelled ? <span className="flex-none rounded-full bg-surface-subtle px-2.5 py-1 text-xs/4 font-medium">Отменена</span>
            : !booking.past && <Button kind="secondary" aria-label={`Отменить: ${fullName(booking)}`} onClick={() => onCancel(booking)}>Отменить</Button>}
        </li>
      ))}
    </ul>
  );
}

export function KindBadge({ seats }: { seats: number }) {
  const group = kindOf(seats) === "group";
  return (
    <span className={`inline-flex flex-none items-center gap-1 rounded-full px-2.5 py-1 text-xs/4 font-medium ${group ? "bg-cell-group" : "bg-cell-solo"}`}>
      <Icon name={group ? "people" : "person"} className="size-3.5" />{group ? "Групповая" : "Индивидуальная"}
    </span>
  );
}
