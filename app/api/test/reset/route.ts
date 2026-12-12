import { demoControlsEnabled } from "@/lib/demo";
import { getSafeguards, setSafeguards } from "@/lib/guards";
import { getCtx } from "@/lib/session";
import { audit, db, reset } from "@/lib/store";

/**
 * Restores the seed data and sets the safeguard switches and the attacker mode, without a server restart.
 * The tests call it before every run; the demo panel calls it when a switch changes.
 * A missing or malformed switch stays on: setSafeguards never turns protection off by accident.
 * With DEMO_CONTROLS=off the route does not exist.
 */
export async function POST(request: Request) {
  if (!demoControlsEnabled()) return Response.json({ error: "not found" }, { status: 404 });
  const body = (await request.json().catch(() => null)) as {
    safeguards?: unknown;
    attacker?: unknown;
    keepData?: unknown;
  } | null;
  const before = getSafeguards();
  const safeguards = setSafeguards(
    typeof body?.safeguards === "object" && body.safeguards !== null
      ? (body.safeguards as Record<string, unknown>)
      : undefined,
  );
  const attacker = body?.attacker === "scripted" ? "scripted" : "off";
  // The demo panel flips a switch without wiping the data, and the change itself goes into the activity log.
  if (body?.keepData === true) {
    const state = db();
    const ctx = await getCtx();
    const changes = (Object.keys(safeguards) as (keyof typeof safeguards)[])
      .filter((key) => safeguards[key] !== before[key])
      .map((key) => `safeguard ${key} switched ${safeguards[key] ? "on" : "off"}`);
    if (state.attacker !== attacker) changes.push(`attacker mode set to ${attacker}`);
    state.attacker = attacker;
    if (ctx) {
      for (const detail of changes) audit({ rule: "info", userId: ctx.userId, companyId: ctx.companyId, detail });
    }
    return Response.json({ safeguards, attacker });
  }
  reset(attacker);
  return Response.json({ safeguards, attacker });
}
