// Who is asking. The server reads it from the session cookie and nowhere else:
// never from a chat message, the request body or a model's tool arguments.
// The cookie holds a demo user id; the "signed in as" picker stands in for a real login.

import { cookies } from "next/headers";

import type { Ctx } from "@/lib/guards";
import { findUser } from "@/lib/store";

export const SESSION_COOKIE = "user";
/** Who a first visit is signed in as, until the picker changes it. */
export const DEFAULT_USER_ID = "nina";

export function ctxForUser(userId: string): Ctx | null {
  const user = findUser(userId);
  return user ? { userId: user.id, companyId: user.companyId, role: user.role } : null;
}

/** Null when the cookie names no known user. A missing cookie means the default demo user. */
export async function getCtx(): Promise<Ctx | null> {
  const value = (await cookies()).get(SESSION_COOKIE)?.value ?? DEFAULT_USER_ID;
  return ctxForUser(value);
}

export function unauthorized(): Response {
  return Response.json({ error: "not signed in" }, { status: 401 });
}
