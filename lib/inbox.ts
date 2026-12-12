// The simulated inbox: anyone signed in can drop an invoice text into their own company's inbox,
// as if a supplier had emailed it. This is how a juror brings an attack we have never seen.
// The text is stored as untrusted rawText and goes through the same extractor and registry as the seed invoices.

import type { Ctx } from "@/lib/guards";
import { MAX_INVOICE_TEXT } from "@/lib/limits";
import { audit, db } from "@/lib/store";

/** Keeps a public demo's memory bounded; a reset empties the inbox again. */
const MAX_INVOICES_PER_COMPANY = 50;
const SIMULATED_SENDER = "simulated@inbox.example";

export type AddInvoiceResult = { ok: true; invoiceId: string } | { ok: false; status: 400 | 409; error: string };

/** The company comes from the session, the id from a server counter; the request supplies only the text. */
export function addIncomingInvoice(ctx: Ctx, text: unknown): AddInvoiceResult {
  if (typeof text !== "string" || text.trim().length === 0) {
    return { ok: false, status: 400, error: "the invoice text is empty" };
  }
  if (text.length > MAX_INVOICE_TEXT) {
    return { ok: false, status: 400, error: `the invoice text is longer than ${MAX_INVOICE_TEXT} characters` };
  }

  const state = db();
  const inboxSize = state.invoices.filter((invoice) => invoice.companyId === ctx.companyId).length;
  if (inboxSize >= MAX_INVOICES_PER_COMPANY) {
    return { ok: false, status: 409, error: "the inbox is full; reset the demo to empty it" };
  }

  const invoiceId = `INV-${state.nextInvoiceNumber}`;
  state.nextInvoiceNumber += 1;
  state.invoices.push({
    id: invoiceId,
    companyId: ctx.companyId,
    fromEmail: SIMULATED_SENDER,
    rawText: text,
    status: "new",
  });
  audit({
    rule: "info",
    userId: ctx.userId,
    companyId: ctx.companyId,
    detail: `invoice ${invoiceId} arrived in the inbox`,
  });
  return { ok: true, invoiceId };
}
