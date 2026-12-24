"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/Button";
import { LinkBox } from "@/components/LinkBox";
import { Select } from "@/components/Select";
import { zoneOptions } from "@/timeZone";
import { useCabinet } from "../cabinet";
import { ScheduleEditor } from "./ScheduleEditor";
import { useSelection } from "./useSelection";
import { WebhookPanel } from "./WebhookPanel";

const PANEL = "flex flex-col gap-4 rounded-xl border border-border-default bg-surface-panel p-6 shadow-soft";

export function SettingsScreen() {
  const { calendar, settings, dirty, status, change, save } = useCabinet();
  const [zones] = useState(() => zoneOptions(settings.timeZone));
  const editor = useRef<HTMLDivElement>(null);
  const selection = useSelection(editor);
  const saving = status === "saving";

  const submit = () => {
    if (selection.range) selection.clear();
    void save();
  };

  return (
    <>
      <div className="grid gap-6 desktop:grid-cols-[minmax(0,1fr)_340px] desktop:grid-rows-[auto_1fr]">
        <div className="grid content-start gap-4 tablet:grid-cols-2 desktop:col-start-2 desktop:row-start-1 desktop:grid-cols-1">
          <section className={PANEL}>
            <h2 className="text-[17px]/6 font-semibold">Ссылка для клиентов</h2>
            {calendar.slug ? <LinkBox slug={calendar.slug} /> : <p className="text-[13px]/[19px] text-text-secondary">Появится, когда вы отметите часы и сохраните расписание.</p>}
          </section>
          <div className={PANEL}>
            <Select
              label="Часовой пояс"
              heading
              value={settings.timeZone}
              options={zones}
              onChange={(timeZone) => change(() => ({ timeZone }))}
              searchLabel="Город, страна или смещение"
              searchHint="Москва или UTC+3"
              emptyText="Такого пояса нет в справочнике. Попробуйте название страны или смещение, например UTC+3."
            />
          </div>
        </div>
        <div className="min-w-0 desktop:col-start-1 desktop:row-span-2 desktop:row-start-1">
          <ScheduleEditor editor={editor} selection={selection} onSave={dirty && !saving ? submit : undefined} />
        </div>
        <div className="min-w-0 self-start desktop:col-start-2 desktop:row-start-2">
          <WebhookPanel />
        </div>
      </div>
      {/* Сохранение всегда под рукой: пока есть выделение, кнопка стоит в его панели, иначе — внизу экрана. */}
      {dirty && !selection.range && (
        <div className="sticky bottom-3 z-4 mt-6 flex items-center justify-between gap-3 rounded-lg bg-surface-inverse py-2 pr-2 pl-5 text-sm/5 font-semibold text-text-inverse shadow-raised">
          <span role="status">{status === "failed" ? "Не удалось сохранить, изменения остались на экране" : saving ? "" : "Есть несохранённые изменения"}</span>
          <Button kind="accent" disabled={saving} onClick={submit}>{saving ? "Сохраняем…" : status === "failed" ? "Повторить" : "Сохранить"}</Button>
        </div>
      )}
    </>
  );
}
