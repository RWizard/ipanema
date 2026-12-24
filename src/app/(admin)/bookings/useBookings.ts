"use client";

import { useEffect, useState } from "react";
import type { AdminWeek } from "@/adminBookings";
import { callApi } from "@/session";

type Loaded = { asked: string | null | undefined; week: AdminWeek | null; failed: boolean };

/** Неделя записей; asked — любой день нужной недели или null для нынешней. Прежняя остаётся, пока не пришла новая. */
export function useBookings(asked: string | null) {
  const [loaded, setLoaded] = useState<Loaded>({ asked: undefined, week: null, failed: false });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    const load = async () => {
      const response = await callApi(`/api/calendar/bookings${asked ? `?week=${encodeURIComponent(asked)}` : ""}`);
      // Вход кончился: кабинет закроется сам.
      if (response.status === 401) return;
      if (!response.ok) throw new Error(`Ответ ${response.status}`);
      const week: AdminWeek = await response.json();
      if (current) setLoaded({ asked, week, failed: false });
    };
    load().catch((error) => {
      console.error("Записи не загрузились:", error);
      if (current) setLoaded((last) => ({ asked, week: last.week, failed: true }));
    });
    return () => { current = false; };
  }, [asked, attempt]);

  const fresh = loaded.asked === asked;
  const reload = () => {
    if (loaded.failed) setLoaded({ ...loaded, asked: undefined, failed: false });
    setAttempt((last) => last + 1);
  };
  // Отменённая помечается сразу: пока идёт свежая неделя, у неё уже не должно быть кнопки «Отменить».
  const markCancelled = (id: string) =>
    setLoaded((last) => last.week && { ...last, week: { ...last.week, bookings: last.week.bookings.map((booking) => (booking.id === id ? { ...booking, cancelled: true } : booking)) } } || last);
  return { week: loaded.week, fresh: fresh && !loaded.failed, failed: fresh && loaded.failed, reload, markCancelled };
}
