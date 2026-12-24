"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { normalizePhone, PHONE_ERROR } from "@/phone";
import { callApi, CONNECTION_FAILURE, setToken, useToken } from "@/session";

export type Step = "phone" | "code" | "register";
const EMPTY = { phone: "", code: "", firstName: "", lastName: "", businessName: "" };
type Values = typeof EMPTY;
type Errors = Partial<Record<keyof Values, string>>;

type Answer = { errors: Errors } | { token: string } | { token: null; firstName: string; lastName: string };

async function ask(path: string, values: Values): Promise<Answer> {
  const response = await callApi(path, values);
  if (!response.ok && response.status !== 400) throw new Error(`Ответ ${response.status}`);
  return response.json();
}

/**
 * Ход входа: номер, код, для нового номера — регистрация. Администратора затем ведут в кабинет,
 * клиент остаётся там, где вошёл.
 */
export function useLogin(client: boolean) {
  const router = useRouter();
  const token = useToken();
  const next = useRef("/bookings");
  const [step, setStep] = useState<Step>("phone");
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState<Errors>({});
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);
  /** Токен того, кто вошёл, но календаря не имеет: это клиент, ему показывается форма. */
  const [clientToken, setClientToken] = useState<string | null>(null);

  useEffect(() => {
    if (!token || client) return;
    let current = true;
    const enterCabinet = () => { if (current) router.replace(next.current); };
    // Сбой — не повод считать администратора клиентом: кабинет сам скажет, что не открылся, и даст повторить.
    callApi("/api/calendar").then(({ status }) => {
      if (status !== 403 && status !== 401) return enterCabinet();
      if (!current) return;
      setClientToken(token);
      setBusy(false);
    }, enterCabinet);
    return () => { current = false; };
  }, [token, client, router]);

  const goTo = (to: Step) => { setStep(to); setErrors({}); setFailure(""); };

  /** Возвращает true, когда человек вошёл. */
  const send = async (): Promise<boolean> => {
    const answer = await ask(`/api/${client ? "client/" : ""}${step === "register" ? "register" : "login"}`, values);
    if ("errors" in answer) {
      setErrors(answer.errors);
      setStep(answer.errors.phone ? "phone" : answer.errors.code ? "code" : step);
      return false;
    }
    if (answer.token === null) {
      setValues({ ...EMPTY, phone: values.phone, code: values.code, firstName: answer.firstName, lastName: answer.lastName });
      goTo("register");
      return false;
    }
    if (step === "register") next.current = "/settings";
    setToken(answer.token);
    return true;
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    goTo(step);
    if (step === "phone") {
      if (!normalizePhone(values.phone)) return setErrors({ phone: PHONE_ERROR });
      setValues({ ...values, code: "" });
      return goTo("code");
    }
    setBusy(true);
    try {
      // Вошёл — кнопка остаётся занятой, пока открывается кабинет.
      if (await send()) return;
    } catch {
      setFailure(CONNECTION_FAILURE);
    }
    setBusy(false);
  };

  // Пока неизвестно, вошёл ли человек, и пока администратора ведут в кабинет, форму не показываем.
  return { step, values, errors, failure, busy, hidden: !client && token !== null && token !== clientToken && !busy, goTo, submit, change: (name: keyof Values, value: string) => setValues({ ...values, [name]: value }) };
}
