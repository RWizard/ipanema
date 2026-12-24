import type { Metadata } from "next";
import { Blank } from "@/components/Blank";
import { ButtonLink } from "@/components/Button";
import { PageTitle } from "@/components/PageFrame";

export const metadata: Metadata = { title: "Записи" };

export default function BookingsPage() {
  return (
    <>
      <PageTitle>Записи</PageTitle>
      <Blank title="Сначала настройте расписание" actions={<ButtonLink href="/settings">Перейти в настройки</ButtonLink>}>
        Отметьте часы, в которые принимаете, и получите ссылку для клиентов.
      </Blank>
    </>
  );
}
