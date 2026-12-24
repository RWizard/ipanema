import type { Metadata } from "next";
import { Blank } from "@/components/Blank";
import { PageFrame, PageTitle } from "@/components/PageFrame";

export const metadata: Metadata = { title: "Мои записи" };

export default function MyBookingsPage() {
  return (
    <PageFrame narrow>
      <PageTitle>Мои записи</PageTitle>
      <Blank title="Раздел готовится">Здесь будет список ваших записей.</Blank>
    </PageFrame>
  );
}
