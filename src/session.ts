"use client";

import { useSyncExternalStore } from "react";

const KEY = "token";
/** Что сказать человеку, когда запрос не дошёл. */
export const CONNECTION_FAILURE = "Не удалось связаться с сервисом. Проверьте соединение и попробуйте ещё раз.";
/** Дольше не ждём: молчащий сервер — та же потеря связи. */
const TIMEOUT_MS = 15_000;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Вход и выход в другой вкладке.
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

const storedToken = () => localStorage.getItem(KEY);

/** Токен вошедшего; null — никто не вошёл, undefined — страница ещё не ожила и этого не знает. */
export const useToken = () => useSyncExternalStore<string | null | undefined>(subscribe, storedToken, () => undefined);

export function setToken(token: string | null) {
  if (token) localStorage.setItem(KEY, token);
  else localStorage.removeItem(KEY);
  listeners.forEach((listener) => listener());
}

/** Кому выдан токен; пусто — токен испорчен. Подпись проверяет сервер, здесь нужно только отличить одного человека от другого. */
export function personIn(token: string): string {
  try {
    return JSON.parse(atob(token.split(".")[1]!.replaceAll("-", "+").replaceAll("_", "/"))).sub;
  } catch {
    return "";
  }
}

/** Запрос к API от имени вошедшего. С телом — POST. Ответ 401 означает, что вход кончился: токен стирается. */
export async function callApi(path: string, body?: unknown): Promise<Response> {
  const token = storedToken();
  const response = await fetch(path, {
    method: body === undefined ? "GET" : "POST",
    headers: { "content-type": "application/json", ...(token && { authorization: `Bearer ${token}` }) },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  // Пока ответ шёл, человек мог войти заново: новый токен не трогаем.
  if (response.status === 401 && storedToken() === token) setToken(null);
  return response;
}

const CALENDAR = "calendar";

/** Календарь, с которого пришёл клиент: у каждой вкладки свой. */
export const rememberCalendar = (slug: string) => sessionStorage.setItem(CALENDAR, slug);
export const useCameFrom = () => useSyncExternalStore(subscribe, () => sessionStorage.getItem(CALENDAR), () => null);
