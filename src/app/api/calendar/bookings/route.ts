import { readBookings } from "@/adminBookings";
import { adminRoute } from "@/auth/admin";

export const GET = adminRoute(async (calendar, request) => Response.json(await readBookings(calendar, new URL(request.url).searchParams.get("week"), new Date())));
