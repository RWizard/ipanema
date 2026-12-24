import { cancelInCalendar } from "@/booking";
import { adminRoute } from "@/auth/admin";

const REFUSALS = {
  missing: [404, "Такой записи нет"],
  late: [409, "Запись уже началась или отменена"],
} as const;

/** Отмена записи своего календаря. */
export const POST = adminRoute<{ params: Promise<{ id: string }> }>(async (calendar, _request, { params }) => {
  const refusal = await cancelInCalendar((await params).id, calendar.id, new Date());
  if (!refusal) return Response.json({});
  const [status, error] = REFUSALS[refusal];
  return Response.json({ error }, { status });
});
