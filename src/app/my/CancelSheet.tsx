"use client";

import { useState } from "react";
import type { MyBooking } from "@/booking";
import { Button } from "@/components/Button";
import { Sheet } from "@/components/Sheet";
import { When } from "@/components/When";
import { callApi, CONNECTION_FAILURE } from "@/session";
import { wallTime } from "@/timeZone";

const LATE = "Отменить уже нельзя: запись началась или отменена.";

type Props = {
  booking: MyBooking;
  onClose: () => void;
  onCancelled: () => void;
  /** Сервер отказал: список на экране устарел. */
  onLate: () => void;
};

/** Подтверждение отмены своей записи. */
export function CancelSheet({ booking, onClose, onCancelled, onLate }: Props) {
  const [state, setState] = useState<"ask" | "busy" | "late">("ask");
  const [failure, setFailure] = useState("");
  const startsAt = new Date(booking.startsAt);

  const cancel = async () => {
    setState("busy");
    setFailure("");
    try {
      const response = await callApi(`/api/my/bookings/${booking.id}/cancel`, {});
      // Вход кончился: страница сама покажет форму входа.
      if (response.status === 401) return;
      if (response.ok) return onCancelled();
      if (response.status !== 409 && response.status !== 404) throw new Error(`Ответ ${response.status}`);
      setState("late");
      onLate();
    } catch (error) {
      console.error("Отмена не отправилась:", error);
      setFailure(CONNECTION_FAILURE);
      setState("ask");
    }
  };

  return (
    <Sheet title="Отменить запись?" onClose={() => { if (state !== "busy") onClose(); }}>
      <When {...wallTime(startsAt, booking.timeZone)} timeZone={booking.timeZone} at={startsAt} />
      <p>{booking.title}</p>
      {state === "late" ? <p role="alert">{LATE}</p> : <p className="text-text-secondary">Место сразу станет свободным для других.</p>}
      {failure && <p role="alert" className="text-[13px]/[19px] text-text-danger">{failure}</p>}
      <div className="flex flex-col gap-2">
        {state !== "late" && <Button kind="danger" block disabled={state === "busy"} onClick={cancel}>{state === "busy" ? "Отменяем…" : "Отменить запись"}</Button>}
        <Button kind="secondary" block disabled={state === "busy"} onClick={onClose}>{state === "late" ? "Закрыть" : "Оставить"}</Button>
      </div>
    </Sheet>
  );
}
