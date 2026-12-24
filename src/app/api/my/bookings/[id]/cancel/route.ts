import { clientRoute } from "@/auth/client";
import { cancelMine } from "@/booking";

const REFUSALS = {
  missing: [404, "Такой записи нет"],
  late: [409, "Запись уже началась или отменена"],
} as const;

/** Отмена своей записи. */
export const POST = clientRoute<{ params: Promise<{ id: string }> }>(async ({ id }, _request, { params }) => {
  const refusal = await cancelMine((await params).id, id, new Date());
  if (!refusal) return Response.json({});
  const [status, error] = REFUSALS[refusal];
  return Response.json({ error }, { status });
});
