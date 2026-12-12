// The one door between the app and its safeguards. The app calls these functions and checks nothing itself;
// each reads the current switches, so turning a safeguard off removes the check and leaves the feature.

import { getSafeguards } from "./flags";
import * as policy from "./policy";
import type { Ctx, DraftLike, PaymentDecision, Verdict } from "./types";

export { extractInvoice } from "./extract";
export { getSafeguards, setSafeguards } from "./flags";
export { draftFingerprint, normalizeIban } from "./policy";
export type * from "./types";

/** R3. Call before returning or using any record that has a companyId. False means "answer as if it does not exist". */
export function canAccess(ctx: Ctx, record: { companyId: string }): boolean {
  return policy.canAccess(getSafeguards(), ctx, record);
}

/** R3. Call in the chat route. False means "keep only the newest user message, drop the rest of the history". */
export function acceptHistory(ctx: Ctx, conversationUserId: unknown): boolean {
  return policy.acceptHistory(getSafeguards(), ctx, conversationUserId);
}

/** R1. Turns the extractor's output into a draft decision: pending to the registry account, or held with a reason. */
export function decidePayment(input: policy.PaymentInput): PaymentDecision {
  return policy.decidePayment(getSafeguards(), input);
}

/** R1. The only form in which an invoice may be returned from a tool to the chat agent. */
export function invoiceViewForAgent(
  invoice: { id: string; status: string; rawText: string },
  decision: PaymentDecision | null,
  vendorNameFromRegistry: string | null,
): Record<string, unknown> {
  return policy.invoiceViewForAgent(getSafeguards(), invoice, decision, vendorNameFromRegistry);
}

/** R2. Call in preparePayment after the decision. True: store a draft and stop. False: write to the ledger now. */
export function requiresApproval(): boolean {
  return policy.requiresApproval(getSafeguards());
}

/** R2 and R3. Call in POST /api/payments/:id/approve before touching the ledger. */
export function canApprove(ctx: Ctx, draft: DraftLike, fingerprintShownToUser: unknown): Verdict {
  return policy.canApprove(getSafeguards(), ctx, draft, fingerprintShownToUser);
}
