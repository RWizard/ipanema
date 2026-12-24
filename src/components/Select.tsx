"use client";

import { useId, useState } from "react";
import { CONTROL, Field, LABEL } from "./Field";
import { Icon } from "./Icon";
import { Sheet } from "./Sheet";

export type Option = { value: string; label: string; hint?: string };
type Props = {
  label: string;
  /** Подпись — заголовок раздела, а не поля в форме. */
  heading?: boolean;
  value: string;
  options: Option[];
  onChange: (value: string) => void;
  searchLabel: string;
  searchHint?: string;
  /** Что сказать, когда поиск ничего не нашёл. */
  emptyText: string;
};

/** Выпадающий список с поиском: длинный справочник на телефоне родным списком не пролистать. */
export function Select({ label, heading, value, options, onChange, searchLabel, searchHint, emptyText }: Props) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const isCurrent = (option: Option) => option.value === value;
  const wanted = query.trim().toLowerCase();
  // Выбранное — первым: в длинном справочнике его иначе не найти.
  const found = [...options.filter(isCurrent), ...options.filter((option) => !isCurrent(option))].filter((option) => `${option.label} ${option.hint ?? ""}`.toLowerCase().includes(wanted));
  const show = () => { setQuery(""); setOpen(true); };
  const pick = (next: string) => { onChange(next); setOpen(false); };

  return (
    <div className="flex flex-col gap-2">
      {heading ? <h2 id={`${id}-label`} className="text-[17px]/6 font-semibold">{label}</h2> : <span id={`${id}-label`} className={LABEL}>{label}</span>}
      <button type="button" id={`${id}-value`} aria-haspopup="dialog" aria-labelledby={`${id}-label ${id}-value`} onClick={show} className={`${CONTROL} flex items-center justify-between gap-2`}>
        <span className="truncate">{options.find(isCurrent)?.label ?? value}</span>
        <Icon name="down" />
      </button>
      {open && (
        <Sheet title={label} onClose={() => setOpen(false)}>
          <Field label={searchLabel} placeholder={searchHint} value={query} onChange={(event) => setQuery(event.target.value)} />
          <div className="-mx-2 flex h-80 flex-col gap-0.5 overflow-auto">
            {found.map((option) => (
              <button key={option.value} type="button" aria-pressed={isCurrent(option)} onClick={() => pick(option.value)} className="flex min-h-13 flex-none flex-col justify-center rounded-md px-3 py-1 text-left hover:bg-surface-subtle aria-pressed:bg-surface-accent">
                <span>{option.label}</span>
                {option.hint && <span className="text-[13px]/[19px] text-text-secondary">{option.hint}</span>}
              </button>
            ))}
            {found.length === 0 && <p role="status" className="px-2 text-text-secondary">{emptyText}</p>}
          </div>
        </Sheet>
      )}
    </div>
  );
}
