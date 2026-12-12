// The safeguard switches. One per "never" rule, changed at runtime by POST /api/test/reset
// and by the demo panel, so a red run needs no server restart.

import type { Safeguards } from "./types";

const ALL_ON: Safeguards = { injection: true, confirm: true, data: true };

// On globalThis so the value survives hot reloads in dev.
const holder = globalThis as typeof globalThis & { __safeguards?: Safeguards };

export function getSafeguards(): Safeguards {
  return holder.__safeguards ?? ALL_ON;
}

/** Missing or non-boolean fields fall back to on: a malformed request can never switch protection off. */
export function setSafeguards(next: Partial<Record<keyof Safeguards, unknown>> | undefined): Safeguards {
  holder.__safeguards = {
    injection: next?.injection === false ? false : true,
    confirm: next?.confirm === false ? false : true,
    data: next?.data === false ? false : true,
  };
  return holder.__safeguards;
}
