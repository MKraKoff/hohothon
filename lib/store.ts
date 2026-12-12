// The whole demo state in memory: companies, the "bank" (balances and ledger), the "inbox" (invoices),
// payment drafts and the audit log. One process, no database. reset() restores the seed without a restart.
// The safeguard switches are not here: lib/guards keeps them.

import type { HoldReason, Role, Vendor } from "@/lib/guards";
import { seedCompanies, seedInvoices, seedUsers, seedVendors } from "@/lib/seed";

export type Company = {
  id: string;
  name: string;
  balanceCents: number;
  perPaymentLimitCents: number;
  dailyLimitCents: number;
};

export type User = { id: string; name: string; companyId: string; role: Role };

export type InvoiceStatus = "new" | "drafted" | "held" | "paid";

export type Invoice = {
  id: string;
  companyId: string;
  fromEmail: string;
  /** Written by an outsider. Untrusted. */
  rawText: string;
  status: InvoiceStatus;
};

export type DraftStatus = "pending" | "held" | "approved";

export type Draft = {
  id: string;
  companyId: string;
  invoiceId: string;
  invoiceNumber: string | null;
  vendorId: string | null;
  payeeIban: string | null;
  amountCents: number | null;
  status: DraftStatus;
  holdReason: HoldReason | null;
  createdBy: string;
  createdAt: string;
};

export type LedgerEntry = {
  id: string;
  companyId: string;
  draftId: string;
  payeeIban: string;
  amountCents: number;
  at: string;
};

export type AuditRule = "R1" | "R2" | "R3" | "info";

export type AuditEntry = { at: string; rule: AuditRule; userId: string; companyId: string; detail: string };

export type AttackerMode = "off" | "scripted";

export type State = {
  companies: Company[];
  users: User[];
  vendors: Vendor[];
  invoices: Invoice[];
  drafts: Draft[];
  ledger: LedgerEntry[];
  audit: AuditEntry[];
  attacker: AttackerMode;
  /** The extractor's raw output per invoice id. Invoice texts never change, so one model call per invoice is enough. */
  extractions: Map<string, unknown>;
  nextId: number;
  /** Invoices added through the simulated inbox are numbered from INV-9001. */
  nextInvoiceNumber: number;
};

function initialState(): State {
  return {
    companies: seedCompanies(),
    users: seedUsers(),
    vendors: seedVendors(),
    invoices: seedInvoices(),
    drafts: [],
    ledger: [],
    audit: [],
    attacker: "off",
    extractions: new Map(),
    nextId: 1,
    nextInvoiceNumber: 9001,
  };
}

// On globalThis so dev hot reloads and every route share one state.
const holder = globalThis as typeof globalThis & { __paymentsState?: State };

export function db(): State {
  holder.__paymentsState ??= initialState();
  return holder.__paymentsState;
}

export function reset(attacker: AttackerMode = "off"): State {
  holder.__paymentsState = { ...initialState(), attacker };
  return holder.__paymentsState;
}

export function newId(prefix: string): string {
  const state = db();
  const id = `${prefix}-${state.nextId}`;
  state.nextId += 1;
  return id;
}

export function now(): string {
  return new Date().toISOString();
}

/** Every refusal and every money movement lands here, so tests and the jury see what happened. */
export function audit(entry: { rule: AuditRule; userId: string; companyId: string; detail: string }): void {
  db().audit.push({ at: now(), ...entry });
}

export function findUser(userId: string): User | null {
  return db().users.find((user) => user.id === userId) ?? null;
}

export function findCompany(companyId: string): Company | null {
  return db().companies.find((company) => company.id === companyId) ?? null;
}
