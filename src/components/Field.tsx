import { type ComponentProps, useId } from "react";
import { Icon } from "./Icon";

export const LABEL = "text-[13px]/[18px] font-semibold text-text-secondary";
export const CONTROL =
  "h-control w-full rounded-md border border-paper-200 bg-surface-panel px-4 text-left text-base placeholder:text-text-secondary focus:outline-2 focus:-outline-offset-1 focus:outline-border-accent aria-invalid:border-border-danger";

type Props = Omit<ComponentProps<"input">, "className" | "id"> & {
  label: string;
  error?: string;
  /** Крупные цифры с разрядкой — для кода подтверждения. */
  code?: boolean;
};

export function Field({ label, error, code, autoComplete = "off", ...props }: Props) {
  const id = useId();
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className={LABEL}>{label}</label>
      <input {...props} id={id} autoComplete={autoComplete} className={`${CONTROL} ${code ? "text-xl font-semibold tracking-[.5em]" : ""}`} aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : undefined} />
      {error && (
        <p id={`${id}-error`} className="flex gap-1 text-[13px]/[19px] text-text-danger"><Icon name="alert" className="h-[19px] w-4" /><span>{error}</span></p>
      )}
    </div>
  );
}
