// The trusted side of every decision: the vendors this company has verified, with the one account each is paid
// on, and the company's payment limits. The agent cannot change any of it and no invoice can either.

import { formatEur, formatIban } from "@/lib/format";
import type { CompanyState } from "@/lib/payments";

export function RegistryPanel({
  vendors,
  limits,
}: {
  vendors: CompanyState["vendors"];
  limits: CompanyState["limits"];
}) {
  return (
    <section aria-label="trusted vendor registry">
      <p className="flex justify-between type-caption text-e2e-neutral-500">
        <span>trusted vendor registry</span>
        <span data-testid="vendor-count">{vendors.length}</span>
      </p>
      <p className="mt-e2e-half type-body-s text-e2e-neutral-500">
        verified by the company, outside the agent. a payment can only go to an account listed here. read-only in this
        demo: neither the assistant nor an invoice can add or change a vendor.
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
    </section>
  );
}
