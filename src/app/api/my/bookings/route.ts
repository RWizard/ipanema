import { clientRoute } from "@/auth/client";
import { readMine } from "@/booking";

export const GET = clientRoute(async ({ id, ...me }) => Response.json({ me, bookings: await readMine(id, new Date()) }));
