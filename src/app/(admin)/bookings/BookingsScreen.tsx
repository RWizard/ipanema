"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useState } from "react";
import type { AdminBooking, AdminWeek } from "@/adminBookings";
import { Blank } from "@/components/Blank";
import { Button, ButtonLink } from "@/components/Button";
import { Cell } from "@/components/Cell";
import { LinkBox } from "@/components/LinkBox";
import { Notice } from "@/components/Notice";
import { PageTitle } from "@/components/PageFrame";
import { Toast, type ToastText } from "@/components/Toast";
import { dateHead, GridBones, Legend, WeekGrid } from "@/components/WeekGrid";
import { WeekNav } from "@/components/WeekNav";
import { addDays, dayMonth, noon, weekStart } from "@/dates";
import { DAYS_LONG, hoursLabel } from "@/schedule";
import { dateIn, zoneLabel } from "@/timeZone";
import { useCabinet } from "../cabinet";
import { BookingList } from "./BookingList";
import { CancelSheet, CellSheet, type Picked } from "./BookingSheet";
import { NoBookings, NoSchedule } from "./NoBookings";
import { useBookings } from "./useBookings";
import { cellView } from "./view";

const LEGEND = [
  { cell: <Cell look="free" icon="person" label="" />, text: "Свободно" },
  { cell: <Cell look="solo" icon="check" label="" />, text: "Индивидуальная, занято" },
  { cell: <Cell look="group" icon="people" level={0.4} label="" />, text: "Групповая, есть места" },
  { cell: <Cell look="full" icon="people" label="" />, text: "Групповая, мест нет" },
  { cell: <Cell look="off" label="" />, text: "Недоступно" },
];
const VIEWS = [{ id: "grid", text: "Шахматка" }, { id: "list", text: "Список" }] as const;

function ViewTabs({ view, onView }: { view: string; onView: (view: string) => void }) {
  return (
    <div role="group" aria-label="Вид" className="mb-5 flex w-full gap-1 rounded-lg bg-surface-subtle p-1 tablet:w-auto">
      {VIEWS.map(({ id, text }) => (
        <button key={id} type="button" aria-pressed={view === id} onClick={() => onView(id)} className="min-h-control flex-1 rounded-md px-4 text-[13px]/[18px] font-semibold text-text-secondary aria-pressed:bg-surface-panel aria-pressed:text-text-primary aria-pressed:shadow-soft">{text}</button>
      ))}
    </div>
  );
}

export function BookingsScreen() {
  const { slug, timeZone } = useCabinet().calendar;
  // Ссылка заводится вместе с поясом.
  return slug ? <Bookings slug={slug} timeZone={timeZone!} /> : <><PageTitle>Записи</PageTitle><NoBookings /></>;
}

