"use client";

import { useState } from "react";
import type { AdminBooking, AdminWeek } from "@/adminBookings";
import { Button } from "@/components/Button";
import { Sheet } from "@/components/Sheet";
import { When } from "@/components/When";
import { addDays, noon } from "@/dates";
import { hoursLabel } from "@/schedule";
import { callApi, CONNECTION_FAILURE } from "@/session";
import { KindBadge, People } from "./People";
import { fullName, occupancy } from "./view";

/** Открытая ячейка шахматки. */
export type Picked = { day: number; hour: number };

/** Кто записан на время выбранной ячейки. */
export function CellSheet({ week, picked: { day, hour }, onCancel, onClose }: { week: AdminWeek; picked: Picked; onCancel: (booking: AdminBooking) => void; onClose: () => void }) {
  const cell = week.cells[day]![hour]!;
  const list = week.bookings.filter(({ id }) => cell.ids.includes(id));
  const { taken, seats, text } = occupancy(cell.seats, list);
  return (
    <Sheet title={taken ? "Записаны" : "Записей нет"} onClose={onClose}>
      <When date={addDays(week.week, day)} time={hoursLabel(hour)} timeZone={week.timeZone} at={noon(addDays(week.week, day))} />
      <div className="flex items-center gap-2"><KindBadge seats={seats} /><span className="text-[13px]/[19px] text-text-secondary">{text}</span></div>
      {list.length > 0 ? <People list={list} onCancel={onCancel} />
        : <p className="text-text-secondary">{cell.past ? "На это время никто не записывался." : "Время свободно, клиент может записаться по ссылке."}</p>}
      <Button kind="secondary" block onClick={onClose}>Закрыть</Button>
    </Sheet>
  );
}

/** Подтверждение отмены. onDone — сервер ответил: занятость могла измениться. */
export function CancelSheet({ booking, timeZone, onDone, onClose }: { booking: AdminBooking; timeZone: string; onDone: (cancelled: boolean) => void; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState("");

  const cancel = async () => {
    setBusy(true);
    setFailure("");
    try {
      const response = await callApi(`/api/calendar/bookings/${booking.id}/cancel`, {});
      // Вход кончился: кабинет закроется сам.
      if (response.status === 401) return;
      // 409 — запись уже началась или отменена в другом окне: на экране это покажет свежая неделя.
      if (!response.ok && response.status !== 409) throw new Error(`Ответ ${response.status}`);
      onDone(response.ok);
    } catch (error) {
      console.error("Отмена не отправилась:", error);
      setFailure(CONNECTION_FAILURE);
      setBusy(false);
    }
  };

  return (
    <Sheet title="Отменить запись?" onClose={() => { if (!busy) onClose(); }}>
      <When date={booking.date} time={booking.time} timeZone={timeZone} at={noon(booking.date)} />
      <p>{fullName(booking)}</p>
      <p className="text-text-secondary">Место сразу станет свободным для других.</p>
      {failure && <p role="alert" className="text-[13px]/[19px] text-text-danger">{failure}</p>}
      <div className="flex flex-col gap-2">
        <Button kind="danger" block disabled={busy} onClick={cancel}>{busy ? "Отменяем…" : "Отменить запись"}</Button>
        <Button kind="secondary" block disabled={busy} onClick={onClose}>Оставить</Button>
      </div>
    </Sheet>
  );
}
