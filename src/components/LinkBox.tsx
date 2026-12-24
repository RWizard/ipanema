"use client";

import { useEffect, useState } from "react";
import { Button } from "./Button";
import { Icon } from "./Icon";

const COPIED_MS = 1600;
const NOTES = { idle: "", copied: "Ссылка скопирована", failed: "Не удалось скопировать. Выделите ссылку и скопируйте вручную." };

/** Ссылка на календарь для клиентов с кнопкой копирования. */
export function LinkBox({ slug }: { slug: string }) {
  const [state, setState] = useState<keyof typeof NOTES>("idle");
  const { host, origin } = window.location;
  const url = `${origin}/${slug}`;

  useEffect(() => {
    if (state !== "copied") return;
    const timer = setTimeout(() => setState("idle"), COPIED_MS);
    return () => clearTimeout(timer);
  }, [state]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setState("copied");
    } catch {
      setState("failed");
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2 rounded-md border border-border-default bg-surface-canvas pl-4">
        <a href={url} target="_blank" rel="noopener" className="flex min-h-12 min-w-0 flex-1 items-center text-left text-[13px]/[18px] wrap-anywhere underline underline-offset-3">{host}/{slug}</a>
        <Button kind="plain" square aria-label="Скопировать ссылку" onClick={copy}><Icon name={state === "copied" ? "check" : "copy"} /></Button>
      </div>
      <p role="status" className={state === "failed" ? "text-[13px]/[19px] text-text-danger" : "sr-only"}>{NOTES[state]}</p>
    </div>
  );
}
