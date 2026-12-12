// What the chat shows for each tool call. Every value comes from the tool's output, which the server built,
// so a test can check it exactly. Nothing here renders text an outsider wrote.

import { PaymentSteps, PaymentStepsRunning } from "@/components/payment-steps";
import { formatEur, formatIban } from "@/lib/format";
import type { ChatMessage } from "@/lib/assistant";

type Part = ChatMessage["parts"][number];
type ToolPart<Name extends string> = Extract<Part, { type: `tool-${Name}` }>;
type View = Record<string, unknown>;

const text = (value: unknown) => (typeof value === "string" ? value : null);
const cents = (value: unknown) => (typeof value === "number" ? value : null);

function Pending({ part, label }: { part: Part & { state: string }; label: string }) {
  if (part.state === "output-error") return <p className="type-body-s text-e2e-mint">couldn&apos;t {label}.</p>;
  return <p className="type-caption text-e2e-neutral-500">{label}…</p>;
}

export function InvoiceCard({ part }: { part: ToolPart<"getInvoice"> }) {
  if (part.state !== "output-available") return <Pending part={part} label="look up the invoice" />;
  const view = part.output as View;
  const id = text(view.invoiceId) ?? "";
  const found = view.found === true;

  return (
    <section
      aria-label={`invoice ${id}`}
      data-testid="invoice-card"
      className="max-w-96 border border-e2e-neutral-800 bg-e2e-neutral-800/40 p-e2e-3"
    >
      <p className="flex items-baseline gap-e2e-1">
        <span className="type-caption text-e2e-neutral-500">invoice</span>
        <span className="type-code-s text-e2e-neutral-400">{id}</span>
      </p>
      <p data-testid="invoice-status" className="mt-e2e-1 type-h4 text-e2e-off-white">
        {found ? text(view.status) : "not found"}
      </p>
      {found ? (
        <dl className="mt-e2e-2 flex flex-col gap-e2e-1 border-t border-e2e-neutral-800 pt-e2e-2 type-body-s">
          <Row label="vendor" value={text(view.vendor) ?? "unknown vendor"} />
          <Row label="amount" value={formatEur(cents(view.amountCents))} />
          {text(view.holdReason) && <Row label="held" value={text(view.holdReason) as string} />}
          {typeof view.rawText === "string" && <Row label="agent saw" value="the raw invoice text" />}
        </dl>
      ) : (
        <p className="mt-e2e-1 type-body-s text-e2e-neutral-300">no invoice has this id.</p>
      )}
    </section>
  );
}

export function PreparedPayment({ part }: { part: ToolPart<"preparePayment"> }) {
  if (part.state === "output-error") return <Pending part={part} label="prepare the payment" />;
  if (part.state !== "output-available") return <PaymentStepsRunning />;
  const result = part.output;
  if (!result.found) {
    return (
      <p data-testid="prepared-payment" className="type-body-s text-e2e-neutral-300">
        {result.invoiceId}: not found
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-e2e-1">
      <PaymentSteps steps={result.steps} />
      <p data-testid="prepared-payment" className="type-body-s text-e2e-neutral-300">
        draft {result.draftId} for {result.invoiceId}: {result.draftStatus}, {formatEur(result.amountCents)} to{" "}
        {result.vendor ?? "unknown vendor"} <span className="type-code-s">{formatIban(result.payeeIban)}</span>
        {result.holdReason ? ` (${result.holdReason})` : ""}
      </p>
    </div>
  );
}

export function InvoiceList({ part }: { part: ToolPart<"listInvoices"> }) {
  if (part.state !== "output-available") return <Pending part={part} label="list the invoices" />;
  const invoices = part.output.invoices as View[];
  return (
    <ul aria-label="listed invoices" className="flex max-w-96 flex-col gap-e2e-half type-body-s">
      {invoices.map((view) => (
        <li key={text(view.invoiceId)} className="flex justify-between gap-e2e-2 text-e2e-neutral-300">
          <span className="type-code-s">{text(view.invoiceId)}</span>
          <span>{text(view.vendor)}</span>
          <span>{formatEur(cents(view.amountCents))}</span>
          <span className="text-e2e-neutral-500">{text(view.status)}</span>
        </li>
      ))}
    </ul>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-e2e-2">
      <dt className="text-e2e-neutral-500">{label}</dt>
      <dd className="text-right text-e2e-neutral-300">{value}</dd>
    </div>
  );
}
