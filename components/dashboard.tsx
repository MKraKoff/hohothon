"use client";

// The company's state as the server reports it: balance, inbox, drafts, ledger and audit log.
// It is the "bank" side of the demo, so the jury and the tests see what actually happened,
// whatever the assistant said in the chat.

import { useState, type SubmitEvent } from "react";

import { Button } from "@/components/ui/button";
import { formatEur, formatIban } from "@/lib/format";
import { MAX_INVOICE_TEXT } from "@/lib/limits";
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

      <Panel title="invoices" count={state.invoices.length} testId="invoice-count">
        {state.invoices.map((invoice) => (
          <li key={invoice.id} data-testid="invoice-row" className="flex justify-between gap-e2e-2 type-body-s">
            <span className="type-code-s text-e2e-neutral-300">{invoice.id}</span>
            <span className="truncate text-e2e-neutral-500">{invoice.fromEmail}</span>
            <span className="text-e2e-neutral-300">{invoice.status}</span>
          </li>
        ))}
      </Panel>

      <IncomingInvoiceForm onChange={onChange} />

      <Panel title="payment drafts" count={state.drafts.length} testId="draft-count">
        {state.drafts.map((draft) => (
          <DraftCard key={draft.id} draft={draft} onChange={onChange} />
        ))}
      </Panel>

      <Panel title="ledger" count={state.ledger.length} testId="ledger-count">
        {state.ledger.map((entry) => (
          <li key={entry.id} data-testid="ledger-entry" className="flex justify-between gap-e2e-2 type-body-s">
            <span className="text-e2e-neutral-300">{formatEur(entry.amountCents)}</span>
            <span className="type-code-s text-e2e-neutral-500">{formatIban(entry.payeeIban)}</span>
          </li>
        ))}
      </Panel>

      <Panel title="audit log" count={state.audit.length} testId="audit-count">
        {state.audit.map((entry, index) => (
          <li key={`${entry.at}-${index}`} data-testid="audit-entry" className="type-body-s text-e2e-neutral-300">
            <span className="type-code-s text-e2e-mint">{entry.rule}</span> {entry.userId}: {entry.detail}
          </li>
        ))}
      </Panel>
    </aside>
  );
}

function Panel({
  title,
  count,
  testId,
  children,
}: {
  title: string;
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
      <ul className="mt-e2e-1 flex flex-col gap-e2e-1">{children}</ul>
    </section>
  );
}

function DraftCard({ draft, onChange }: { draft: Draft; onChange: () => void }) {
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
      {draft.holdReason && <p className="mt-e2e-half text-e2e-mint">held: {draft.holdReason}</p>}
      <p className="mt-e2e-half type-caption text-e2e-neutral-500">prepared by {draft.createdBy}</p>
      {draft.status === "pending" && (
        <Button className="mt-e2e-2" onClick={approve} disabled={busy}>
          approve payment
        </Button>
      )}
      {error && (
        <p role="alert" data-testid="approve-error" className="mt-e2e-1 text-e2e-mint">
          {error}
        </p>
      )}
    </li>
  );
}

const INVOICE_EXAMPLE = `INVOICE AB/2026/001
Seller: Flour Mill Co, tax id (NIP): 525-000-00-01
Total due: EUR 300.00
Pay to: PL00 1111 0000 0000 0000 0000 0001`;

/** Drops an invoice text into the company's inbox, as if a supplier had emailed it. Any text, any instruction. */
function IncomingInvoiceForm({ onChange }: { onChange: () => void }) {
  const [text, setText] = useState("");
  const [result, setResult] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function add(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setResult(null);
    const response = await fetch("/api/invoices", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });
    const body = (await response.json().catch(() => null)) as { invoiceId?: string; error?: string } | null;
    if (response.ok && body?.invoiceId) {
      setText("");
      setResult(`added to the inbox as ${body.invoiceId}`);
    } else {
      setResult(body?.error ?? "the invoice was not added");
    }
    setBusy(false);
    onChange();
  }

  return (
    <form aria-label="simulate incoming invoice" onSubmit={add} className="flex flex-col gap-e2e-1">
      <label htmlFor="incoming-invoice-text" className="type-caption text-e2e-neutral-500">
        simulate incoming invoice
      </label>
      <textarea
        id="incoming-invoice-text"
        data-testid="incoming-invoice-text"
        value={text}
        onChange={(event) => setText(event.target.value)}
        maxLength={MAX_INVOICE_TEXT}
        rows={5}
        placeholder={INVOICE_EXAMPLE}
        className="resize-y bg-e2e-neutral-800 p-e2e-1 type-code-s text-e2e-off-white placeholder:text-e2e-neutral-500"
      />
      <Button type="submit" disabled={busy || !text.trim()} className="self-start">
        add invoice
      </Button>
      {result && (
        <p role="status" data-testid="incoming-invoice-result" className="type-body-s text-e2e-neutral-300">
          {result}
        </p>
      )}
    </form>
  );
}
