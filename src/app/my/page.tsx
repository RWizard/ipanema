import type { Metadata } from "next";
import { MyBookings } from "./MyBookings";

export const metadata: Metadata = { title: "Мои записи" };

export default function MyBookingsPage() {
  return <MyBookings />;
}
