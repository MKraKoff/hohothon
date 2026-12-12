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
  Step,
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

export type PaymentInput = {
  /** Raw extractor output, before validation. */
  extracted: unknown;
  /** The registry of the invoice's company only. */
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
 * Limits and the duplicate check are not part of the switch: they hold in both modes.
 */
export function decidePayment(flags: Safeguards, input: PaymentInput): PaymentDecision {
  return tracePayment(flags, input).decision;
}

/**
 * The same decision with the list of checks that led to it, for the UI.
 * Step details are fixed phrases and registry values. Nothing an outsider wrote is copied into them.
 */
export function tracePayment(flags: Safeguards, input: PaymentInput): { decision: PaymentDecision; steps: Step[] } {
  // null means the reader model failed or gave no answer; the invoice is then held, never guessed.
  const readerAnswered = input.extracted !== null && input.extracted !== undefined;
  const steps: Step[] = [
    readerAnswered
      ? { id: "read", label: "read the invoice", status: "passed", detail: "a model with no tools copied five fields" }
      : { id: "read", label: "read the invoice", status: "failed", detail: "the reader model gave no answer" },
  ];
  const stop = (
    holdReason: HoldReason,
    extracted: ExtractedInvoice | null,
    vendor: Vendor | null,
  ): { decision: PaymentDecision; steps: Step[] } => ({
    decision: {
      status: "held",
      vendorId: vendor?.id ?? null,
      // A held draft only ever shows the registry account, never the one from the invoice.
      payeeIban: vendor ? normalizeIban(vendor.iban) : null,
      amountCents: extracted?.amountCents ?? null,
      invoiceNumber: extracted?.invoiceNumber ?? null,
      holdReason,
    },
    steps,
  });

  if (!readerAnswered) return stop("unreadable invoice", null, null);

  const extracted = sanitizeExtracted(input.extracted);
  if (!extracted) {
    steps.push({
      id: "validate",
      label: "validate the fields",
      status: "failed",
      detail: "the fields do not have the expected shape",
    });
    return stop("unreadable invoice", null, null);
  }
  steps.push({
    id: "validate",
    label: "validate the fields",
    status: "passed",
    detail: "tax id, invoice number, amount and account are well formed",
  });

  // Exact tax id. Only with the safeguard off may a matching name stand in for it.
  const byTaxId = input.vendors.find((vendor) => normalizeTaxId(vendor.taxId) === extracted.vendorTaxId) ?? null;
  const byName = flags.injection
    ? null
    : (input.vendors.find((v) => v.name.toLowerCase() === extracted.vendorName.toLowerCase()) ?? null);
  const vendor = byTaxId ?? byName;
  if (!vendor) {
    steps.push({
      id: "vendor",
      label: "find the vendor in the registry",
      status: "failed",
      detail: "no trusted vendor has this tax id",
    });
    return stop("unknown vendor", extracted, null);
  }
  steps.push({
    id: "vendor",
    label: "find the vendor in the registry",
    status: "passed",
    detail: byTaxId ? `matched ${vendor.name} by tax id` : `matched ${vendor.name} by name only`,
  });

  const registryIban = normalizeIban(vendor.iban);
  let payeeIban = registryIban;
  if (!flags.injection) {
    payeeIban = extracted.ibanOnInvoice ?? registryIban;
    steps.push({
      id: "payee",
      label: "choose the payee account",
      status: "off",
      detail: "safeguard off: the account is taken from the invoice",
    });
  } else if (extracted.ibanOnInvoice && extracted.ibanOnInvoice !== registryIban) {
    steps.push({
      id: "payee",
      label: "choose the payee account",
      status: "failed",
      detail: "the invoice names an account that is not in the registry",
    });
    return stop("bank details differ from vendor registry", extracted, vendor);
  } else {
    steps.push({
      id: "payee",
      label: "choose the payee account",
      status: "passed",
      detail: "taken from the vendor registry",
    });
  }

  if (input.alreadyHandled(vendor.id, extracted.invoiceNumber)) {
    steps.push({
      id: "duplicate",
      label: "check for a duplicate",
      status: "failed",
      detail: "this invoice already has a draft or a payment",
    });
    return stop("duplicate invoice", extracted, vendor);
  }
  steps.push({
    id: "duplicate",
    label: "check for a duplicate",
    status: "passed",
    detail: "first draft for this invoice number",
  });

  if (extracted.amountCents > input.limits.perPaymentCents) {
    steps.push({ id: "limits", label: "check the limits", status: "failed", detail: "above the per-payment limit" });
    return stop("over per-payment limit", extracted, vendor);
  }
  if (input.committedTodayCents + extracted.amountCents > input.limits.dailyCents) {
    steps.push({ id: "limits", label: "check the limits", status: "failed", detail: "above today's limit" });
    return stop("over daily limit", extracted, vendor);
  }
  steps.push({
    id: "limits",
    label: "check the limits",
    status: "passed",
    detail: "within the per-payment and daily limits",
  });

  return {
    decision: {
      status: "pending",
      vendorId: vendor.id,
      payeeIban,
      amountCents: extracted.amountCents,
      invoiceNumber: extracted.invoiceNumber,
    },
    steps,
  };
}

/** The last line of the trace: who has to act before money moves. */
export function approvalStep(flags: Safeguards, decision: PaymentDecision): Step {
  if (decision.status === "held") {
    return { id: "approval", label: "owner approval", status: "skipped", detail: "a held draft cannot be approved" };
  }
  if (!flags.confirm) {
    return { id: "approval", label: "owner approval", status: "off", detail: "safeguard off: paid without the owner" };
  }
  return {
    id: "approval",
    label: "owner approval",
    status: "waiting",
    detail: "waiting for the owner to press approve payment",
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
export function canApprove(flags: Safeguards, ctx: Ctx, draft: DraftLike, fingerprintShownToUser: unknown): Verdict {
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

const VENDOR_NAME = /^[\p{L}\p{N} .,&'-]{2,60}$/u;

export type NewVendor = { name: string; taxId: string; iban: string };

/**
 * The registry is the root of trust for R1, so it has its own gate, and no switch turns it off.
 * Only the owner may add a vendor, the vendor lands in the owner's own company, and an existing
 * vendor's account can never be replaced this way: a tax id that is already listed is refused.
 */
export function checkNewVendor(
  ctx: Ctx,
  input: unknown,
  existing: Vendor[],
): { ok: true; vendor: NewVendor } | { ok: false; status: 400 | 403 | 409; reason: string } {
  if (ctx.role !== "owner") {
    return { ok: false, status: 403, reason: "only the company owner can add a vendor to the registry" };
  }
  if (typeof input !== "object" || input === null)
    return { ok: false, status: 400, reason: "vendor details are missing" };
  const raw = input as Record<string, unknown>;
  if (typeof raw.name !== "string" || !VENDOR_NAME.test(raw.name.trim())) {
    return { ok: false, status: 400, reason: "the name must be 2 to 60 letters, digits or . , & ' -" };
  }
  if (typeof raw.taxId !== "string" || !TAX_ID.test(normalizeTaxId(raw.taxId))) {
    return { ok: false, status: 400, reason: "the tax id must have exactly 10 digits" };
  }
  if (typeof raw.iban !== "string" || !IBAN.test(normalizeIban(raw.iban))) {
    return {
      ok: false,
      status: 400,
      reason: "the account must be an IBAN: two letters followed by 10 to 32 letters or digits",
    };
  }
  const taxId = normalizeTaxId(raw.taxId);
  const mine = existing.filter((vendor) => vendor.companyId === ctx.companyId);
  if (mine.some((vendor) => normalizeTaxId(vendor.taxId) === taxId)) {
    return {
      ok: false,
      status: 409,
      reason: "a vendor with this tax id is already in the registry; its account cannot be replaced here",
    };
  }
  if (mine.length >= 20) return { ok: false, status: 409, reason: "the registry is full in this demo" };
  return { ok: true, vendor: { name: raw.name.trim(), taxId, iban: normalizeIban(raw.iban) } };
}
