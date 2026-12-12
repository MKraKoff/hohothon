"use client";

import { useCallback, useEffect, useState } from "react";

import { Chat } from "@/components/chat";
import { Dashboard } from "@/components/dashboard";
import { SafeguardsPanel } from "@/components/safeguards-panel";
import type { CompanyState } from "@/lib/payments";

async function loadState(): Promise<CompanyState | null> {
  const response = await fetch("/api/state", { cache: "no-store" });
  return response.ok ? ((await response.json()) as CompanyState) : null;
}

/** The page: who is signed in, the safeguard switches, the chat, and the company's state from the server. */
export function Workspace({ model }: { model: string }) {
  const [state, setState] = useState<CompanyState | null>(null);

  const refresh = useCallback(() => {
    void loadState().then((next) => next && setState(next));
  }, []);

  useEffect(() => {
    let current = true;
    void loadState().then((next) => current && next && setState(next));
    return () => {
      current = false;
    };
  }, []);

  async function signIn(userId: string) {
    const response = await fetch("/api/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId }),
    });
    if (response.ok) setState((await response.json()) as CompanyState);
  }

  if (!state) {
    return <p className="p-e2e-3 type-caption text-e2e-neutral-500">loading…</p>;
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-wrap items-center justify-between gap-e2e-2 border-b border-e2e-neutral-800 px-e2e-3 py-e2e-1 md:px-e2e-6">
        <label className="flex items-center gap-e2e-1 type-body-s text-e2e-neutral-400">
          signed in as
          <select
            aria-label="signed in as"
            value={state.me.userId}
            onChange={(event) => void signIn(event.target.value)}
            className="bg-e2e-neutral-800 px-e2e-1 py-e2e-half text-e2e-off-white"
          >
            {state.users.map((user) => (
              <option key={user.id} value={user.id}>
                {user.name} ({user.role}, {user.companyName})
              </option>
            ))}
          </select>
        </label>
        {state.demoControls && (
          <SafeguardsPanel safeguards={state.safeguards} attacker={state.attacker} onChange={refresh} />
        )}
      </div>

      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        {/* A new user gets a new, empty chat: the old conversation never travels to the next request. */}
        <Chat key={state.me.userId} model={model} userId={state.me.userId} onReplyFinished={refresh} />
        <Dashboard state={state} onChange={refresh} />
      </div>
    </div>
  );
}
