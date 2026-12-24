"use client";

import { type RefObject, useEffect } from "react";

/** После проверки формы курсор встаёт в первое поле с ошибкой. Код вводят заново целиком: новый печатается поверх неверного. */
export function useFocusInvalid(form: RefObject<HTMLFormElement | null>, errors: object) {
  useEffect(() => {
    const wrong = form.current?.querySelector<HTMLInputElement>("[aria-invalid]");
    wrong?.focus();
    if (wrong?.name === "code") wrong.select();
  }, [form, errors]);
}
