import type { ReactNode } from "react";

/** Голубая полоса с сообщением и тем, что можно сделать. */
export function Notice({ children, action }: { children: ReactNode; action: ReactNode }) {
  return <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-sky-300 px-6 py-4">{children}{action}</div>;
}
