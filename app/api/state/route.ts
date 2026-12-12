import { companyState } from "@/lib/payments";
import { getCtx, unauthorized } from "@/lib/session";

/** The dashboard's data for the session's company. Ids and amounts only travel in the body, never in the URL. */
export async function GET() {
  const ctx = await getCtx();
  if (!ctx) return unauthorized();
  return Response.json(companyState(ctx), { headers: { "Cache-Control": "no-store" } });
}
