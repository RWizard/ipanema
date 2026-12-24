import type { Metadata } from "next";
import { Suspense } from "react";
import { BookingsScreen } from "./BookingsScreen";

export const metadata: Metadata = { title: "Записи" };

export default function BookingsPage() {
  // Адрес с видом и неделей читается только в браузере.
  return <Suspense><BookingsScreen /></Suspense>;
}
