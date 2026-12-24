"use client";

import { usePathname, useRouter } from "next/navigation";
import { type ReactNode, useCallback, useEffect, useState } from "react";
import { Blank } from "@/components/Blank";
import { Button } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { PageFrame } from "@/components/PageFrame";
import { Toast, type ToastText } from "@/components/Toast";
import { personIn, setToken, useToken } from "@/session";
import { CabinetContext, useCalendar, useSettings } from "./cabinet";
import { LeaveSheet } from "./LeaveSheet";

const SETTINGS = "/settings";
const SECTIONS = [{ href: "/bookings", text: "Записи" }, { href: SETTINGS, text: "Настройки" }];

/** Кабинет администратора. Кто вошёл, знает только браузер: без токена и по ответу 401 он ведёт на вход. */
export default function AdminLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const token = useToken();
  useEffect(() => { if (token === null) router.replace("/"); }, [token, router]);
  // Ключ — токен: если в другой вкладке вошёл другой человек, от прежнего на экране ничего не остаётся.
  return token ? <Cabinet key={token} person={personIn(token)}>{children}</Cabinet> : null;
}

function Cabinet({ person, children }: { person: string; children: ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const { calendar, setCalendar, failed, retry } = useCalendar();
  const { discard, ...settings } = useSettings(person, calendar, setCalendar);
  const [exiting, setExiting] = useState(false);
  const [toast, setToast] = useState<ToastText>(null);
  const hideToast = useCallback(() => setToast(null), []);

  // Выход ждёт, пока несохранённого не останется: его сохранили или от него отказались.
  useEffect(() => { if (exiting && !settings.dirty) setToken(null); }, [exiting, settings.dirty]);

  const save = async () => {
    const isFirst = calendar?.slug === null;
    if (!(await settings.save())) return;
    setToast({ text: isFirst ? "Сохранено. Ссылка для клиентов готова" : "Сохранено" });
    // Ссылка появляется вверху страницы.
    if (isFirst) window.scrollTo({ top: 0 });
  };
  const stay = () => { setExiting(false); if (path !== SETTINGS) router.push(SETTINGS); };
  // Спрашиваем уже в другом разделе: так вопрос одинаково ловит и меню, и кнопку «Назад» браузера.
  const leaving = settings.dirty && (exiting || path !== SETTINGS);

  return (
    <PageFrame
      home="/bookings"
      nav={SECTIONS.map((section) => ({ ...section, current: path === section.href }))}
      end={
        <>
          {calendar && <span className="hidden truncate text-[13px]/[19px] text-text-secondary tablet:block">{calendar.businessName ?? `${calendar.admin.firstName} ${calendar.admin.lastName}`}</span>}
          <Button kind="plain" aria-label="Выйти" onClick={() => setExiting(true)}><Icon name="out" /><span className="hidden tablet:inline">Выйти</span></Button>
        </>
      }
    >
      {calendar ? <CabinetContext value={{ calendar, ...settings, save }}>{children}</CabinetContext>
        : failed ? <Blank title="Не удалось загрузить" actions={<Button onClick={retry}>Повторить</Button>}>Кабинет сейчас не открывается. Проверьте соединение и попробуйте ещё раз.</Blank>
        : <p role="status" className="text-text-secondary">Загрузка…</p>}
      {leaving && <LeaveSheet status={settings.status} onSave={save} onDrop={discard} onStay={stay} />}
      <Toast toast={toast} onHide={hideToast} />
    </PageFrame>
  );
}
