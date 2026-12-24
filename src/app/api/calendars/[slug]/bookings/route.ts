import { issueToken } from "@/auth/token";
import { book, linkRoute } from "@/booking";
import { db } from "@/db";
import { GuestBooking, inputRoute, Time } from "@/input";
import { ensurePerson } from "@/people";

/**
 * Запись по ссылке. Вошедший присылает только время, остальные — ещё имя, фамилию, номер и код и получают токен.
 * 201 — записан; 409 с причиной — место занять не вышло, но вход уже состоялся.
 */
export const POST = linkRoute(async (calendar, personId, request) => {
  const answer = async (clientId: string, date: string, hour: number, token?: string) => {
    const reason = await book(calendar.id, clientId, date, hour, new Date());
    return Response.json({ token, ...(reason && { reason }) }, { status: reason ? 409 : 201 });
  };

  if (personId) return inputRoute(Time, ({ date, hour }) => answer(personId, date, hour))(request);
  return inputRoute(GuestBooking, async ({ date, hour, phone, firstName, lastName }) => {
    const clientId = await ensurePerson(db, { phone, firstName, lastName });
    return answer(clientId, date, hour, await issueToken(clientId));
  })(request);
});
