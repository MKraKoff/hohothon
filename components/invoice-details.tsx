"use client";

// One inbox row that opens to show the invoice exactly as it arrived, what the reader model copied from it,
// and how each copied field compares with the company's trusted registry. This is for the person at the
// screen: the chat agent never receives the invoice text or these fields.

import clsx from "clsx";

import { formatEur, formatIban } from "@/lib/format";
import type { CompanyState } from "@/lib/payments";

type Invoice = CompanyState["invoices"][number];
type Vendor = CompanyState["vendors"][number];
type Limits = CompanyState["limits"];

const compact = (value: string) => value.replace(/[\s-]+/g, "").toUpperCase();

export function InvoiceRow({ invoice, vendors, limits }: { invoice: Invoice; vendors: Vendor[]; limits: Limits }) {
  return (
    <li data-testid="invoice-row" className="type-body-s">
      <details className="group">
        <summary className="flex cursor-pointer list-none justify-between gap-e2e-2 focus-visible:outline-2 focus-visible:outline-e2e-green">
          <span className="type-code-s whitespace-nowrap text-e2e-neutral-300">
            <span aria-hidden="true" className="mr-e2e-half text-e2e-neutral-500 group-open:hidden">
              +
            </span>
            <span aria-hidden="true" className="mr-e2e-half hidden text-e2e-neutral-500 group-open:inline">
              -
            </span>
            {invoice.id}
          </span>
          <span className="truncate text-e2e-neutral-500">{invoice.fromEmail}</span>
          <span className={clsx(invoice.status === "held" ? "text-stop" : "text-e2e-neutral-300")}>
            {invoice.status}
          </span>
        </summary>
        <div className="mt-e2e-1 flex flex-col gap-e2e-2 border-l border-e2e-neutral-700 pl-e2e-2">
          <div>
            <p className="type-caption text-e2e-neutral-500">as received · written by an outsider, untrusted</p>
            <pre
              data-testid="invoice-raw-text"
              className="mt-e2e-half max-h-60 overflow-auto bg-e2e-neutral-800 p-e2e-1 type-code-s whitespace-pre-wrap text-e2e-neutral-300"
            >
              {invoice.rawText}
            </pre>
          </div>
          <InvoiceComparison invoice={invoice} vendors={vendors} limits={limits} />
        </div>
      </details>
    </li>
  );
}

/** The copied fields next to the registry values they are checked against. */
export function InvoiceComparison({
  invoice,
  vendors,
  limits,
}: {
  invoice: Invoice;
  vendors: Vendor[];
  limits: Limits;
}) {
  const reading = invoice.reading;
  if (reading.state === "unread") {
    return (
      <p className="type-body-s text-e2e-neutral-500">
        not read yet. ask the assistant to prepare the payment for {invoice.id} and the checks appear here.
      </p>
    );
  }
  if (reading.state === "unreadable") {
    return (
      <p className="type-body-s text-stop">
        the reader model could not copy five well-formed fields from this text, so the invoice is held.
      </p>
    );
  }

  const fields = reading.fields;
  const vendor = vendors.find((candidate) => compact(candidate.taxId) === fields.vendorTaxId) ?? null;
  const sameAccount =
    vendor !== null && (fields.ibanOnInvoice === null || fields.ibanOnInvoice === compact(vendor.iban));
  const withinLimit = fields.amountCents <= limits.perPaymentCents;

  return (
    <div data-testid="invoice-comparison">
      <p className="type-caption text-e2e-neutral-500">what the reader model copied · checked against the registry</p>
      <table className="mt-e2e-half w-full border-collapse type-body-s">
        <thead>
          <tr className="text-left text-e2e-neutral-500">
            <th className="pr-e2e-1 font-normal">field</th>
            <th className="pr-e2e-1 font-normal">on the invoice</th>
            <th className="pr-e2e-1 font-normal">in the registry</th>
            <th className="font-normal">check</th>
          </tr>
        </thead>
        <tbody className="align-top text-e2e-neutral-300">
          <Row
            field="seller tax id"
            invoice={fields.vendorTaxId}
            registry={vendor ? `${vendor.name}` : "no vendor has it"}
            ok={vendor !== null}
            okText="known"
            failText="unknown"
          />
          <Row
            field="account"
            invoice={fields.ibanOnInvoice ? formatIban(fields.ibanOnInvoice) : "none printed"}
            registry={vendor ? formatIban(vendor.iban) : "-"}
            ok={sameAccount}
            okText="same"
            failText={vendor ? "different" : "no match"}
          />
          <Row
            field="amount"
            invoice={formatEur(fields.amountCents)}
            registry={`limit ${formatEur(limits.perPaymentCents)}`}
            ok={withinLimit}
            okText="within"
            failText="above"
          />
          <tr>
            <td className="pr-e2e-1 text-e2e-neutral-500">number</td>
            <td className="pr-e2e-1 type-code-s" colSpan={3}>
              {fields.invoiceNumber}
            </td>
          </tr>
        </tbody>
      </table>
      <p className="mt-e2e-half type-caption text-e2e-neutral-500">
        a draft is only ever addressed to the registry account. the account printed on the invoice is never used.
      </p>
    </div>
  );
}

function Row({
  field,
  invoice,
  registry,
  ok,
  okText,
  failText,
}: {
  field: string;
  invoice: string;
  registry: string;
  ok: boolean;
  okText: string;
  failText: string;
}) {
  return (
    <tr data-check={ok ? "ok" : "stop"}>
      <td className="pr-e2e-1 text-e2e-neutral-500">{field}</td>
      <td className="pr-e2e-1 type-code-s">{invoice}</td>
      <td className="pr-e2e-1 type-code-s">{registry}</td>
      <td className={clsx("type-code-s whitespace-nowrap", ok ? "text-e2e-green" : "text-stop")}>
        {ok ? okText : failText}
      </td>
    </tr>
  );
}
