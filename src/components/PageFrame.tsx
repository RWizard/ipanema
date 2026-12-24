import Link from "next/link";
import type { ReactNode } from "react";

export function Brand({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} aria-label="Ipanema, на главную" className="inline-flex min-h-control min-w-control flex-none items-center gap-2 text-lg/6 font-bold tracking-[-.02em]">
      <svg viewBox="0 0 28 28" aria-hidden="true" className="size-7 flex-none">
        <rect width="28" height="28" rx="8" className="fill-surface-accent" />
        <path d="M4 11c3.3-4 6.7-4 10 0s6.7 4 10 0M4 18c3.3-4 6.7-4 10 0s6.7 4 10 0" className="fill-none stroke-ink-950 stroke-[2.6]" strokeLinecap="round" />
      </svg>
      <span className="max-[385px]:in-[header]:hidden">Ipanema</span>
    </Link>
  );
}

type NavItem = { href: string; text: string; current?: boolean };
type Props = { home?: string; nav?: NavItem[]; end?: ReactNode; narrow?: boolean; bare?: boolean; children: ReactNode };

/** Каркас страницы: шапка с разделами и содержимое. С bare вместо шапки — только знак: так устроен вход. */
export function PageFrame({ home, nav = [], end, narrow, bare, children }: Props) {
  return (
    <>
      {!bare && <header className="sticky top-0 z-5 border-b border-border-default bg-surface-panel">
        <div className="mx-auto flex h-header-phone max-w-[1200px] items-center gap-2 pr-2 pl-4 tablet:h-header tablet:gap-6 tablet:px-6">
          <Brand href={home} />
          {nav.length > 0 && (
            <nav aria-label="Разделы" className="flex flex-none gap-1">
              {nav.map(({ href, text, current }) => (
                <Link key={href} href={href} aria-current={current ? "page" : undefined} className="flex min-h-control items-center rounded-md px-2.5 text-[13px]/[18px] font-semibold whitespace-nowrap text-text-secondary hover:text-text-primary aria-[current=page]:bg-surface-accent aria-[current=page]:text-text-primary tablet:px-4 tablet:text-sm/[18px]">{text}</Link>
              ))}
            </nav>
          )}
          <div className="ml-auto flex min-w-0 items-center gap-3">{end}</div>
        </div>
      </header>}
      <main className={`mx-auto px-4 pt-5 pb-8 tablet:px-6 tablet:pt-8 tablet:pb-10 ${narrow ? "max-w-[760px]" : "max-w-[1200px]"}`}>
        {bare && <div className="mb-6"><Brand href={home} /></div>}
        {children}
      </main>
    </>
  );
}

export function PageTitle({ children }: { children: ReactNode }) {
  return <h1 className="mb-5 text-[26px]/8 font-semibold tracking-[-.012em] tablet:text-[34px]/[42px]">{children}</h1>;
}
