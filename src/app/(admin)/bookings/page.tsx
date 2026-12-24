import type { Metadata } from "next";
import { PageTitle } from "@/components/PageFrame";
import { NoBookings } from "./NoBookings";

export const metadata: Metadata = { title: "Записи" };

export default function BookingsPage() {
  return (
    <>
      <PageTitle>Записи</PageTitle>
      <NoBookings />
    </>
  );
}
