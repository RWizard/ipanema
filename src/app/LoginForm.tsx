"use client";

import { useRef } from "react";
import { Button } from "@/components/Button";
import { Field } from "@/components/Field";
import { Sheet } from "@/components/Sheet";
import { useFocusInvalid } from "@/components/useFocusInvalid";
import { formatPhone, normalizePhone } from "@/phone";
import { type Step, useLogin } from "./useLogin";

const TEXTS: Record<Step, { title: string; button: string; busy: string }> = {
  phone: { title: "Вход и регистрация", button: "Продолжить", busy: "Проверяем…" },
  code: { title: "Код подтверждения", button: "Войти", busy: "Проверяем…" },
  register: { title: "Ваш календарь", button: "Создать календарь", busy: "Сохраняем…" },
};

const CLIENT_TEXTS: typeof TEXTS = {
  phone: { title: "Вход", button: "Продолжить", busy: "Проверяем…" },
  code: TEXTS.code,
  register: { title: "Как вас зовут", button: "Продолжить", busy: "Сохраняем…" },
};

type Props = {
  /** Вход клиента: без названия бизнеса и без перехода в кабинет. */
  client?: boolean;
  /** Есть — форма открывается окном поверх страницы. */
  onClose?: () => void;
};

export function LoginForm({ client = false, onClose }: Props) {
  const { step, values, errors, failure, busy, hidden, goTo, submit, change } = useLogin(client);
  const form = useRef<HTMLFormElement>(null);
  const texts = (client ? CLIENT_TEXTS : TEXTS)[step];

  useFocusInvalid(form, errors);

  const field = (name: keyof typeof values) => ({
    name,
    value: values[name],
    error: errors[name],
    onChange: (event: { target: { value: string } }) => change(name, event.target.value),
  });

  const note = step === "code" ? `Для номера ${formatPhone(normalizePhone(values.phone) ?? values.phone)}`
    : step === "register" ? (client ? "Имя увидит тот, к кому вы запишетесь." : "Имя и название клиенты увидят в календаре.")
    : client ? "По номеру, на который вы записывались." : null;
  const content = (
    <>
      <form key={step} ref={form} onSubmit={submit} noValidate className="flex flex-col gap-4">
        {step === "phone" && <Field {...field("phone")} label="Номер телефона" type="tel" autoComplete="tel" placeholder="+7 900 000-00-00" autoFocus={values.phone !== ""} />}
        {step === "code" && <Field {...field("code")} label="Код подтверждения" code inputMode="numeric" autoComplete="one-time-code" maxLength={4} autoFocus />}
        {step === "register" && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <Field {...field("firstName")} label="Имя" autoComplete="given-name" autoFocus />
              <Field {...field("lastName")} label="Фамилия" autoComplete="family-name" />
            </div>
            {!client && <Field {...field("businessName")} label="Название бизнеса, необязательно" autoComplete="organization" />}
          </>
        )}
        {failure && <p role="alert" className="text-[13px]/[19px] text-text-danger">{failure}</p>}
        <Button type="submit" block disabled={busy}>{busy ? texts.busy : texts.button}</Button>
      </form>
      {step !== "phone" && (
        <button type="button" disabled={busy} onClick={() => goTo("phone")} className="min-h-control self-start text-[13px]/[18px] font-semibold underline underline-offset-3 hover:text-text-secondary">Изменить номер</button>
      )}
    </>
  );

  // Ключ — шаг: у нового окна заголовок и курсор на своём месте.
  if (onClose) {
    return (
      <Sheet key={step} title={texts.title} onClose={() => { if (!busy) onClose(); }}>
        {note && <p className="text-text-secondary">{note}</p>}
        {content}
      </Sheet>
    );
  }
  return (
    <section className={`-order-1 flex flex-col justify-center gap-6 rounded-xl border border-border-default bg-surface-panel px-5 py-6 shadow-soft tablet:order-none tablet:p-8 desktop:p-10 ${hidden ? "*:invisible" : ""}`}>
      <div className="flex flex-col gap-2">
        <h2 className="text-2xl/[30px] font-semibold tracking-[-.008em]">{texts.title}</h2>
        {note && <p className="text-text-secondary">{note}</p>}
      </div>
      {content}
    </section>
  );
}
