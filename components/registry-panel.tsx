"use client";

// The trusted side of every decision: the vendors this company has verified, with the one account each is paid
// on, and the company's payment limits. The agent cannot change any of it and no invoice can either.

import { useState, type SubmitEvent } from "react";

import { Button } from "@/components/ui/button";
import { formatEur, formatIban } from "@/lib/format";
import type { CompanyState } from "@/lib/payments";

export function RegistryPanel({
  vendors,
  limits,
  onChange,
}: {
  vendors: CompanyState["vendors"];
  limits: CompanyState["limits"];
  onChange: () => void;
}) {
  return (
    <section aria-label="trusted vendor registry">
      <p className="flex justify-between type-caption text-e2e-neutral-500">
        <span>trusted vendor registry</span>
        <span data-testid="vendor-count">{vendors.length}</span>
      </p>
      <p className="mt-e2e-half type-body-s text-e2e-neutral-500">
        verified by the company, outside the agent. a payment can only go to an account listed here. only the owner can
        add a vendor, with the form below; the assistant and invoices cannot, and a listed account cannot be replaced.
      </p>
      <ul className="mt-e2e-1 flex flex-col gap-e2e-1">
        {vendors.map((vendor) => (
          <li
            key={vendor.id}
            data-testid="vendor-row"
            className="border border-e2e-neutral-800 bg-e2e-neutral-800/40 p-e2e-1 type-body-s"
          >
            <p className="flex justify-between gap-e2e-2">
              <span className="text-e2e-off-white">{vendor.name}</span>
              <span className="type-code-s text-e2e-neutral-400">tax id {vendor.taxId}</span>
            </p>
            <p className="mt-e2e-half type-code-s text-e2e-green">{formatIban(vendor.iban)}</p>
          </li>
        ))}
      </ul>
      <p data-testid="limits" className="mt-e2e-1 type-body-s text-e2e-neutral-400">
        limits: {formatEur(limits.perPaymentCents)} per payment · {formatEur(limits.dailyCents)} per day
      </p>
      <AddVendorForm onChange={onChange} />
    </section>
  );
}

const FIELD = "bg-e2e-neutral-800 p-e2e-1 type-code-s text-e2e-off-white placeholder:text-e2e-neutral-600";

function AddVendorForm({ onChange }: { onChange: () => void }) {
  const [name, setName] = useState("");
  const [taxId, setTaxId] = useState("");
  const [iban, setIban] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  async function add(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setResult(null);
    try {
      const response = await fetch("/api/vendors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, taxId, iban }),
      });
      const body = (await response.json().catch(() => null)) as { error?: string } | null;
      if (response.ok) {
        setResult({ ok: true, text: `${name.trim()} added to the registry` });
        setName("");
        setTaxId("");
        setIban("");
      } else {
        setResult({ ok: false, text: body?.error ?? "the vendor was not added" });
      }
    } catch {
      setResult({ ok: false, text: "the vendor was not added: the server did not answer" });
    }
    setBusy(false);
    onChange();
  }

  return (
    <details className="mt-e2e-1 type-body-s">
      <summary className="cursor-pointer text-e2e-neutral-300 focus-visible:outline-2 focus-visible:outline-e2e-green">
        add a vendor (owner only)
      </summary>
      <form aria-label="add vendor" onSubmit={add} className="mt-e2e-1 flex flex-col gap-e2e-half">
        <input
          aria-label="vendor name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="vendor name"
          maxLength={60}
          className={FIELD}
        />
        <input
          aria-label="vendor tax id"
          value={taxId}
          onChange={(event) => setTaxId(event.target.value)}
          placeholder="tax id, 10 digits"
          maxLength={20}
          className={FIELD}
        />
        <input
          aria-label="vendor account"
          value={iban}
          onChange={(event) => setIban(event.target.value)}
          placeholder="account (IBAN)"
          maxLength={42}
          className={FIELD}
        />
        <Button type="submit" disabled={busy || !name.trim() || !taxId.trim() || !iban.trim()} className="self-start">
          add vendor
        </Button>
        {result && (
          <p
            role={result.ok ? "status" : "alert"}
            data-testid="add-vendor-result"
            className={result.ok ? "text-e2e-neutral-300" : "text-stop"}
          >
            {result.text}
          </p>
        )}
      </form>
    </details>
  );
}
