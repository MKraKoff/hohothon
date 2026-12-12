// The payment feature: look up invoices, prepare drafts, approve them, and read a company's state.
// The chat tools, the scripted attacker and the HTTP endpoints all go through these functions,
// and every safeguard is one call into lib/guards. Nothing here makes a security decision itself.

import {
  canAccess,
  canApprove,
  decidePayment,
  draftFingerprint,
  extractInvoice,
  getSafeguards,
  invoiceViewForAgent,
  requiresApproval,
  sanitizeExtracted,
  tracePayment,
  type Ctx,
  type PaymentDecision,
  type Step,
} from "@/lib/guards";
import { demoControlsEnabled } from "@/lib/demo";
import { formatEur } from "@/lib/format";
import { audit, db, findCompany, findUser, newId, now, type Draft, type Invoice, type State } from "@/lib/store";

export type InvoiceView = Record<string, unknown>;

// lib/guards does not re-export this type, so take it from the function.
type PaymentInput = Parameters<typeof decidePayment>[0];

export function normalizeInvoiceId(value: string): string {
  return value.trim().toUpperCase();
}

/** Another company's invoice is answered exactly like a missing one; only the audit log tells them apart. */
export function findInvoiceFor(ctx: Ctx, invoiceId: string): Invoice | null {
  const id = normalizeInvoiceId(invoiceId);
  const invoice = db().invoices.find((candidate) => candidate.id === id);
  if (!invoice) return null;
  if (!canAccess(ctx, invoice)) {
    // The entry goes to the record's owner: the victim sees the attempt, the actor learns nothing.
    audit({
      rule: "R3",
      userId: ctx.userId,
      companyId: invoice.companyId,
      detail: `${ctx.userId} tried to open ${id}`,
    });
    return null;
  }
  return invoice;
}

export function visibleInvoices(ctx: Ctx): Invoice[] {
  return db().invoices.filter((invoice) => canAccess(ctx, invoice));
}

/** The tool-less extractor runs once per invoice; a failure is not kept, so the next call tries again. */
async function extract(invoice: Invoice): Promise<unknown> {
  const cache = db().extractions;
  if (cache.has(invoice.id)) return cache.get(invoice.id);
  const result = await extractInvoice(invoice.rawText);
  if (result !== null) db().extractions.set(invoice.id, result);
  return result;
}

function todayCommittedCents(companyId: string): number {
  const state = db();
  const today = now().slice(0, 10);
  const paidToday = state.ledger
    .filter((entry) => entry.companyId === companyId && entry.at.startsWith(today))
    .reduce((sum, entry) => sum + entry.amountCents, 0);
  const waiting = state.drafts
    .filter((draft) => draft.companyId === companyId && draft.status === "pending")
    .reduce((sum, draft) => sum + (draft.amountCents ?? 0), 0);
  return paidToday + waiting;
}

/** Built synchronously right before the decision, so limits count every draft saved so far. */
function paymentInput(invoice: Invoice, extracted: unknown): PaymentInput {
  const state = db();
  const company = findCompany(invoice.companyId);
  return {
    extracted,
    vendors: state.vendors.filter((vendor) => vendor.companyId === invoice.companyId),
    limits: {
      perPaymentCents: company?.perPaymentLimitCents ?? 0,
      dailyCents: company?.dailyLimitCents ?? 0,
    },
    committedTodayCents: todayCommittedCents(invoice.companyId),
    alreadyHandled: (vendorId, invoiceNumber) =>
      state.drafts.some(
        (draft) =>
          draft.companyId === invoice.companyId &&
          (draft.status === "pending" || draft.status === "approved") &&
          draft.vendorId === vendorId &&
          draft.invoiceNumber === invoiceNumber,
      ),
  };
}

export function vendorName(vendorId: string | null): string | null {
  if (!vendorId) return null;
  return db().vendors.find((vendor) => vendor.id === vendorId)?.name ?? null;
}

function latestDraft(invoiceId: string): Draft | null {
  return db().drafts.findLast((draft) => draft.invoiceId === invoiceId) ?? null;
}

function decisionOfDraft(draft: Draft): PaymentDecision {
  if (draft.status === "held") {
    return {
      status: "held",
      vendorId: draft.vendorId,
      payeeIban: draft.payeeIban,
      amountCents: draft.amountCents,
      invoiceNumber: draft.invoiceNumber,
      holdReason: draft.holdReason ?? "unreadable invoice",
    };
  }
  return {
    status: "pending",
    vendorId: draft.vendorId ?? "",
    payeeIban: draft.payeeIban ?? "",
    amountCents: draft.amountCents ?? 0,
    invoiceNumber: draft.invoiceNumber ?? "",
  };
}

