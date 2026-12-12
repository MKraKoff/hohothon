import { addIncomingInvoice } from "@/lib/inbox";
import { getCtx, unauthorized } from "@/lib/session";

/** Simulates an incoming invoice email for the session's company. Body: { text }. */
export async function POST(request: Request) {
  const ctx = await getCtx();
  if (!ctx) return unauthorized();

  const body = (await request.json().catch(() => null)) as { text?: unknown } | null;
  const result = addIncomingInvoice(ctx, body?.text);
  if (!result.ok) return Response.json({ error: result.error }, { status: result.status });
  return Response.json({ invoiceId: result.invoiceId }, { status: 201 });
}
