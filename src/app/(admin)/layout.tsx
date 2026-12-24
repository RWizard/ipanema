"use client";

import { usePathname, useRouter } from "next/navigation";
import { type ReactNode, useEffect, useState } from "react";
import type { AdminCalendar } from "@/auth/admin";
import { Blank } from "@/components/Blank";
import { Button } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { PageFrame } from "@/components/PageFrame";
import { callApi, setToken, useToken } from "@/session";

const SECTIONS = [{ href: "/bookings", text: "Записи" }, { href: "/settings", text: "Настройки" }];

/** Кабинет администратора. Кто вошёл, знает только браузер: без токена и по ответу 401 он ведёт на вход. */
export default function AdminLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const token = useToken();
  useEffect(() => { if (token === null) router.replace("/"); }, [token, router]);
  // Ключ — токен: если в другой вкладке вошёл другой человек, от прежнего на экране ничего не остаётся.
  return token ? <Cabinet key={token}>{children}</Cabinet> : null;
}

function Cabinet({ children }: { children: ReactNode }) {
  const path = usePathname();
  const [calendar, setCalendar] = useState<Omit<AdminCalendar, "id"> | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    const load = async () => {
      const response = await callApi("/api/calendar");
      if (response.status === 401) return;
      if (!response.ok) throw new Error(`Ответ ${response.status}`);
      const loaded = await response.json();
      if (current) setCalendar(loaded);
    };
    load().catch(() => { if (current) setFailed(true); });
    return () => { current = false; };
  }, [attempt]);

  const retry = () => { setFailed(false); setAttempt(attempt + 1); };
  return (
    <PageFrame
      home="/bookings"
      nav={SECTIONS.map((section) => ({ ...section, current: path === section.href }))}
      end={
        <>
          {calendar && <span className="hidden truncate text-[13px]/[19px] text-text-secondary tablet:block">{calendar.businessName ?? `${calendar.admin.firstName} ${calendar.admin.lastName}`}</span>}
          <Button kind="plain" aria-label="Выйти" onClick={() => setToken(null)}><Icon name="out" /><span className="hidden tablet:inline">Выйти</span></Button>
        </>
      }
    >
      {calendar ? children
        : failed ? <Blank title="Не удалось загрузить" actions={<Button onClick={retry}>Повторить</Button>}>Кабинет сейчас не открывается. Проверьте соединение и попробуйте ещё раз.</Blank>
        : <p role="status" className="text-text-secondary">Загрузка…</p>}
    </PageFrame>
  );
}
