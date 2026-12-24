"use client";

import { useRouter } from "next/navigation";
import type { z } from "zod";
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import type { AdminCalendar } from "@/auth/admin";
import type { Settings as SettingsInput } from "@/input";
import { emptySchedule, isSameSchedule } from "@/schedule";
import { callApi } from "@/session";
import { isTimeZone } from "@/timeZone";
import { NO_WEBHOOK, tokenError, urlError, type Webhook } from "@/webhook";

export type Calendar = Omit<AdminCalendar, "id">;
export type Settings = Required<z.infer<typeof SettingsInput>>;
export type HookErrors = { url?: string; token?: string };

/** Та же проверка, что на сервере; null — всё годится. Без required пустой адрес означает «вебхука нет». */
export function hookErrors({ url, token }: Webhook, { required = false } = {}): HookErrors | null {
  const found = { url: (url.trim() ? urlError(url) : required ? "Укажите адрес" : null) ?? undefined, token: tokenError(token) ?? undefined };
  return found.url || found.token ? found : null;
}

const sameHook = (a: Webhook, b: Webhook) => a.url === b.url && a.method === b.method && a.token === b.token;

/** Несохранённое каждого человека. Если вход кончился, кабинет закрывается, а изменения ждут его здесь. */
const drafts = new Map<string, Settings>();

function browserZone(): string {
  const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
  // Браузер, который не смог определить пояс, называет имя не из справочника.
  return isTimeZone(timeZone) ? timeZone : "UTC";
}

/**
 * Настройки вместе с несохранёнными изменениями. Живут в каркасе кабинета, а не на странице настроек:
 * переход в другой раздел их не стирает.
 */
export function useSettings(person: string, calendar: Calendar | null, onSaved: (calendar: Calendar) => void) {
  const [draft, setDraft] = useState<Settings | null>(() => drafts.get(person) ?? null);
  const [status, setStatus] = useState<"idle" | "saving" | "failed">("idle");
  const [errors, setErrors] = useState<HookErrors>({});
  const saved = useMemo<Settings>(() => ({ schedule: calendar?.schedule ?? emptySchedule(), timeZone: calendar?.timeZone ?? browserZone(), webhook: calendar?.webhook ?? NO_WEBHOOK }), [calendar]);
  const settings = draft ?? saved;
  const dirty = calendar !== null && draft !== null && !(draft.timeZone === saved.timeZone && isSameSchedule(draft.schedule, saved.schedule) && sameHook(draft.webhook, saved.webhook));

  useEffect(() => {
    if (!calendar) return;
    if (dirty && draft) drafts.set(person, draft);
    else drafts.delete(person);
  }, [person, calendar, dirty, draft]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const change = (edit: (settings: Settings) => Partial<Settings>) => {
    // Начали править — прежние замечания к полям больше не про то, что на экране.
    if (errors.url || errors.token) setErrors({});
    setDraft((current) => ({ ...(current ?? saved), ...edit(current ?? saved) }));
  };

  /** Возвращает true, когда сервер всё принял, "invalid" — поля не прошли проверку. Сделанное, пока шёл ответ, остаётся несохранённым. */
  const save = async (): Promise<boolean | "invalid"> => {
    if (!calendar) return false;
    const found = hookErrors(settings.webhook);
    setErrors(found ?? {});
    if (found) return "invalid";
    setStatus("saving");
    try {
      // Пустой адрес — вебхука нет: метод и токен без него сервер не хранит.
      const url = settings.webhook.url.trim();
      const webhook = url ? { ...settings.webhook, url, token: settings.webhook.token.trim() } : NO_WEBHOOK;
      const response = await callApi("/api/calendar", { ...settings, webhook });
      if (!response.ok) throw new Error(`Ответ ${response.status}`);
      const { slug } = await response.json();
      onSaved({ ...calendar, ...settings, webhook, slug });
      setDraft((current) => (current === draft ? null : current));
      setStatus("idle");
      return true;
    } catch (error) {
      console.error("Настройки не сохранились:", error);
      setStatus("failed");
      return false;
    }
  };

  return { settings, dirty, status, errors, setErrors, change, save, discard: () => { setDraft(null); setStatus("idle"); setErrors({}); } };
}

/** Календарь вошедшего администратора: загрузка, повтор после сбоя, замена после сохранения. */
export function useCalendar() {
  const router = useRouter();
  const [calendar, setCalendar] = useState<Calendar | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    const load = async () => {
      const response = await callApi("/api/calendar");
      if (response.status === 401) return;
      // Вошёл клиент: календаря у него нет, его место — на главной.
      if (response.status === 403) return router.replace("/");
      if (!response.ok) throw new Error(`Ответ ${response.status}`);
      const loaded = await response.json();
      if (current) setCalendar(loaded);
    };
    load().catch(() => { if (current) setFailed(true); });
    return () => { current = false; };
  }, [attempt, router]);

  return { calendar, setCalendar, failed, retry: () => { setFailed(false); setAttempt(attempt + 1); } };
}

type Cabinet = { calendar: Calendar } & Pick<ReturnType<typeof useSettings>, "settings" | "dirty" | "status" | "errors" | "setErrors" | "change"> & { save: () => Promise<void> };

export const CabinetContext = createContext<Cabinet | null>(null);

export function useCabinet(): Cabinet {
  const cabinet = useContext(CabinetContext);
  if (!cabinet) throw new Error("useCabinet работает только внутри кабинета администратора");
  return cabinet;
}
