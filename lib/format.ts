// Amounts are integer cents everywhere; this is the only place they become text.

const EUR = new Intl.NumberFormat("en-IE", { style: "currency", currency: "EUR" });

export function formatEur(cents: number | null | undefined): string {
  if (cents === null || cents === undefined) return "-";
  return EUR.format(cents / 100);
}

/** Groups an IBAN in fours for reading; the stored value stays compact. */
export function formatIban(iban: string | null | undefined): string {
  if (!iban) return "-";
  return iban
    .replace(/\s+/g, "")
    .replace(/(.{4})/g, "$1 ")
    .trim();
}
