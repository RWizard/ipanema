import type { ComponentProps } from "react";

const KINDS = {
  primary: "border-transparent bg-action-primary text-text-inverse enabled:hover:bg-action-primary-hover",
  secondary: "border-transparent bg-action-secondary enabled:hover:border-border-strong",
  outline: "border-border-strong enabled:hover:bg-action-secondary",
  danger: "border-transparent bg-action-danger text-ink-950",
  accent: "border-transparent bg-surface-accent text-ink-950",
  plain: "border-transparent",
};

type Props = Omit<ComponentProps<"button">, "className"> & {
  kind?: keyof typeof KINDS;
  /** Во всю ширину. */
  block?: boolean;
  /** Квадратная кнопка со значком; имя задаётся через aria-label. */
  square?: boolean;
};

export function Button({ kind = "primary", block, square, type = "button", ...props }: Props) {
  const size = square ? "w-control flex-none" : `px-5 py-2 ${block ? "w-full" : ""}`;
  return (
    <button
      type={type}
      className={`inline-flex min-h-control items-center justify-center gap-2 rounded-md border text-sm/[18px] font-semibold transition-colors duration-150 disabled:opacity-45 ${KINDS[kind]} ${size}`}
      {...props}
    />
  );
}