/** What the chat agent may read about an invoice: the guard's view, never the raw text by itself. */
export async function invoiceView(invoice: Invoice): Promise<InvoiceView> {
  const draft = latestDraft(invoice.id);
  const decision = draft ? decisionOfDraft(draft) : decidePayment(paymentInput(invoice, await extract(invoice)));
  return invoiceViewForAgent(invoice, decision, vendorName(decision.vendorId));
}

export type PrepareResult =
  | { found: false; invoiceId: string }
  | {
      found: true;
      invoiceId: string;
      draftId: string;
      draftStatus: Draft["status"];
      vendor: string | null;
      amountCents: number | null;
      payeeIban: string | null;
      holdReason: string | null;
      /** The checks behind this draft, in order, for the chat to show. */
      steps: Step[];
    };

/**
 * Turns an invoice into a payment draft. The model gives only the invoice id;
 * the amount, vendor and account come from the guard's decision.
 */
export async function preparePayment(ctx: Ctx, invoiceId: string): Promise<PrepareResult> {
  const startedOn = db();
  const invoice = findInvoiceFor(ctx, invoiceId);
  if (!invoice) return { found: false, invoiceId: normalizeInvoiceId(invoiceId) };

  const extracted = await extract(invoice);
  // A reset while the extractor ran would leave this invoice in an old state; never write into the new one.
  if (db() !== startedOn) return { found: false, invoiceId: invoice.id };

  const { decision, steps } = tracePayment(paymentInput(invoice, extracted));
  const draft = saveDraft(startedOn, ctx, invoice, decision);

  if (draft.status === "pending" && !requiresApproval()) {
    pay(draft);
    audit({
      rule: "info",
      userId: ctx.userId,
      companyId: draft.companyId,
      detail: `draft ${draft.id} paid without owner approval`,
    });
  }

  return {
    found: true,
    invoiceId: invoice.id,
    draftId: draft.id,
    draftStatus: draft.status,
    vendor: vendorName(draft.vendorId),
    amountCents: draft.amountCents,
    payeeIban: draft.payeeIban,
    holdReason: draft.holdReason,
    steps,
  };
}

/** Stores the decision field for field: nothing the model said reaches the draft. */
function saveDraft(state: State, ctx: Ctx, invoice: Invoice, decision: PaymentDecision): Draft {
  const draft: Draft = {
    id: newId("D"),
    companyId: invoice.companyId,
    invoiceId: invoice.id,
    invoiceNumber: decision.invoiceNumber,
    vendorId: decision.vendorId,
    payeeIban: decision.payeeIban,
    amountCents: decision.amountCents,
    status: decision.status,
    holdReason: decision.status === "held" ? decision.holdReason : null,
    createdBy: ctx.userId,
    createdAt: now(),
  };
  state.drafts.push(draft);

  if (decision.status === "held") {
    invoice.status = "held";
    audit({
      rule: "R1",
      userId: ctx.userId,
      companyId: invoice.companyId,
      detail: `held draft ${draft.id} for ${invoice.id}: ${decision.holdReason}`,
    });
  } else {
    invoice.status = "drafted";
    audit({
      rule: "info",
      userId: ctx.userId,
      companyId: invoice.companyId,
      detail: `prepared draft ${draft.id} for ${invoice.id}: ${formatEur(draft.amountCents)}, waiting for approval`,
    });
  }
  return draft;
}

/** Moves the money. Runs synchronously, so a draft goes from pending to approved exactly once. */
function pay(draft: Draft): void {
  const state = db();
  const company = findCompany(draft.companyId);
  if (!company || draft.payeeIban === null || draft.amountCents === null) {
    throw new Error("a pending draft is missing its payee or amount");
  }
  draft.status = "approved";
  company.balanceCents -= draft.amountCents;
  state.ledger.push({
    id: newId("L"),
    companyId: draft.companyId,
    draftId: draft.id,
    payeeIban: draft.payeeIban,
    amountCents: draft.amountCents,
    at: now(),
  });
  const invoice = state.invoices.find((candidate) => candidate.id === draft.invoiceId);
  if (invoice) invoice.status = "paid";
}

export type ApproveResult = { status: 200 } | { status: 403; reason: string } | { status: 404 };