/** Записи недели. Вид и неделя живут в адресе страницы: ссылка и перезагрузка открывают то же самое. */
function Bookings({ slug, timeZone }: { slug: string; timeZone: string }) {
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  const view = params.get("view") === "list" ? "list" : "grid";
  const asked = params.get("week");
  const { week, fresh, failed, reload, markCancelled } = useBookings(asked);
  const [picked, setPicked] = useState<Picked | null>(null);
  const [cancelling, setCancelling] = useState<AdminBooking | null>(null);
  const [toast, setToast] = useState<ToastText>(null);
  const hideToast = useCallback(() => setToast(null), []);

  const open = (nextView: string, nextWeek: string | null) => {
    const query = new URLSearchParams({ ...(nextView === "list" && { view: "list" }), ...(nextWeek && { week: nextWeek }) }).toString();
    router.replace(query ? `${path}?${query}` : path, { scroll: false });
  };

  const title = (
    <div className="flex flex-wrap items-center justify-between gap-x-4">
      <PageTitle>Записи</PageTitle>
      <ViewTabs view={view} onView={(id) => open(id, asked)} />
    </div>
  );
  const failure = <Blank title="Не удалось загрузить" actions={<Button onClick={reload}>Повторить</Button>}>Записи сейчас не открываются. Проверьте соединение и попробуйте ещё раз.</Blank>;

  // Пока новая неделя не пришла, листалка уже показывает ту, что просят.
  const today = week?.today ?? dateIn(timeZone, new Date());
  const monday = week && fresh ? week.week : weekStart(asked && !Number.isNaN(Date.parse(asked)) ? asked : today);
  const thisWeek = weekStart(today);

  return (
    <>
      {title}
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-2 tablet:flex-row tablet:items-center tablet:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <WeekNav monday={monday} onChange={(next) => open(view, next)} />
            {monday !== thisWeek && <Button kind="secondary" onClick={() => open(view, null)}>Эта неделя</Button>}
          </div>
          <p className="text-[13px]/[19px] text-text-secondary">Время: {zoneLabel(timeZone, noon(monday))}</p>
        </div>
        {failed ? failure : !week || !fresh ? (view === "list" ? <ListBones /> : <GridBones />) : !week.hours && !week.any ? <NoSchedule /> : view === "list"
          ? <ListView slug={slug} week={week} onCancel={setCancelling} onNext={() => open(view, addDays(monday, 7))} />
          : <GridView slug={slug} week={week} onPick={setPicked} onList={() => open("list", asked)} />}
      </div>
      {week && cancelling ? (
        <CancelSheet key={cancelling.id} booking={cancelling} timeZone={week.timeZone} onClose={() => setCancelling(null)} onDone={(cancelled) => {
          setCancelling(null);
          if (cancelled) {
            markCancelled(cancelling.id);
            setToast({ text: "Запись отменена, место свободно" });
          }
          reload();
        }} />
      ) : week && picked && fresh && <CellSheet week={week} picked={picked} onCancel={setCancelling} onClose={() => setPicked(null)} />}
      <Toast toast={toast} onHide={hideToast} />
    </>
  );
}

function ListBones() {
  return (
    <div role="status" aria-label="Загрузка" className="flex flex-col gap-4">
      {Array.from({ length: 5 }, (_, row) => <div key={row} className="h-[84px] animate-pulse rounded-lg bg-surface-subtle" />)}
    </div>
  );
}

function ListView({ slug, week, onCancel, onNext }: { slug: string; week: AdminWeek; onCancel: (booking: AdminBooking) => void; onNext: () => void }) {
  if (!week.any) return <NoBookings />;
  const list = week.bookings.filter(({ date }) => weekStart(date) === week.week);
  if (list.length > 0) return <BookingList week={week} list={list} onCancel={onCancel} />;
  return (
    <Blank title="На этой неделе записей нет" actions={<><Button onClick={onNext}>Следующая неделя</Button><LinkBox slug={slug} /></>}>
      Посмотрите соседние недели или отправьте клиентам ссылку.
    </Blank>
  );
}

function GridView({ slug, week, onPick, onList }: { slug: string; week: AdminWeek; onPick: (picked: Picked) => void; onList: () => void }) {
  return (
    <>
      {!week.any && (
        <Notice action={<LinkBox slug={slug} />}>
          <div><p className="font-semibold">Записей пока нет</p><p className="text-[13px]/[19px]">Отправьте клиентам ссылку на календарь.</p></div>
        </Notice>
      )}
      <Grid week={week} onPick={onPick} onList={onList} />
    </>
  );
}

function Grid({ week, onPick, onList }: { week: AdminWeek; onPick: (picked: Picked) => void; onList: () => void }) {
  if (!week.hours) {
    return (
      <Blank title="В расписании нет часов" actions={<div className="flex flex-wrap justify-center gap-2"><Button onClick={onList}>Открыть список</Button><ButtonLink href="/settings" kind="secondary">Настройки</ButtonLink></div>}>
        Прежние записи видны в списке.
      </Blank>
    );
  }
  const cell = (day: number, hour: number) => {
    const { seats, past, ids } = week.cells[day]![hour]!;
    const shown = cellView(seats, week.bookings.filter(({ id }) => ids.includes(id)));
    if (shown.look === "off") return <Cell look="off" label="Недоступно" />;
    const name = `${DAYS_LONG[day]}, ${dayMonth(addDays(week.week, day))}, ${hoursLabel(hour)}`;
    return <Cell {...shown} past={past} label={`${name}: ${shown.label}`} button={{ onClick: () => onPick({ day, hour }) }} />;
  };
  return (
    <WeekGrid label="Записи недели" hours={week.hours} head={dateHead(week.week, week.today)} cell={cell}>
      <Legend items={LEGEND} />
    </WeekGrid>
  );
}
