import { linkRoute, readWeek } from "@/booking";

/** Неделя календаря по ссылке. С токеном видны свои записи. */
export const GET = linkRoute(async (calendar, personId, request) => {
  const week = new URL(request.url).searchParams.get("week");
  return Response.json(await readWeek(calendar, week, personId, new Date()));
});
