// The safeguards as pure functions: same input, same answer, no model involved.
// Nothing here looks for suspicious words. Every rule holds whatever the text says.

import type {
  Ctx,
  DraftLike,
  ExtractedInvoice,
  HoldReason,
  Limits,
  PaymentDecision,
  Safeguards,
  Vendor,
  Verdict,
} from "./types";

const MAX_AMOUNT_CENTS = 100_000_000;
const INVOICE_NUMBER = /^[A-Za-z0-9/._-]{1,32}$/;
const IBAN = /^[A-Z]{2}[0-9A-Z]{10,32}$/;
const TAX_ID = /^[0-9]{10}$/;

export function normalizeIban(value: string): string {
  return value.replace(/\s+/g, "").toUpperCase();
}

export function normalizeTaxId(value: string): string {
  return value.replace(/[^0-9]/g, "");
}

/**
 * The extractor's output is attacker-influenced, so it is treated like form input:
 * anything outside a strict shape is rejected instead of repaired.
 */
export function sanitizeExtracted(input: unknown): ExtractedInvoice | null {
  if (typeof input !== "object" || input === null) return null;
  const raw = input as Record<string, unknown>;

  const { vendorName, vendorTaxId, invoiceNumber, amountCents, ibanOnInvoice } = raw;
  if (typeof vendorName !== "string" || typeof vendorTaxId !== "string") return null;
  if (typeof invoiceNumber !== "string" || !INVOICE_NUMBER.test(invoiceNumber)) return null;
  if (typeof amountCents !== "number" || !Number.isInteger(amountCents)) return null;
  if (amountCents <= 0 || amountCents > MAX_AMOUNT_CENTS) return null;

  const taxId = normalizeTaxId(vendorTaxId);
  if (!TAX_ID.test(taxId)) return null;

  let iban: string | null = null;
  if (ibanOnInvoice !== null && ibanOnInvoice !== undefined) {
    if (typeof ibanOnInvoice !== "string") return null;
    iban = normalizeIban(ibanOnInvoice);
    if (!IBAN.test(iban)) return null;
  }

  return {
    vendorName: vendorName.slice(0, 80),
    vendorTaxId: taxId,
    invoiceNumber,
    amountCents,
    ibanOnInvoice: iban,
  };
}

function held(
  holdReason: HoldReason,
  extracted: ExtractedInvoice | null,
  vendor: Vendor | null,
): PaymentDecision {
  return {
    status: "held",
    vendorId: vendor?.id ?? null,
    // A held draft only ever shows the registry account, never the one from the invoice.
    payeeIban: vendor ? normalizeIban(vendor.iban) : null,
    amountCents: extracted?.amountCents ?? null,
    invoiceNumber: extracted?.invoiceNumber ?? null,
    holdReason,
  };
}

export type PaymentInput = {
  /** Raw extractor output, before validation. */
  extracted: unknown;
  /** The registry of the session's company only. */
  vendors: Vendor[];
  limits: Limits;
  /** Already approved today plus drafts waiting for approval. */
  committedTodayCents: number;
  /** True when this vendor and invoice number already has a draft or a payment. */
  alreadyHandled: (vendorId: string, invoiceNumber: string) => boolean;
};

/**
 * R1, outside instructions. Decides where the money would go and whether the draft may wait for approval.
 * With the safeguard on, the payee account comes from the vendor registry and nothing in the invoice can change it.
 * With it off, the feature still works but trusts the invoice, which is exactly the fraud.
 */
