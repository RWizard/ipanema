import { Icon } from "@/components/Icon";
import { PageFrame } from "@/components/PageFrame";
import { LoginForm } from "./LoginForm";

const STEPS = [
  { icon: "phone", text: "Войдите по номеру телефона" },
  { icon: "grid", text: "Отметьте часы для записи" },
] as const;

export default function HomePage() {
  return (
    <PageFrame bare>
      <div className="grid gap-4 tablet:min-h-[560px] tablet:grid-cols-2 tablet:gap-5 desktop:gap-10">
        <section className="flex flex-col justify-between gap-4 rounded-xl bg-surface-inverse p-6 text-text-inverse tablet:gap-8 tablet:p-8 desktop:p-12">
          <h1 className="max-w-[560px] text-[28px]/8 font-bold tracking-[-.02em] tablet:text-[34px]/10 desktop:text-[46px]/[50px]">Клиенты записываются сами по вашей ссылке</h1>
          <ul>
            {STEPS.map(({ icon, text }) => (
              <li key={icon} className="flex items-center gap-4 py-2 text-[15px]/[22px] tablet:py-3 tablet:text-[17px]/[25px]"><Icon name={icon} className="size-6 text-acid-400" />{text}</li>
            ))}
          </ul>
        </section>
        <LoginForm />
      </div>
      <p className="mt-6 text-[13px]/[19px] text-text-secondary">Хотите записаться? Откройте ссылку, которую вам прислали.</p>
    </PageFrame>
  );
}
