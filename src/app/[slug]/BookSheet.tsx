"use client";

import { type FormEvent, useRef, useState } from "react";
import type { z } from "zod";
import type { Refusal, Week } from "@/booking";
import { Button, ButtonLink } from "@/components/Button";
import { Field } from "@/components/Field";
import { Icon } from "@/components/Icon";
import { Sheet } from "@/components/Sheet";
import { useFocusInvalid } from "@/components/useFocusInvalid";
import { dayMonth, noon, weekday } from "@/dates";
import type { Time } from "@/input";
import { FIRST_NAME_ERROR, LAST_NAME_ERROR } from "@/names";
import { formatPhone, normalizePhone, PHONE_ERROR } from "@/phone";
import { DAYS_LONG, hoursLabel } from "@/schedule";
import { callApi, CONNECTION_FAILURE, setToken } from "@/session";
import { startOfHour, zoneLabel } from "@/timeZone";

export type BookingTime = z.infer<typeof Time>;
export const EMPTY_FORM = { firstName: "", lastName: "", phone: "", code: "" };
type Form = typeof EMPTY_FORM;
type Errors = Partial<Record<keyof Form, string>>;
/** data → code → done; вошедший начинает с known. Отказ сервера — тоже шаг. */
type Step = "data" | "code" | "known" | "done" | Refusal;

const TITLES: Record<Step, string> = {
  data: "Запись",
  code: "Код подтверждения",
  known: "Запись",
  done: "Вы записаны",
  taken: "Это время уже заняли",
  twice: "Вы уже записаны",
  closed: "Это время больше недоступно",
};
const REFUSALS: Record<Refusal, string> = {
  taken: "Пока вы заполняли данные, свободных мест не осталось. Календарь обновлён, имя и телефон сохранились.",
  twice: "На это время у вас есть запись.",
  closed: "Пока вы заполняли данные, запись на это время закрылась. Календарь обновлён.",
};

type Props = {
  slug: string;
  week: Week;
  time: BookingTime;
  form: Form;
  onForm: (form: Form) => void;
  /** Сервер ответил на запись: занятость могла измениться. */
  onAnswer: () => void;
  onClose: () => void;
};

/** Окно записи на выбранное время. */
export function BookSheet({ slug, week, time: { date, hour }, form, onForm, onAnswer, onClose }: Props) {
  const [chosen, setStep] = useState<Step>(week.me ? "known" : "data");
  // Вышел в другой вкладке — данные нужны снова.
  const step = chosen === "known" && !week.me ? "data" : chosen;
  const [errors, setErrors] = useState<Errors>({});
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  useFocusInvalid(formRef, errors);

  const goTo = (to: Step) => { setStep(to); setErrors({}); setFailure(""); };
  const field = (name: keyof Form) => ({ name, value: form[name], error: errors[name], onChange: (event: { target: { value: string } }) => onForm({ ...form, [name]: event.target.value }) });

  const book = async () => {
    const response = await callApi(`/api/calendars/${slug}/bookings`, step === "known" ? { date, hour } : { date, hour, ...form });
    if (response.status === 401) return goTo("data");
    if (response.status === 400) {
      const wrong: Errors = (await response.json()).errors;
      setErrors(wrong);
      return setStep(wrong.code ? "code" : "data");
    }
    if (!response.ok && response.status !== 409) throw new Error(`Ответ ${response.status}`);
    const { token, reason }: { token?: string; reason?: Refusal } = await response.json();
    if (token) setToken(token);
    goTo(reason ?? "done");
    onAnswer();
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    if (step === "data") {
      const wrong: Errors = {
        ...(!form.firstName.trim() && { firstName: FIRST_NAME_ERROR }),
        ...(!form.lastName.trim() && { lastName: LAST_NAME_ERROR }),
        ...(!normalizePhone(form.phone) && { phone: PHONE_ERROR }),
      };
      if (Object.keys(wrong).length > 0) return setErrors(wrong);
      onForm({ ...form, code: "" });
      return goTo("code");
    }
    setBusy(true);
    setFailure("");
    try {
      await book();
    } catch (error) {
      console.error("Запись не отправилась:", error);
      setFailure(CONNECTION_FAILURE);
    }
    setBusy(false);
  };

  const startsAt = startOfHour(date, hour, week.timeZone) ?? noon(date);
  const when = (
    <div className="rounded-lg bg-surface-subtle p-4">
      <p className="text-[17px]/6 font-semibold">{DAYS_LONG[weekday(date)]}, {dayMonth(date)}, {hoursLabel(hour)}</p>
      <p className="text-[13px]/[19px] text-text-secondary">{zoneLabel(week.timeZone, startsAt)} · 60 минут</p>
    </div>
  );
  const myBookings = <ButtonLink href="/my" block>Мои записи</ButtonLink>;

  return (
    // Ключ — шаг: у нового окна заголовок и курсор на своём месте.
    <Sheet key={step} title={TITLES[step]} onClose={() => { if (!busy) onClose(); }}>
      {step === "done" && <div className="grid size-14 place-items-center rounded-full bg-surface-accent"><Icon name="check" className="size-7" /></div>}
      {when}
      {step === "done" && (
        <>
          <p>{week.title}{week.adminName && <><br /><span className="text-text-secondary">{week.adminName}</span></>}</p>
          <div className="flex flex-col gap-2">{myBookings}<Button kind="secondary" block onClick={onClose}>Вернуться в календарь</Button></div>
        </>
      )}
      {(step === "taken" || step === "twice" || step === "closed") && (
        <>
          <p className="text-text-secondary">{REFUSALS[step]}</p>
          <div className="flex flex-col gap-2">
            {step === "twice" && myBookings}
            <Button kind={step === "twice" ? "secondary" : "primary"} block onClick={onClose}>Выбрать другое время</Button>
          </div>
        </>
      )}
      {(step === "data" || step === "code" || step === "known") && (
        <form ref={formRef} onSubmit={submit} noValidate className="flex flex-col gap-4">
          {step === "known" && week.me && <p>{week.me.firstName} {week.me.lastName}<br /><span className="text-text-secondary">{formatPhone(week.me.phone)}</span></p>}
          {step === "data" && (
            <>
              <div className="grid grid-cols-2 gap-3">
                <Field {...field("firstName")} label="Имя" autoComplete="given-name" />
                <Field {...field("lastName")} label="Фамилия" autoComplete="family-name" />
              </div>
              <Field {...field("phone")} label="Номер телефона" type="tel" autoComplete="tel" placeholder="+7 900 000-00-00" />
            </>
          )}
          {step === "code" && (
            <>
              <p className="text-text-secondary">Для номера {formatPhone(normalizePhone(form.phone) ?? form.phone)}</p>
              <Field {...field("code")} label="Код подтверждения" code inputMode="numeric" autoComplete="one-time-code" maxLength={4} />
            </>
          )}
          {failure && <p role="alert" className="text-[13px]/[19px] text-text-danger">{failure}</p>}
          <Button type="submit" block disabled={busy}>{busy ? "Записываем…" : step === "data" ? "Продолжить" : "Записаться"}</Button>
        </form>
      )}
      {step === "code" && <button type="button" disabled={busy} onClick={() => goTo("data")} className="min-h-control self-start text-[13px]/[18px] font-semibold underline underline-offset-3 hover:text-text-secondary">Изменить данные</button>}
    </Sheet>
  );
}
