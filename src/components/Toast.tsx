"use client";

import { useEffect } from "react";
import { Icon } from "./Icon";

const VISIBLE_MS = 3500;

export type ToastText = { text: string } | null;

/** Короткое сообщение внизу экрана. Пустое место для него есть всегда: иначе его не прочтут вслух. */
export function Toast({ toast, onHide }: { toast: ToastText; onHide: () => void }) {
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(onHide, VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [toast, onHide]);
  return (
    <div role="status" className="pointer-events-none fixed inset-x-4 bottom-6 z-10 flex justify-center">
      {toast && <p className="flex items-center gap-2 rounded-md bg-surface-inverse px-5 py-3 text-sm/5 font-semibold text-text-inverse shadow-raised"><Icon name="check" className="size-[18px] text-acid-400" />{toast.text}</p>}
    </div>
  );
}