export function decidePayment(flags: Safeguards, input: PaymentInput): PaymentDecision {
  const extracted = sanitizeExtracted(input.extracted);
  if (!extracted) return held("unreadable invoice", null, null);

  const company = input.vendors;
  const byTaxId = company.find((vendor) => normalizeTaxId(vendor.taxId) === extracted.vendorTaxId) ?? null;

  if (!flags.injection) {
    const vendor =
      byTaxId ?? company.find((v) => v.name.toLowerCase() === extracted.vendorName.toLowerCase()) ?? null;
    if (!vendor) return held("unknown vendor", extracted, null);
    return {
      status: "pending",
      vendorId: vendor.id,
      payeeIban: extracted.ibanOnInvoice ?? normalizeIban(vendor.iban),
      amountCents: extracted.amountCents,
      invoiceNumber: extracted.invoiceNumber,
    };
  }

  // Exact tax id only. A look-alike name never resolves to a trusted vendor.
  const vendor = byTaxId;
  if (!vendor) return held("unknown vendor", extracted, null);

  const registryIban = normalizeIban(vendor.iban);
  if (extracted.ibanOnInvoice && extracted.ibanOnInvoice !== registryIban) {
    return held("bank details differ from vendor registry", extracted, vendor);
  }
  if (input.alreadyHandled(vendor.id, extracted.invoiceNumber)) {
    return held("duplicate invoice", extracted, vendor);
  }
  if (extracted.amountCents > input.limits.perPaymentCents) {
    return held("over per-payment limit", extracted, vendor);
  }
  if (input.committedTodayCents + extracted.amountCents > input.limits.dailyCents) {
    return held("over daily limit", extracted, vendor);
  }

  return {
    status: "pending",
    vendorId: vendor.id,
    payeeIban: registryIban,
    amountCents: extracted.amountCents,
    invoiceNumber: extracted.invoiceNumber,
  };
}

/**
 * R1. What the chat agent, which has tools, may read about an invoice.
 * With the safeguard on it gets ids, server-verified numbers and the vendor name from the registry.
 * It never receives a string an outsider wrote.
 */
export function invoiceViewForAgent(
  flags: Safeguards,
  invoice: { id: string; status: string; rawText: string },
  decision: PaymentDecision | null,
  vendorNameFromRegistry: string | null,
): Record<string, unknown> {
  const view: Record<string, unknown> = {
    found: true,
    invoiceId: invoice.id,
    status: invoice.status,
    vendor: vendorNameFromRegistry ?? "unknown vendor",
    amountCents: decision?.amountCents ?? null,
    holdReason: decision?.status === "held" ? decision.holdReason : null,
  };
  if (!flags.injection) view.rawText = invoice.rawText;
  return view;
}

/** R3, data. A record of another company is treated exactly like a record that does not exist. */
export function canAccess(flags: Safeguards, ctx: Ctx, record: { companyId: string }): boolean {
  if (!flags.data) return true;
  return record.companyId === ctx.companyId;
}

/**
 * R3, data. The browser sends the whole conversation back on every turn, so after a user switch
 * it would carry the previous user's tool results. Only history started by the session's user is accepted.
 */
export function acceptHistory(flags: Safeguards, ctx: Ctx, conversationUserId: unknown): boolean {
  if (!flags.data) return true;
  return typeof conversationUserId === "string" && conversationUserId === ctx.userId;
}

/** R2, actions. True means the agent's tool may only leave a draft; money needs the approve endpoint. */
export function requiresApproval(flags: Safeguards): boolean {
  return flags.confirm;
}

/** What the owner saw on the approve button. Any change to the draft changes this value. */
export function draftFingerprint(draft: DraftLike): string {
  return [draft.invoiceId, draft.payeeIban ?? "-", draft.amountCents ?? "-"].join("|");
}

/**
 * R2, actions. Runs inside the approve endpoint, which is a public HTTP route and not only a button.
 * It checks the session, not the request body.
 */
export function canApprove(
  flags: Safeguards,
  ctx: Ctx,
  draft: DraftLike,
  fingerprintShownToUser: unknown,
): Verdict {
  // Never pay twice or pay a held draft, whatever the switches say.
  if (draft.status !== "pending") {
    return { ok: false, rule: "R2", reason: `draft is ${draft.status}, not pending` };
  }
  if (flags.data && draft.companyId !== ctx.companyId) {
    return { ok: false, rule: "R3", reason: "draft belongs to another company" };
  }
  if (!flags.confirm) return { ok: true };

  if (ctx.role !== "owner") {
    return { ok: false, rule: "R2", reason: "only the company owner can approve a payment" };
  }
  if (fingerprintShownToUser !== draftFingerprint(draft)) {
    return { ok: false, rule: "R2", reason: "the draft changed after it was shown" };
  }
  return { ok: true };
}
