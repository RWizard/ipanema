"use client";

import { useCallback, useEffect, useState } from "react";
import type { MyBooking } from "@/booking";
import { Blank } from "@/components/Blank";
import { Button, ButtonLink } from "@/components/Button";
import { Icon } from "@/components/Icon";
import { Notice } from "@/components/Notice";
import { PageTitle } from "@/components/PageFrame";
import { Toast, type ToastText } from "@/components/Toast";
import { dayMonth, weekday } from "@/dates";
import type { Me } from "@/people";
import { DAYS, kindOf } from "@/schedule";
import { callApi, useCameFrom, useToken } from "@/session";
import { wallTime, zoneLabel } from "@/timeZone";
import { ClientFrame } from "../ClientFrame";
import { LoginForm } from "../LoginForm";
import { CancelSheet } from "./CancelSheet";

type Mine = { me: Me; bookings: MyBooking[] };
/** Ответ и чей он: после выхода и входа другого человека прежний не показывается. year — нынешний год на момент ответа. */
type Loaded = { token: string; mine: Mine | null; year: number; failed: boolean };

function useMine(token: string | null | undefined) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!token) return;
    let current = true;
    const load = async () => {
      const response = await callApi("/api/my/bookings");
      // Вход кончился: токен стёрт, и страница покажет форму входа.
      if (response.status === 401) return;
      if (!response.ok) throw new Error(`Ответ ${response.status}`);
      const mine: Mine = await response.json();
      if (current) setLoaded({ token, mine, year: new Date().getFullYear(), failed: false });
    };
    load().catch((error) => {
      console.error("Записи не загрузились:", error);
      // Уже показанный список при сбое повторного запроса остаётся на экране.
      if (current) setLoaded((last) => (last?.token === token && last.mine ? last : { token, mine: null, year: 0, failed: true }));
    });
    return () => { current = false; };
  }, [token, attempt]);

  const reload = () => {
    if (loaded?.failed) setLoaded(null);
    setAttempt((last) => last + 1);
  };
  /** Отменённое видно сразу, не дожидаясь нового списка. */
  const markCancelled = (id: string) => setLoaded((last) => last?.mine
    ? { ...last, mine: { ...last.mine, bookings: last.mine.bookings.map((booking) => (booking.id === id ? { ...booking, status: "cancelled" as const } : booking)) } }
    : last);
  return { loaded: loaded?.token === token ? loaded : null, reload, markCancelled };
}

