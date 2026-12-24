import { Button } from "./Button";
import { Icon } from "./Icon";

/** Правый край шапки у вошедшего: кто это и выход. */
export function Account({ name, onLogout }: { name?: string; onLogout: () => void }) {
  return (
    <>
      {name && <span className="hidden truncate text-[13px]/[19px] text-text-secondary tablet:block">{name}</span>}
      <Button kind="plain" aria-label="Выйти" onClick={onLogout}><Icon name="out" /><span className="hidden tablet:inline">Выйти</span></Button>
    </>
  );
}
