"use client";

import { useRouter } from "next/navigation";
import { type ReactNode, useState } from "react";
import type { Week } from "@/booking";
import { Blank } from "@/components/Blank";
import { Button, ButtonLink } from "@/components/Button";
import { Cell } from "@/components/Cell";
import { PageFrame, PageTitle } from "@/components/PageFrame";
import { Legend, WeekGrid } from "@/components/WeekGrid";
import { WeekNav } from "@/components/WeekNav";
import { addDays, dayMonth, noon, weekStart } from "@/dates";
import { DAYS, DAYS_LONG, hoursLabel, kindOf, seatsLabel } from "@/schedule";
import { useToken } from "@/session";
import { zoneLabel } from "@/timeZone";
import { BookSheet, type BookingTime, EMPTY_FORM } from "./BookSheet";
import { useWeek } from "./useWeek";

const LEGEND = [
  { cell: <Cell look="solo" icon="person" label="" />, text: "Индивидуальная, свободно" },
  { cell: <Cell look="group" icon="people" short="8" label="" />, text: "Групповая и число мест" },
  { cell: <Cell look="group" icon="people" short="5" level={0.4} label="" />, text: "Часть мест занята" },
  { cell: <Cell look="busy" icon="x" label="" />, text: "Занято" },
  { cell: <Cell look="off" label="" />, text: "Недоступно" },
];

function Notice({ children, action }: { children: ReactNode; action: ReactNode }) {
  return <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-sky-300 px-6 py-4">{children}{action}</div>;
}

/** Ячейка календаря глазами клиента. */
function TimeCell({ state, name, onPick, onMine }: { state: Week["cells"][number][number]; name: string; onPick: () => void; onMine: () => void }) {
  if (!state) return <Cell look="off" label="Недоступно" />;
  const { seats, left, mine } = state;
  if (mine) return <Cell look="mine" icon="check" text="Вы записаны" short="Вы" label={`${name}: вы записаны`} button={{ onClick: onMine }} />;
  const group = kindOf(seats) === "group";
  if (left === 0) return group ? <Cell look="busy" icon="people" text="Мест нет" short="0" label="Мест нет" /> : <Cell look="busy" icon="x" text="Занято" label="Занято" />;
  if (!group) return <Cell look="solo" icon="person" text="Свободно" label={`${name}: свободно, индивидуальная`} button={{ onClick: onPick }} />;
  return <Cell look="group" icon="people" text={seatsLabel(left)} short={left} level={(seats - left) / seats} label={`${name}: групповая, свободно ${seatsLabel(left)}`} button={{ onClick: onPick }} />;
}

export function ClientCalendar({ slug }: { slug: string }) {
  const router = useRouter();
  const token = useToken();
  const [asked, setAsked] = useState<string | null>(null);
  const { week, fresh, failed, reload } = useWeek(slug, asked, token);
  const [picked, setPicked] = useState<BookingTime | null>(null);
  // Имя и номер переживают закрытие окна: не вышло с одним временем — для другого их не набирают заново.
  const [form, setForm] = useState(EMPTY_FORM);

  const failure = <Blank title="Не удалось загрузить" actions={<Button onClick={reload}>Повторить</Button>}>Часы для записи сейчас не открываются. Проверьте соединение и попробуйте ещё раз.</Blank>;
  const bones = (
    <div role="status" aria-label="Загрузка">
      <WeekGrid label="Загрузка" hours={[9, 17]} cell={() => <span className="block size-full animate-pulse rounded-sm bg-surface-subtle" />} />
    </div>
  );
  if (!week) return <PageFrame home={`/${slug}`}>{failed ? failure : bones}</PageFrame>;

  const monday = fresh ? week.week : (asked ?? week.week);
  const thisWeek = weekStart(week.today);
  const free = week.cells.some((day) => day.some((cell) => cell && cell.left > 0));
  const head = (day: number) => {
    const date = addDays(monday, day);
    return <>{DAYS[day]}<b className={`mx-auto block w-8 rounded-full text-[17px]/[26px] ${date === week.today ? "bg-ink-950 text-paper-0" : ""}`}>{Number(date.slice(8))}</b></>;
  };
  const cell = (day: number, hour: number) => {
    if (!fresh) return null;
    const date = addDays(week.week, day);
    return <TimeCell state={week.cells[day]![hour]!} name={`${DAYS_LONG[day]}, ${dayMonth(date)}, ${hoursLabel(hour)}`} onPick={() => setPicked({ date, hour })} onMine={() => router.push("/my")} />;
  };

  return (
    <PageFrame home={`/${slug}`}>
      <div className="flex flex-col gap-4">
        <div>
          <PageTitle>{week.title}</PageTitle>
          <p className="-mt-4 text-text-secondary">{week.adminName && `${week.adminName}. `}Выберите время, запись длится час.</p>
        </div>
        {week.own && <Notice action={<ButtonLink href="/settings" kind="secondary">Вернуться в настройки</ButtonLink>}><p>Так ваш календарь видят клиенты.</p></Notice>}
        <div className="flex flex-col gap-2 tablet:flex-row tablet:items-center tablet:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <WeekNav monday={monday} min={thisWeek} onChange={setAsked} />
            {monday !== thisWeek && <Button kind="secondary" onClick={() => setAsked(null)}>Эта неделя</Button>}
          </div>
          <p className="text-[13px]/[19px] text-text-secondary">Время: {zoneLabel(week.timeZone, noon(monday))}</p>
        </div>
        {failed ? failure : !week.hours ? (
          <Blank title="Пока нет времени для записи" actions={<div className="flex flex-wrap justify-center gap-2"><Button onClick={reload}>Обновить</Button><ButtonLink href="/my" kind="secondary">Мои записи</ButtonLink></div>}>
            Расписание ещё не заполнено. Загляните позже или спросите того, кто прислал ссылку.
          </Blank>
        ) : (
          <>
            {fresh && !free && (
              <Notice action={<Button onClick={() => setAsked(addDays(monday, 7))}>Следующая неделя</Button>}>
                <div><p className="font-semibold">На этой неделе свободных мест нет</p><p className="text-[13px]/[19px]">Посмотрите следующую неделю.</p></div>
              </Notice>
            )}
            <WeekGrid label="Время для записи" hours={week.hours} head={head} cell={cell}>
              <Legend items={LEGEND} />
            </WeekGrid>
          </>
        )}
      </div>
      {picked && <BookSheet slug={slug} week={week} time={picked} form={form} onForm={setForm} onAnswer={reload} onClose={() => setPicked(null)} />}
    </PageFrame>
  );
}
