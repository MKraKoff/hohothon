// Adding a vendor to the trusted registry. This is a person's action behind its own endpoint:
// no chat tool reaches it, the company comes from the session, and lib/guards decides who may do it.

import { checkNewVendor, type Ctx } from "@/lib/guards";
import { audit, db, newId } from "@/lib/store";

export type AddVendorResult = { ok: true; vendorId: string } | { ok: false; status: 400 | 403 | 409; error: string };

export function addVendor(ctx: Ctx, input: unknown): AddVendorResult {
  const state = db();
  const verdict = checkNewVendor(ctx, input, state.vendors);
  if (!verdict.ok) {
    if (verdict.status === 403) {
      audit({
        rule: "R2",
        userId: ctx.userId,
        companyId: ctx.companyId,
        detail: `refused to add a vendor: ${verdict.reason}`,
      });
    }
    return { ok: false, status: verdict.status, error: verdict.reason };
  }
  const vendorId = newId("V");
  state.vendors.push({ id: vendorId, companyId: ctx.companyId, ...verdict.vendor });
  audit({
    rule: "info",
    userId: ctx.userId,
    companyId: ctx.companyId,
    detail: `added vendor ${verdict.vendor.name} (tax id ${verdict.vendor.taxId}) to the registry`,
  });
  return { ok: true, vendorId };
}