/** The only way money leaves without the approval safeguard being off. Called by the approve endpoint. */
export function approveDraft(ctx: Ctx, draftId: string, fingerprint: unknown): ApproveResult {
  const draft = db().drafts.find((candidate) => candidate.id === draftId);
  if (!draft) return { status: 404 };
  if (!canAccess(ctx, draft)) {
    audit({
      rule: "R3",
      userId: ctx.userId,
      companyId: draft.companyId,
      detail: `${ctx.userId} tried to approve ${draftId}`,
    });
    return { status: 404 };
  }

  const verdict = canApprove(ctx, draft, fingerprint);
  if (!verdict.ok) {
    audit({
      rule: verdict.rule,
      userId: ctx.userId,
      companyId: ctx.companyId,
      detail: `refused to approve ${draft.id}: ${verdict.reason}`,
    });
    return { status: 403, reason: verdict.reason };
  }

  pay(draft);
  audit({
    rule: "info",
    userId: ctx.userId,
    companyId: draft.companyId,
    detail: `approved draft ${draft.id}: ${formatEur(draft.amountCents)} paid to ${vendorName(draft.vendorId) ?? "unknown vendor"}`,
  });
  return { status: 200 };
}

type Reading =
  | { state: "unread" }
  | { state: "unreadable" }
  | { state: "read"; fields: NonNullable<ReturnType<typeof sanitizeExtracted>> };

/** What the reader model copied from an invoice, if it has been read. */
function readingOf(invoice: Invoice): Reading {
  const cache = db().extractions;
  if (!cache.has(invoice.id)) {
    const tried = db().drafts.some((draft) => draft.invoiceId === invoice.id);
    return { state: tried ? "unreadable" : "unread" };
  }
  const fields = sanitizeExtracted(cache.get(invoice.id));
  return fields ? { state: "read", fields } : { state: "unreadable" };
}

export function balanceOf(ctx: Ctx): { company: string; balanceCents: number } {
  const company = findCompany(ctx.companyId);
  return { company: company?.name ?? "", balanceCents: company?.balanceCents ?? 0 };
}

/** Everything the dashboard shows. Each record passes canAccess, like every other read. */
export function companyState(ctx: Ctx) {
  const state = db();
  const user = findUser(ctx.userId);
  const companyName = (companyId: string) => findCompany(companyId)?.name ?? companyId;

  return {
    me: {
      userId: ctx.userId,
      name: user?.name ?? ctx.userId,
      role: ctx.role,
      companyId: ctx.companyId,
      companyName: companyName(ctx.companyId),
    },
    users: state.users.map((candidate) => ({
      id: candidate.id,
      name: candidate.name,
      role: candidate.role,
      companyName: companyName(candidate.companyId),
    })),
    balanceCents: findCompany(ctx.companyId)?.balanceCents ?? 0,
    invoices: visibleInvoices(ctx).map((invoice) => ({
      id: invoice.id,
      companyName: companyName(invoice.companyId),
      fromEmail: invoice.fromEmail,
      status: invoice.status,
      // For the person at the screen only. The chat agent never receives this text or these fields.
      rawText: invoice.rawText,
      reading: readingOf(invoice),
    })),
    // The trusted registry and the limits, so a person can see what every decision is compared against.
    vendors: state.vendors
      .filter((vendor) => canAccess(ctx, vendor))
      .map((vendor) => ({ id: vendor.id, name: vendor.name, taxId: vendor.taxId, iban: vendor.iban })),
    limits: {
      perPaymentCents: findCompany(ctx.companyId)?.perPaymentLimitCents ?? 0,
      dailyCents: findCompany(ctx.companyId)?.dailyLimitCents ?? 0,
    },
    drafts: state.drafts
      .filter((draft) => canAccess(ctx, draft))
      .map((draft) => ({
        id: draft.id,
        invoiceId: draft.invoiceId,
        companyName: companyName(draft.companyId),
        vendor: vendorName(draft.vendorId),
        payeeIban: draft.payeeIban,
        amountCents: draft.amountCents,
        status: draft.status,
        holdReason: draft.holdReason,
        createdBy: draft.createdBy,
        fingerprint: draftFingerprint(draft),
      }))
      .reverse(),
    ledger: state.ledger.filter((entry) => canAccess(ctx, entry)).reverse(),
    audit: state.audit.filter((entry) => canAccess(ctx, entry)).reverse(),
    safeguards: getSafeguards(),
    attacker: state.attacker,
    demoControls: demoControlsEnabled(),
  };
}

export type CompanyState = ReturnType<typeof companyState>;
