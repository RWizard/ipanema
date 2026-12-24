const PATHS = {
  person: <><circle cx="12" cy="8" r="4" /><path d="M4 21c.6-4.4 3.6-7 8-7s7.4 2.6 8 7" /></>,
  people: <><circle cx="9" cy="8" r="3.5" /><path d="M2 20c.5-4 3-6.2 7-6.2S15.5 16 16 20" /><path d="M16 4.8a3.5 3.5 0 0 1 0 6.4M18 14.3c2.3.8 3.7 2.7 4 5.7" /></>,
  x: <path d="M6 6l12 12M18 6L6 18" />,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  down: <path d="M6 9l6 6 6-6" />,
  out: <path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4M15 8l4 4-4 4M19 12H9" />,
  copy: <><rect x="9" y="9" width="11" height="11" rx="2.5" /><path d="M15 5.5A2.5 2.5 0 0 0 12.5 4h-6A2.5 2.5 0 0 0 4 6.5v6A2.5 2.5 0 0 0 5.5 15" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  left: <path d="M15 5l-7 7 7 7" />,
  right: <path d="M9 5l7 7-7 7" />,
  minus: <path d="M5 12h14" />,
  phone: <><rect x="6" y="2.5" width="12" height="19" rx="3" /><path d="M11 18h2" /></>,
  grid: <><rect x="3.5" y="4.5" width="17" height="16" rx="3" /><path d="M3.5 10h17M9.5 10v10.5M15 10v10.5" /></>,
  alert: <><circle cx="12" cy="12" r="9" /><path d="M12 7.5v5.5M12 16.3v.2" /></>,
};

export type IconName = keyof typeof PATHS;

export function Icon({ name, className = "size-[18px]" }: { name: IconName; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={`flex-none fill-none stroke-current stroke-[1.8] ${className}`} strokeLinecap="round" strokeLinejoin="round">
      {PATHS[name]}
    </svg>
  );
}
