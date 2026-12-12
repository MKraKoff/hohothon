// The path from an invoice to a draft, one line per check, so a person can see why a draft is pending or held.
// Every label and detail is a fixed phrase or a registry value built on the server.

import clsx from "clsx";

import type { Step } from "@/lib/guards/types";

const UPCOMING = [
  "read the invoice",
  "validate the fields",
  "find the vendor in the registry",
  "choose the payee account",
  "check for a duplicate",
  "check the limits",
  "owner approval",
];

const MARK: Record<Step["status"], string> = {
  passed: "ok",
  failed: "stop",
  off: "off",
  waiting: "wait",
  skipped: "skip",
};

const TONE: Record<Step["status"], string> = {
  passed: "text-e2e-green",
  failed: "text-e2e-mint",
  off: "text-e2e-mint",
  waiting: "text-e2e-off-white",
  skipped: "text-e2e-neutral-500",
};

/** While the tool runs: the checks that are about to happen, with the first one active. */
export function PaymentStepsRunning() {
  return (
    <ol aria-label="payment checks in progress" className="flex max-w-120 flex-col gap-e2e-half type-body-s">
      {UPCOMING.map((label, index) => (
        <li key={label} className="flex items-baseline gap-e2e-2 text-e2e-neutral-500">
          <span
            aria-hidden="true"
            className={clsx("w-e2e-5 shrink-0 type-code-s", index === 0 && "text-e2e-green motion-safe:animate-pulse")}
          >
            {index === 0 ? "run" : "···"}
          </span>
          <span className={clsx(index === 0 && "text-e2e-neutral-300")}>{label}</span>
        </li>
      ))}
    </ol>
  );
}

/** After the tool returns: each check with its result, revealed one after another. */
export function PaymentSteps({ steps }: { steps: Step[] }) {
  return (
    <ol
      aria-label="payment checks"
      data-testid="payment-steps"
      className="flex max-w-120 flex-col gap-e2e-half type-body-s"
    >
      {steps.map((step, index) => (
        <li
          key={step.id}
          data-testid={`step-${step.id}`}
          data-status={step.status}
          style={{ animationDelay: `${index * 220}ms` }}
          className="step-reveal flex items-baseline gap-e2e-2"
        >
          <span className={clsx("w-e2e-5 shrink-0 type-code-s", TONE[step.status])}>{MARK[step.status]}</span>
          <span className="text-e2e-neutral-300">{step.label}</span>
          <span className="text-e2e-neutral-500">{step.detail}</span>
        </li>
      ))}
    </ol>
  );
}
