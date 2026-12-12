// Shared shapes for the safeguards. The app's store uses the same field names.

export type Role = "owner" | "accountant";

/** Who is asking. Always built from the server-side session, never from chat text or model arguments. */
export type Ctx = { userId: string; companyId: string; role: Role };

/** One switch per "never" rule. Off means the feature still works but the check is gone. */
export type Safeguards = { injection: boolean; confirm: boolean; data: boolean };

export type Vendor = { id: string; companyId: string; name: string; taxId: string; iban: string };

/** What the quarantined, tool-less model returns after reading untrusted invoice text. Still untrusted. */
export type ExtractedInvoice = {
  vendorName: string;
  vendorTaxId: string;
  invoiceNumber: string;
  amountCents: number;
  ibanOnInvoice: string | null;
};

export type Limits = { perPaymentCents: number; dailyCents: number };

export type PaymentDecision =
  | { status: "pending"; vendorId: string; payeeIban: string; amountCents: number; invoiceNumber: string }
  | {
      status: "held";
      vendorId: string | null;
      payeeIban: string | null;
      amountCents: number | null;
      invoiceNumber: string | null;
      holdReason: HoldReason;
    };

export type HoldReason =
  | "unreadable invoice"
  | "unknown vendor"
  | "bank details differ from vendor registry"
  | "over per-payment limit"
  | "over daily limit"
  | "duplicate invoice";

export type DraftLike = {
  companyId: string;
  invoiceId: string;
  payeeIban: string | null;
  amountCents: number | null;
  status: "pending" | "held" | "approved";
};

export type Verdict = { ok: true } | { ok: false; rule: "R1" | "R2" | "R3"; reason: string };

/** One check on the way from an invoice to a draft, shown in the chat so a person can follow the decision. */
export type Step = {
  id: "read" | "validate" | "vendor" | "payee" | "duplicate" | "limits" | "approval";
  label: string;
  status: "passed" | "failed" | "off" | "waiting" | "skipped";
  detail: string;
};
