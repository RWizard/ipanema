import { Button } from "@/components/Button";
import { Sheet } from "@/components/Sheet";

type Props = { status: "idle" | "saving" | "failed"; onSave: () => void; onDrop: () => void; onStay: () => void };

/** Вопрос тому, кто уходит из настроек с несохранёнными изменениями. */
export function LeaveSheet({ status, onSave, onDrop, onStay }: Props) {
  const saving = status === "saving";
  return (
    <Sheet title="Сохранить изменения?" onClose={() => { if (!saving) onStay(); }}>
      <p className="text-text-secondary">В настройках есть изменения, которые ещё не сохранены.</p>
      {status === "failed" && <p role="alert" className="text-[13px]/[19px] text-text-danger">Не удалось сохранить. Проверьте соединение и попробуйте ещё раз.</p>}
      <div className="flex flex-col gap-2">
        <Button block disabled={saving} onClick={onSave}>{saving ? "Сохраняем…" : "Сохранить"}</Button>
        <Button kind="secondary" block disabled={saving} onClick={onDrop}>Не сохранять</Button>
        <Button kind="outline" block disabled={saving} onClick={onStay}>Остаться</Button>
      </div>
    </Sheet>
  );
}
