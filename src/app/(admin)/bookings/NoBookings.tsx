"use client";

import { Blank } from "@/components/Blank";
import { ButtonLink } from "@/components/Button";
import { LinkBox } from "@/components/LinkBox";
import { useCabinet } from "../cabinet";

export function NoBookings() {
  const { slug } = useCabinet().calendar;
  if (slug) return <Blank title="Записей пока нет" actions={<LinkBox slug={slug} />}>Отправьте клиентам ссылку на календарь.</Blank>;
  return <NoSchedule />;
}

export function NoSchedule() {
  return (
    <Blank title="Сначала настройте расписание" actions={<ButtonLink href="/settings">Перейти в настройки</ButtonLink>}>
      Отметьте часы, в которые принимаете, и получите ссылку для клиентов.
    </Blank>
  );
}
