import { adminRoute } from "@/auth/admin";

export const GET = adminRoute(({ businessName, admin }) => Response.json({ businessName, admin }));
