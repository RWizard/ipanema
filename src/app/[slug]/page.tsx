import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { findBySlug } from "@/booking";
import { ClientCalendar } from "./ClientCalendar";

type Props = { params: Promise<{ slug: string }> };

const find = cache(findBySlug);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { title: (await find((await params).slug))?.title ?? "Календарь не найден" };
}

/** Ссылка администратора — вход клиента. */
export default async function CalendarPage({ params }: Props) {
  const { slug } = await params;
  if (!(await find(slug))) notFound();
  return <ClientCalendar key={slug} slug={slug} />;
}