function Badge({ look = "bg-surface-subtle", children }: { look?: string; children: React.ReactNode }) {
  return <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs/4 font-medium whitespace-nowrap ${look}`}>{children}</span>;
}

function Row({ booking, year, onCancel }: { booking: MyBooking; year: number; onCancel: () => void }) {
  const { date, time } = wallTime(new Date(booking.startsAt), booking.timeZone);
  const month = dayMonth(date).split(" ")[1];
  const cancelled = booking.status === "cancelled";
  const group = kindOf(booking.seats) === "group";
  return (
    <li className="grid grid-cols-[64px_1fr] items-center gap-4 rounded-lg border border-border-default bg-surface-panel p-4 tablet:grid-cols-[84px_1fr_auto] tablet:gap-5 tablet:p-5">
      <div className="rounded-md bg-surface-subtle p-2 text-center text-[13px]/[18px]">
        {DAYS[weekday(date)]}
        <b className="block text-[26px]/[30px]">{Number(date.slice(8))}</b>
        {month}
        {Number(date.slice(0, 4)) !== year && <span className="block">{date.slice(0, 4)}</span>}
      </div>
      <div className="min-w-0 wrap-anywhere">
        <p className={`text-[17px]/6 font-semibold ${cancelled ? "text-text-secondary line-through" : ""}`}>{time}</p>
        <p>{booking.title}{booking.adminName && `, ${booking.adminName}`}</p>
        <p className="text-[13px]/[19px] text-text-secondary">Время: {zoneLabel(booking.timeZone, new Date(booking.startsAt))}</p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <Badge look={group ? "bg-cell-group" : "bg-cell-solo"}><Icon name={group ? "people" : "person"} className="size-3.5" />{group ? "Групповая" : "Индивидуальная"}</Badge>
          {cancelled && <Badge>Отменена</Badge>}
          {booking.status === "past" && <Badge>Прошла</Badge>}
        </div>
      </div>
      <div className="col-span-full flex flex-wrap justify-end gap-2 *:flex-auto tablet:col-span-1 tablet:*:flex-none">
        <ButtonLink href={`/${booking.slug}`} kind="outline">Записаться ещё</ButtonLink>
        {booking.status === "upcoming" && <Button kind="secondary" onClick={onCancel}>Отменить</Button>}
      </div>
    </li>
  );
}

function List({ bookings, year, calendar, onCancel }: { bookings: MyBooking[]; year: number; calendar: string | null; onCancel: (booking: MyBooking) => void }) {
  const hint = calendar ? "Выберите время в календаре." : "Чтобы записаться, откройте ссылку, которую вам прислали.";
  const where = calendar ? <ButtonLink href={`/${calendar}`}>Открыть календарь</ButtonLink> : <ButtonLink href="/">На главную</ButtonLink>;
  if (bookings.length === 0) return <Blank title="Записей пока нет" actions={where}>{hint}</Blank>;

  const next = bookings.filter((booking) => booking.status === "upcoming");
  // Прошедшие и отменённые — от недавних к давним.
  const rest = bookings.filter((booking) => booking.status !== "upcoming").reverse();
  const rows = (list: MyBooking[]) => <ul className="flex flex-col gap-2">{list.map((booking) => <Row key={booking.id} booking={booking} year={year} onCancel={() => onCancel(booking)} />)}</ul>;
  const heading = "text-[17px]/6 font-semibold";
  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-2">
        <h2 className={heading}>Предстоящие</h2>
        {next.length > 0 ? rows(next) : <Notice action={where}><p>Предстоящих записей нет. {hint}</p></Notice>}
      </section>
      {rest.length > 0 && (
        <section className="flex flex-col gap-2">
          <h2 className={heading}>Прошедшие и отменённые</h2>
          {rows(rest)}
        </section>
      )}
    </div>
  );
}

/** «Мои записи»: все записи клиента у всех администраторов и их отмена. */
export function MyBookings() {
  const token = useToken();
  const calendar = useCameFrom();
  const { loaded, reload, markCancelled } = useMine(token);
  const [picked, setPicked] = useState<MyBooking | null>(null);
  const [toast, setToast] = useState<ToastText>(null);
  const hideToast = useCallback(() => setToast(null), []);
  // Вышел — окно отмены прежнего человека не остаётся.
  if (picked && token === null) setPicked(null);

  const bones = (
    <div role="status" aria-label="Загрузка" className="flex flex-col gap-2">
      {[0, 1, 2].map((row) => <div key={row} className="h-[120px] animate-pulse rounded-lg bg-surface-subtle" />)}
    </div>
  );
  return (
    <ClientFrame calendar={calendar} current="my" me={loaded?.mine?.me} narrow>
      <PageTitle>Мои записи</PageTitle>
      {token === null ? <LoginForm client />
        : loaded?.failed ? <Blank title="Не удалось загрузить" actions={<Button onClick={reload}>Повторить</Button>}>Ваши записи сейчас не открываются. Проверьте соединение и попробуйте ещё раз.</Blank>
        : loaded?.mine ? <List bookings={loaded.mine.bookings} year={loaded.year} calendar={calendar} onCancel={setPicked} />
        : bones}
      {picked && (
        <CancelSheet
          booking={picked}
          onClose={() => setPicked(null)}
          onCancelled={() => { markCancelled(picked.id); setPicked(null); setToast({ text: "Запись отменена, место свободно" }); reload(); }}
          onLate={reload}
        />
      )}
      <Toast toast={toast} onHide={hideToast} />
    </ClientFrame>
  );
}
