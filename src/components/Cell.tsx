import type { ComponentProps, ReactNode } from "react";
import { Icon, type IconName } from "./Icon";

const LOOKS = {
  solo: "border-transparent bg-cell-solo",
  group: "border-transparent bg-cell-group",
  full: "border-2 border-ink-950 bg-cell-group",
  free: "border-gray-400 bg-paper-0 text-text-secondary",
  busy: "border-transparent bg-cell-busy text-ink-700",
  mine: "border-transparent bg-cell-mine text-paper-0",
  off: "border-transparent bg-[repeating-linear-gradient(135deg,var(--color-paper-50)_0_5px,var(--color-paper-100)_5px_7px)]",
};

/** Выделенная ячейка — с тёмной рамкой и белой полосой внутри; под курсором клавиатуры рамка цвета курсора, полоса остаётся. */
const SELECTABLE =
  "hover:border-border-strong focus-visible:z-1 focus-visible:outline-3 focus-visible:outline-offset-0 aria-pressed:shadow-[inset_0_0_0_5px_var(--color-paper-0)] aria-pressed:not-focus-visible:outline-3 aria-pressed:not-focus-visible:-outline-offset-3 aria-pressed:not-focus-visible:outline-ink-950";

type Props = {
  look: keyof typeof LOOKS;
  icon?: IconName;
  text?: string;
  /** Короткая подпись для телефона. */
  short?: string | number;
  /** Полное имя для чтения вслух. */
  label: string;
  /** Доля занятых мест от 0 до 1. Полоска видна, только когда занята часть. */
  level?: number;
  past?: boolean;
  /** Есть — ячейку можно выбрать. */
  button?: Omit<ComponentProps<"button">, "className" | "children" | "type" | "aria-label">;
};

/** Ячейка шахматки. Состояние видно по значку и подписи, а не только по цвету. */
export function Cell({ look, icon, text, short, label, level, past, button }: Props) {
  const className = `relative flex size-full flex-col items-center justify-center gap-px overflow-hidden rounded-sm border px-0 py-0.5 text-center text-xs/[15px] font-semibold tablet:flex-row tablet:gap-[5px] tablet:px-1 ${LOOKS[look]} ${past ? "opacity-50" : ""}`;
  const content: ReactNode = (
    <>
      {icon && <Icon name={icon} className="size-4" />}
      {text !== undefined && <span aria-hidden="true" className="hidden overflow-hidden text-ellipsis tablet:block">{text}</span>}
      {short !== undefined && <span aria-hidden="true" className="tablet:hidden">{short}</span>}
      {level !== undefined && level > 0 && level < 1 && (
        <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[5px] bg-paper-0"><span className="block h-full bg-ink-950" style={{ width: `${level * 100}%` }} /></span>
      )}
    </>
  );
  if (button) return <button {...button} type="button" aria-label={label} className={`${className} ${SELECTABLE}`}>{content}</button>;
  return <span className={className}>{content}<span className="sr-only">{label}</span></span>;
}
