export const PHONE_ERROR = "Проверьте номер: цифр не хватает или есть лишние";

/** Всё, чем номер принято разделять; буквы и прочие знаки — уже не номер. */
const ALLOWED = /^\+?[\d\s().\-\u2010-\u2015]+$/;

/** Приводит номер к международному виду «+79000000001»; null — номер неверный. Без «+» номер считается российским. */
export function normalizePhone(raw: string): string | null {
  const text = raw.trim();
  if (!ALLOWED.test(text)) return null;
  const digits = text.replace(/\D/g, "");
  if (text.startsWith("+")) {
    const complete = digits.startsWith("7") ? digits.length === 11 : digits.length >= 10 && digits.length <= 15;
    return complete ? `+${digits}` : null;
  }
  if (digits.length === 10) return `+7${digits}`;
  return /^[78]\d{10}$/.test(digits) ? `+7${digits.slice(1)}` : null;
}

export const formatPhone = (phone: string) => phone.replace(/^\+7(\d{3})(\d{3})(\d{2})(\d{2})$/, "+7 $1 $2-$3-$4");
