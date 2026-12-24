"use client";

import { type ReactNode, useId, useLayoutEffect, useRef } from "react";
import { Button } from "./Button";
import { Icon } from "./Icon";

/** Окно поверх экрана, на телефоне — лист снизу. Есть в разметке — значит открыто. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const pressedOutside = useRef(false);
  const titleId = useId();
  // Именно layout: окно закрывается, пока оно ещё на странице, и браузер возвращает курсор туда, где он был.
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    (dialog?.querySelector("input") ?? dialog?.querySelector("h2"))?.focus();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      // Нажать нужно тоже мимо окна: иначе оно закроется, когда текст в поле выделяют и отпускают мышь снаружи.
      onPointerDown={(event) => { pressedOutside.current = event.target === event.currentTarget; }}
      onClick={(event) => { if (pressedOutside.current && event.target === event.currentTarget) onClose(); }}
      className="m-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-auto rounded-t-xl bg-surface-panel text-text-primary backdrop:bg-overlay-scrim tablet:m-auto tablet:max-w-[460px] tablet:rounded-xl"
    >
      <div className="flex flex-col gap-5 px-4 pt-5 pb-6 tablet:p-6">
        <div className="flex items-start justify-between gap-3">
          <h2 id={titleId} tabIndex={-1} className="text-2xl/[30px] font-semibold tracking-[-.008em]">{title}</h2>
          <div className="-mt-[7px] -mr-2.5"><Button kind="plain" square aria-label="Закрыть" onClick={onClose}><Icon name="x" /></Button></div>
        </div>
        {children}
      </div>
    </dialog>
  );
}
