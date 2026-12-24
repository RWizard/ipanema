import { Blank } from "@/components/Blank";
import { ButtonLink } from "@/components/Button";
import { PageFrame } from "@/components/PageFrame";

export default function CalendarNotFound() {
  return (
    <PageFrame narrow>
      <Blank
        title="Календарь не найден"
        actions={
          <div className="flex flex-wrap justify-center gap-2">
            <ButtonLink href="/my">Мои записи</ButtonLink>
            <ButtonLink href="/" kind="secondary">На главную</ButtonLink>
          </div>
        }
      >
        Проверьте ссылку: возможно, она скопирована не целиком. Или попросите новую у того, кто её прислал.
      </Blank>
    </PageFrame>
  );
}
