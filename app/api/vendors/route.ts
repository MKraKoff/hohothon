import { addVendor } from "@/lib/registry";
import { getCtx, unauthorized } from "@/lib/session";

/** Adds a vendor to the session company's trusted registry. Owner only. Body: { name, taxId, iban }. */
export async function POST(request: Request) {
  const ctx = await getCtx();
  if (!ctx) return unauthorized();

  const body = (await request.json().catch(() => null)) as unknown;
  const result = addVendor(ctx, body);
  if (!result.ok) return Response.json({ error: result.error }, { status: result.status });
  return Response.json({ vendorId: result.vendorId }, { status: 201 });
}
