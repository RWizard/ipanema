"use client";

import { type FormEvent, useEffect, useRef, useState } from "react";
import { Button } from "@/components/Button";
import { Field, LABEL } from "@/components/Field";
import { Icon } from "@/components/Icon";
import { useFocusInvalid } from "@/components/useFocusInvalid";
import { callApi, CONNECTION_FAILURE } from "@/session";
import { zoneLabel } from "@/timeZone";
import { exampleValues, FIELDS, METHODS, toRequest, urlError, type Webhook } from "@/webhook";
import type { Outcome } from "@/webhookSend";
import { hookErrors, useCabinet } from "../cabinet";

const EVENTS = { "booking.created": "Создана запись", "booking.cancelled": "Отменена запись", "webhook.check": "Проверка" };
/** Пробный приёмник этого же сайта: по POST записывает, по GET показывает журнал. */
const callbackUrl = () => `${window.location.origin}/callback`;

function example(hook: Webhook) {
  const { method, url, headers, body } = toRequest({ ...hook, url: urlError(hook.url) ? callbackUrl() : hook.url, token: hook.token && "<токен>" }, exampleValues());
  const lines = [`${method} ${method === "GET" ? url.replace(/[?&]/g, "\n  $&") : url}`, ...Object.entries(headers).map(([name, value]) => `${name}: ${value}`)];
  return [...lines, ...(body ? ["", body] : [])].join("\n");
}

function when(at: string, timeZone: string) {
  const moment = new Date(at);
  return `${new Intl.DateTimeFormat("ru", { timeZone, day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(moment)} (${zoneLabel(timeZone, moment)})`;
}

export function WebhookPanel() {
  const { calendar, settings, change, errors, setErrors } = useCabinet();
  const hook = settings.webhook;
  const form = useRef<HTMLFormElement>(null);
  useFocusInvalid(form, errors);
  const [last, setLast] = useState<Outcome | null | undefined>(undefined);
  const [checking, setChecking] = useState(false);
  const [failure, setFailure] = useState("");

  useEffect(() => {
    let current = true;
    callApi("/api/calendar/webhook")
      .then(async (response) => {
        if (!response.ok) throw new Error(`Ответ ${response.status}`);
        const loaded = await response.json();
        if (current) setLast(loaded);
      })
      .catch((error) => console.error("Итог отправки не загрузился:", error));
    return () => { current = false; };
  }, [calendar]);

  const set = (part: Partial<Webhook>) => change((now) => ({ webhook: { ...now.webhook, ...part } }));

  const check = async (event: FormEvent) => {
    event.preventDefault();
    const found = hookErrors(hook, { required: true });
    setErrors(found ?? {});
    if (found) return;
    setChecking(true);
    setFailure("");
    try {
      const response = await callApi("/api/calendar/webhook", hook);
      if (!response.ok) throw new Error(`Ответ ${response.status}`);
      setLast(await response.json());
    } catch (error) {
      console.error("Проверка не выполнена:", error);
      setFailure(CONNECTION_FAILURE);
    } finally {
      setChecking(false);
    }
  };

  const timeZone = calendar.timeZone ?? settings.timeZone;
  return (
    <form ref={form} onSubmit={check} noValidate aria-labelledby="hook-title" className="flex flex-col gap-4 rounded-xl border border-border-default bg-surface-panel p-6 shadow-soft">
      <div className="flex flex-col gap-2">
        <h2 id="hook-title" className="text-[17px]/6 font-semibold">Вебхук</h2>
        <p className="text-[13px]/[19px] text-text-secondary">Сведения о каждой записи и отмене уходят на этот адрес.</p>
      </div>
      <Field label="Адрес" type="url" inputMode="url" placeholder="https://" value={hook.url} error={errors.url} onChange={(event) => set({ url: event.target.value })} />
      <div role="group" aria-label="Метод" className="flex flex-col gap-2">
        <span className={LABEL}>Метод</span>
        <div className="flex gap-1 rounded-lg bg-surface-subtle p-1">
          {METHODS.map((method) => (
            <button key={method} type="button" aria-pressed={hook.method === method} onClick={() => set({ method })} className="min-h-control flex-1 rounded-md text-[13px]/[18px] font-semibold text-text-secondary aria-pressed:bg-surface-panel aria-pressed:text-text-primary aria-pressed:shadow-soft">{method}</button>
          ))}
        </div>
      </div>
      <Field label="Токен, необязательно" value={hook.token} error={errors.token} onChange={(event) => set({ token: event.target.value })} />
      <Button type="submit" kind="secondary" block disabled={checking}>{checking ? "Отправляем…" : "Проверить"}</Button>
      <div role="status" className="text-[13px]/[19px]">
        {failure ? <p className="text-text-danger">{failure}</p> : last ? (
          <p className="flex items-start gap-2"><Icon name={last.delivered ? "check" : "alert"} /><span>{EVENTS[last.event]}: {last.delivered ? "доставлено" : "не доставлено"} {when(last.at, timeZone)}, {last.result}.{last.retry && " Повторим отправку."}</span></p>
        ) : last === null && <p className="text-text-secondary">Отправок ещё не было.</p>}
      </div>
      <details className="group">
        <summary className="flex min-h-control list-none items-center justify-between text-sm font-semibold [&::-webkit-details-marker]:hidden">Формат данных<Icon name="down" className="size-[18px] group-open:rotate-180" /></summary>
        <div className="flex flex-col gap-4">
          <p className="text-[13px]/[19px] text-text-secondary">{hook.method === "GET" ? "Данные идут параметрами адреса." : "Данные идут в теле запроса в JSON."} Токен — в заголовке <code>Authorization: Bearer</code>. Доставленным считается ответ 2xx, иначе будет ещё три попытки (проверка отправляется один раз).</p>
          <p className="text-[13px]/[19px] text-text-secondary">Для пробы укажите адрес <code className="wrap-anywhere">{callbackUrl()}</code> и метод POST. Пришедшее видно в <a href="/callback" target="_blank" rel="noopener" className="underline underline-offset-3">журнале</a>.</p>
          <pre tabIndex={0} aria-label="Пример отправки" className="overflow-x-auto rounded-md bg-surface-canvas p-3 font-mono text-xs/[18px]">{example(hook)}</pre>
          <dl className="flex flex-col gap-2 text-[13px]/[19px]">
            {FIELDS.map(([name, text]) => (
              <div key={name}><dt className="font-mono text-xs/[18px] font-semibold wrap-anywhere">{name}</dt><dd className="text-text-secondary">{text}</dd></div>
            ))}
          </dl>
        </div>
      </details>
    </form>
  );
}
