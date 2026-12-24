import type { Metadata } from "next";
import { Blank } from "@/components/Blank";
import { PageTitle } from "@/components/PageFrame";

export const metadata: Metadata = { title: "Настройки" };

export default function SettingsPage() {
  return (
    <>
      <PageTitle>Настройки</PageTitle>
      <Blank title="Расписание недели">Здесь появятся часы для записи и ссылка для клиентов.</Blank>
    </>
  );
}
