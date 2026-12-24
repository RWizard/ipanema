import type { Metadata } from "next";
import { PageTitle } from "@/components/PageFrame";
import { SettingsScreen } from "./SettingsScreen";

export const metadata: Metadata = { title: "Настройки" };

export default function SettingsPage() {
  return (
    <>
      <PageTitle>Настройки</PageTitle>
      <SettingsScreen />
    </>
  );
}
