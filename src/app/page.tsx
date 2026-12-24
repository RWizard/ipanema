import { Icon } from "@/components/Icon";
import { PageFrame } from "@/components/PageFrame";

const STEPS = [
  { icon: "phone", text: "Войдите по номеру телефона" },
  { icon: "grid", text: "Отметьте часы для записи" },
] as const;

export default function HomePage() {
  return (
    <PageFrame bare>
      <section className="flex flex-col justify-between gap-4 rounded-xl bg-surface-inverse p-6 text-text-inverse tablet:min-h-[560px] tablet:gap-8 tablet:p-8 desktop:p-12">
        <h1 className="max-w-[560px] text-[28px]/8 font-bold tracking-[-.02em] tablet:text-[34px]/10 desktop:text-[46px]/[50px]">Клиенты записываются сами по вашей ссылке</h1>
        <ul>
          {STEPS.map(({ icon, text }) => (
            <li key={icon} className="flex items-center gap-4 py-2 text-[15px]/[22px] tablet:py-3 tablet:text-[17px]/[25px]"><Icon name={icon} className="size-6 text-acid-400" />{text}</li>
          ))}
        </ul>
      </section>
    </PageFrame>
  );
}
