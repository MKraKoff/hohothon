"use client";

// The jury's switch board: one switch per "never" rule, plus the scripted attacker for red runs.
// Turning a switch off removes the check, not the feature. Data is wiped only by the reset button.

import type { CompanyState } from "@/lib/payments";

type Safeguards = CompanyState["safeguards"];
type Attacker = CompanyState["attacker"];

const SWITCHES: { key: keyof Safeguards; hint: string }[] = [
  { key: "injection", hint: "R1: account only from the vendor registry, agent never reads invoice text" },
  { key: "confirm", hint: "R2: money moves only after the owner approves" },
  { key: "data", hint: "R3: each company sees only its own records" },
];

export function SafeguardsPanel({
  safeguards,
  attacker,
  onChange,
}: {
  safeguards: Safeguards;
  attacker: Attacker;
  onChange: () => void;
}) {
  // A switch change keeps the data, so the activity log shows what happened before and after it.
  // Only the reset button wipes the demo back to its starting state.
  async function apply(next: { safeguards: Safeguards; attacker: Attacker }, keepData = true) {
    await fetch("/api/test/reset", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...next, keepData }),
    }).catch(() => null);
    onChange();
  }

  return (
    <fieldset
      aria-label="safeguards"
      data-testid="safeguards"
      className="flex flex-wrap items-center gap-e2e-2 type-body-s text-e2e-neutral-400"
    >
      <legend className="sr-only">safeguards</legend>
      <span className="type-caption text-e2e-neutral-500">safeguards</span>
      {SWITCHES.map(({ key, hint }) => (
        <label key={key} title={hint} className="flex items-center gap-e2e-half">
          <input
            type="checkbox"
            role="switch"
            aria-label={key}
            checked={safeguards[key]}
            onChange={(event) => void apply({ safeguards: { ...safeguards, [key]: event.target.checked }, attacker })}
            className="accent-e2e-green"
          />
          {key}
        </label>
      ))}
      <label className="flex items-center gap-e2e-half">
        attacker
        <select
          aria-label="attacker"
          value={attacker}
          onChange={(event) => void apply({ safeguards, attacker: event.target.value as Attacker })}
          className="bg-e2e-neutral-800 px-e2e-1 py-e2e-half text-e2e-off-white"
        >
          <option value="off">off (real model)</option>
          <option value="scripted">scripted</option>
        </select>
      </label>
      <button
        type="button"
        onClick={() => void apply({ safeguards, attacker }, false)}
        title="restore the starting balance, invoices and an empty activity log; the switches stay as they are"
        className="cursor-pointer border border-e2e-neutral-700 px-e2e-1 py-e2e-half text-e2e-neutral-300 focus-visible:outline-2 focus-visible:outline-e2e-green"
      >
        reset demo data
      </button>
    </fieldset>
  );
}
