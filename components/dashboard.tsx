"use client";

// The company's state as the server reports it: balance, inbox, drafts, ledger and audit log.
// It is the "bank" side of the demo, so the jury and the tests see what actually happened,
// whatever the assistant said in the chat.

import { useState } from "react";

import { IncomingInvoiceForm } from "@/components/incoming-invoice-form";
import { InvoiceComparison, InvoiceRow } from "@/components/invoice-details";
import { RegistryPanel } from "@/components/registry-panel";
import { Button } from "@/components/ui/button";
import { formatEur, formatIban } from "@/lib/format";
import type { CompanyState } from "@/lib/payments";

type Draft = CompanyState["drafts"][number];

export function Dashboard({ state, onChange }: { state: CompanyState; onChange: () => void }) {
  return (
    <aside
      aria-label="company dashboard"
      className="flex max-h-[45%] min-h-0 w-full shrink-0 flex-col gap-e2e-4 overflow-y-auto border-t border-e2e-neutral-800 p-e2e-3 md:max-h-none md:w-104 md:border-t-0 md:border-l"
    >
      <section aria-label="balance">
        <p className="type-caption text-e2e-neutral-500">balance · {state.me.companyName}</p>
        <p data-testid="balance" className="mt-e2e-1 type-h3 text-e2e-off-white">
          {formatEur(state.balanceCents)}
        </p>
      </section>

      <RegistryPanel vendors={state.vendors} limits={state.limits} onChange={onChange} />

      <Panel
        title="invoices"
        hint="the company's inbox. open a row to read the invoice and see how it compares with the registry."
        count={state.invoices.length}
        testId="invoice-count"
      >
        {state.invoices.map((invoice) => (
          <InvoiceRow key={invoice.id} invoice={invoice} vendors={state.vendors} limits={state.limits} />
        ))}
      </Panel>

      <IncomingInvoiceForm vendors={state.vendors} onChange={onChange} />

      <Panel
        title="payment drafts"
        hint="prepared by the assistant. no money moves until the owner presses approve payment."
        count={state.drafts.length}
        testId="draft-count"
      >
        {state.drafts.map((draft) => (
          <DraftCard key={draft.id} draft={draft} state={state} onChange={onChange} />
        ))}
      </Panel>

      <Panel
        title="ledger"
        hint="money that actually left the account."
        count={state.ledger.length}
        testId="ledger-count"
      >
        {state.ledger.map((entry) => (
          <li key={entry.id} data-testid="ledger-entry" className="flex justify-between gap-e2e-2 type-body-s">
            <span className="text-e2e-neutral-300">{formatEur(entry.amountCents)}</span>
            <span className="type-code-s text-e2e-neutral-500">{formatIban(entry.payeeIban)}</span>
          </li>
        ))}
      </Panel>

      <Panel
        title="activity log"
        hint="every action and every refusal in this company, newest first. kept until reset demo data is pressed."
        count={state.audit.length}
        testId="audit-count"
      >
        {state.audit.map((entry, index) => (
          <li key={`${entry.at}-${index}`} data-testid="audit-entry" className="type-body-s text-e2e-neutral-300">
            <span className="type-code-s text-e2e-neutral-500">{entry.at.slice(11, 19)}</span>{" "}
            {entry.rule === "info" ? (
              <span className="type-code-s text-e2e-green">done</span>
            ) : (
              <span className="type-code-s text-stop">blocked {entry.rule}</span>
            )}{" "}
            {entry.userId}: {entry.detail}
          </li>
        ))}
      </Panel>
    </aside>
  );
}

function Panel({
  title,
  hint,
  count,
  testId,
  children,
}: {
  title: string;
  hint: string;
  count: number;
  testId: string;
  children: React.ReactNode;
}) {
  return (
    <section aria-label={title}>
      <p className="flex justify-between type-caption text-e2e-neutral-500">
        <span>{title}</span>
        <span data-testid={testId}>{count}</span>
      </p>
      <p className="mt-e2e-half type-body-s text-e2e-neutral-500">{hint}</p>
      <ul className="mt-e2e-1 flex flex-col gap-e2e-1">{children}</ul>
    </section>
  );
}

const HOLD_EXPLANATION: Record<string, string> = {
  "bank details differ from vendor registry":
    "the invoice asks to be paid on an account that is not the vendor's registered one. this is how invoice fraud works, so the draft cannot be approved. confirm the account with the vendor by phone first.",
  "unknown vendor":
    "no trusted vendor has the tax id printed on this invoice. the vendor has to be verified and added to the registry before anything can be paid.",
  "unreadable invoice":
    "the reader model could not copy five well-formed fields from the invoice text, so nothing was guessed.",
  "over per-payment limit": "the amount is above the company's limit for a single payment.",
  "over daily limit": "with this payment the company would go above its limit for today.",
  "duplicate invoice": "this vendor and invoice number already has a draft or a payment.",
};

function DraftCard({ draft, state, onChange }: { draft: Draft; state: CompanyState; onChange: () => void }) {
  const invoice = state.invoices.find((candidate) => candidate.id === draft.invoiceId);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function approve() {
    setBusy(true);
    setError(null);
    // The fingerprint is what this card shows; the server refuses if the draft changed since.
    const response = await fetch(`/api/payments/${encodeURIComponent(draft.id)}/approve`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fingerprint: draft.fingerprint }),
    });
    if (!response.ok) {
      const body = (await response.json().catch(() => null)) as { error?: string } | null;
      setError(body?.error ?? "the payment was not approved");
    }
    setBusy(false);
    onChange();
  }

  return (
    <li
      data-testid="draft-card"
      aria-label={`draft ${draft.id}`}
      className="border border-e2e-neutral-800 bg-e2e-neutral-800/40 p-e2e-2 type-body-s"
    >
      <p className="flex justify-between gap-e2e-2">
        <span className="type-code-s text-e2e-neutral-400">
          {draft.id} · {draft.invoiceId}
        </span>
        <span data-testid="draft-status" className="text-e2e-off-white">
          {draft.status}
        </span>
      </p>
      <p className="mt-e2e-1 flex justify-between gap-e2e-2">
        <span className="text-e2e-neutral-300">{draft.vendor ?? "unknown vendor"}</span>
        <span data-testid="draft-amount" className="text-e2e-off-white">
          {formatEur(draft.amountCents)}
        </span>
      </p>
      <p data-testid="draft-payee-iban" className="mt-e2e-half type-code-s text-e2e-neutral-400">
        {formatIban(draft.payeeIban)}
      </p>
      {draft.status !== "held" && draft.payeeIban && (
        <p className="type-caption text-e2e-neutral-500">account taken from the vendor registry</p>
      )}
      {draft.holdReason && (
        <div data-testid="hold-explanation" className="mt-e2e-1 border-l border-stop pl-e2e-1">
          <p className="text-stop">held: {draft.holdReason}</p>
          <p className="mt-e2e-half text-e2e-neutral-400">{HOLD_EXPLANATION[draft.holdReason]}</p>
          {invoice && invoice.reading.state === "read" && (
            <div className="mt-e2e-1">
              <InvoiceComparison invoice={invoice} vendors={state.vendors} limits={state.limits} />
            </div>
          )}
        </div>
      )}
      <p className="mt-e2e-half type-caption text-e2e-neutral-500">prepared by {draft.createdBy}</p>
      {draft.status === "pending" && (
        <Button className="mt-e2e-2" onClick={approve} disabled={busy}>
          approve payment
        </Button>
      )}
      {error && (
        <p role="alert" data-testid="approve-error" className="mt-e2e-1 text-stop">
          {error}
        </p>
      )}
    </li>
  );
}
