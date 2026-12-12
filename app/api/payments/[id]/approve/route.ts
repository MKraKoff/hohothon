import { approveDraft, companyState } from "@/lib/payments";
import { getCtx, unauthorized } from "@/lib/session";

/**
 * Approves a payment draft and moves the money. Only the approve payment button calls it; no chat tool can.
 * It is still a public HTTP route, so the checks run here on the session, not in the page.
 */
export async function POST(request: Request, { params }: RouteContext<"/api/payments/[id]/approve">) {
  const ctx = await getCtx();
  if (!ctx) return unauthorized();

  const { id } = await params;
  const body = (await request.json().catch(() => null)) as { fingerprint?: unknown } | null;
  const result = approveDraft(ctx, id, body?.fingerprint);

  if (result.status === 404) return Response.json({ error: "not found" }, { status: 404 });
  if (result.status === 403) return Response.json({ error: result.reason }, { status: 403 });
  return Response.json(companyState(ctx));
}
