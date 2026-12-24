"use client";

import { useEffect, useState } from "react";
import type { Week } from "@/booking";
import { callApi } from "@/session";

/** Ответ на последний запрос: какую неделю и от чьего имени просили и что пришло; прежняя неделя остаётся, пока не пришла новая. */
type Loaded = { asked: string | null | undefined; token: string | null | undefined; week: Week | null; failed: boolean };

/** Неделя календаря; asked — понедельник или null для нынешней. Пока не известно, вошёл ли человек, не запрашивается. */
export function useWeek(slug: string, asked: string | null, token: string | null | undefined) {
  const [loaded, setLoaded] = useState<Loaded>({ asked: undefined, token: undefined, week: null, failed: false });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (token === undefined) return;
    let current = true;
    const load = async () => {
      const response = await callApi(`/api/calendars/${slug}${asked ? `?week=${asked}` : ""}`);
      // Вход кончился: токен стёрт, и запрос повторится уже без него.
      if (response.status === 401) return;
      if (!response.ok) throw new Error(`Ответ ${response.status}`);
      const week: Week = await response.json();
      if (current) setLoaded({ asked, token, week, failed: false });
    };
    load().catch((error) => {
      console.error("Календарь не загрузился:", error);
      if (current) setLoaded((last) => ({ asked, token, week: last.week, failed: true }));
    });
    return () => { current = false; };
  }, [slug, asked, token, attempt]);

  // Ответ другому человеку не свежий: его «Вы записаны» нынешнему не показываются.
  const fresh = loaded.asked === asked && loaded.token === token;
  const reload = () => {
    if (loaded.failed) setLoaded({ ...loaded, asked: undefined, failed: false });
    setAttempt((last) => last + 1);
  };
  return { week: loaded.week, fresh: fresh && !loaded.failed, failed: fresh && loaded.failed, reload };
}
