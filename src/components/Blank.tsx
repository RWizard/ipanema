import type { ReactNode } from "react";

/** Экран, на котором пока нечего показать: что это значит и что сделать дальше. */
export function Blank({ title, children, actions }: { title: string; children: ReactNode; actions?: ReactNode }) {
  return (
    <section className="flex min-h-[340px] flex-col items-center justify-center gap-4 rounded-xl border border-border-default bg-surface-panel p-6 text-center shadow-soft">
      <h2 className="text-2xl/[30px] font-semibold tracking-[-.008em]">{title}</h2>
      <p className="max-w-[460px] text-text-secondary">{children}</p>
      {actions}
    </section>
  );
}
