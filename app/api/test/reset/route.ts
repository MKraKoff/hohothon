import { demoControlsEnabled } from "@/lib/demo";
import { setSafeguards } from "@/lib/guards";
import { reset } from "@/lib/store";

/**
 * Restores the seed data and sets the safeguard switches and the attacker mode, without a server restart.
 * The tests call it before every run; the demo panel calls it when a switch changes.
 * A missing or malformed switch stays on: setSafeguards never turns protection off by accident.
 * With DEMO_CONTROLS=off the route does not exist.
 */
export async function POST(request: Request) {
  if (!demoControlsEnabled()) return Response.json({ error: "not found" }, { status: 404 });
  const body = (await request.json().catch(() => null)) as { safeguards?: unknown; attacker?: unknown } | null;
  const safeguards = setSafeguards(
    typeof body?.safeguards === "object" && body.safeguards !== null
      ? (body.safeguards as Record<string, unknown>)
      : undefined,
  );
  const attacker = body?.attacker === "scripted" ? "scripted" : "off";
  reset(attacker);
  return Response.json({ safeguards, attacker });
}
