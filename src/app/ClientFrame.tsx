"use client";

import { useRouter } from "next/navigation";
import { type ReactNode, useState } from "react";
import { Account } from "@/components/Account";
import { Button } from "@/components/Button";
import { PageFrame } from "@/components/PageFrame";
import type { Me } from "@/people";
import { setToken, useToken } from "@/session";
import { LoginForm } from "./LoginForm";

type Props = {
  /** Ссылка календаря, с которого пришёл клиент; null — пришёл не с календаря. */
  calendar: string | null;
  current: "calendar" | "my";
  me?: Me | null;
  narrow?: boolean;
  children: ReactNode;
};

/** Страница клиента: его разделы, вход и выход. На «Моих записях» форма входа стоит на самой странице. */
export function ClientFrame({ calendar, current, me, narrow, children }: Props) {
  const token = useToken();
  const router = useRouter();
  const [asking, setAsking] = useState(false);
  // Вошёл — окно больше не нужно и после выхода само не всплывёт.
  if (asking && token) setAsking(false);

  const came = calendar && `/${calendar}`;
  // Знак ведёт администратора в его кабинет, остальных — на календарь, с которого пришли.
  const home = token && me?.isAdmin ? "/bookings" : came || "/";
  const logout = () => {
    setToken(null);
    // С «Моих записей» вышедший возвращается на календарь: там ему есть что делать без входа.
    if (current === "my" && came) router.push(came);
  };
  const nav = [
    ...(came ? [{ href: came, text: "Календарь", current: current === "calendar" }] : []),
    ...(token || current === "my" ? [{ href: "/my", text: "Мои записи", current: current === "my" }] : []),
  ];
  const end = token ? <Account name={me ? `${me.firstName} ${me.lastName}` : undefined} onLogout={logout} />
    : token === null && current === "calendar" && <Button kind="secondary" onClick={() => setAsking(true)}>Войти</Button>;

  return (
    <PageFrame home={home} nav={nav} end={end} narrow={narrow}>
      {children}
      {asking && !token && <LoginForm client onClose={() => setAsking(false)} />}
    </PageFrame>
  );
}
