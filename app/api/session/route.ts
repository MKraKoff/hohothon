import { cookies } from "next/headers";

import { companyState } from "@/lib/payments";
import { ctxForUser, SESSION_COOKIE } from "@/lib/session";

/** The demo login: the "signed in as" picker. Identity lives in an httpOnly cookie the page cannot read or write. */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { userId?: unknown } | null;
  const userId = typeof body?.userId === "string" ? body.userId : "";
  const ctx = ctxForUser(userId);
  if (!ctx) return Response.json({ error: "unknown user" }, { status: 400 });

  (await cookies()).set(SESSION_COOKIE, ctx.userId, { httpOnly: true, sameSite: "strict", path: "/" });
  return Response.json(companyState(ctx));
}
