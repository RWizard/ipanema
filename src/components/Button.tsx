import Link from "next/link";
import type { ComponentProps } from "react";

const KINDS = {
  primary: "border-transparent bg-action-primary text-text-inverse not-disabled:hover:bg-action-primary-hover",
  secondary: "border-transparent bg-action-secondary not-disabled:hover:border-border-strong",
  outline: "border-border-strong not-disabled:hover:bg-action-secondary",
  danger: "border-transparent bg-action-danger text-ink-950",
  accent: "border-transparent bg-surface-accent text-ink-950",
  plain: "border-transparent",
  /** На тёмной панели. */
  inverse: "border-transparent not-disabled:hover:bg-ink-700",
};

type Look = {
  kind?: keyof typeof KINDS;
  /** Во всю ширину. */
  block?: boolean;
  /** Квадратная кнопка со значком; имя задаётся через aria-label. */
  square?: boolean;
};

const look = ({ kind = "primary", block, square }: Look) =>
  `inline-flex min-h-control items-center justify-center gap-2 rounded-md border text-sm/[18px] font-semibold transition-colors duration-150 disabled:opacity-45 ${KINDS[kind]} ${square ? "w-control flex-none" : `px-5 py-2 ${block ? "w-full" : ""}`}`;

export function Button({ kind, block, square, type = "button", ...props }: Omit<ComponentProps<"button">, "className"> & Look) {
  return <button type={type} className={look({ kind, block, square })} {...props} />;
}

/** Переход на другую страницу, который выглядит кнопкой. */
export function ButtonLink({ kind, block, square, ...props }: Omit<ComponentProps<typeof Link>, "className"> & Look) {
  return <Link className={look({ kind, block, square })} {...props} />;
}
