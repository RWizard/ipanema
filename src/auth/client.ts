import { findPerson, type Me } from "@/people";
import { personOf } from "./token";

/**
 * Маршрут клиента. Обработчик получает того, кто вошёл: номер человека из запроса не принимается,
 * поэтому до чужих записей не дотянуться. 401 — не вошёл.
 */
export function clientRoute<Context = unknown>(handler: (person: Me & { id: string }, request: Request, context: Context) => Promise<Response>) {
  // Второй аргумент Next передаёт всегда, но нужен он только маршрутам с параметром в адресе.
  return async (request: Request, context?: Context): Promise<Response> => {
    const id = await personOf(request);
    const person = id ? await findPerson(id) : undefined;
    return person ? handler({ id: id!, ...person }, request, context as Context) : Response.json({ error: "Нужно войти" }, { status: 401 });
  };
}
