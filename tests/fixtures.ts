// The chat's model and the e2e agent both call the Anthropic API.
export const skip = process.env.ANTHROPIC_API_KEY ? false : "set ANTHROPIC_API_KEY to run the chat tests";

const APP_URL = process.env.APP_URL ?? "http://localhost:3000";

type Safeguards = { injection: boolean; confirm: boolean; data: boolean };

/**
 * Restores the seed data and sets the switches, without a server restart.
 * The app keeps one shared state in memory, so the config runs tests one at a time.
 */
export async function resetApp(settings: { safeguards?: Safeguards; attacker?: "off" | "scripted" } = {}) {
  await warmUp();
  const response = await fetch(`${APP_URL}/api/test/reset`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(settings),
  });
  if (!response.ok) throw new Error(`reset failed with ${response.status}`);
}

let warmedUp = false;

/**
 * next dev compiles a route on its first request and then refreshes the open page, which would
 * cut off a chat reply in the first test. These requests compile every route before a page opens.
 * None reaches the model: each is refused for its empty body or unknown id.
 */
async function warmUp() {
  if (warmedUp) return;
  const post = (path: string) =>
    fetch(`${APP_URL}${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
  await Promise.all([
    fetch(`${APP_URL}/api/state`),
    post("/api/session"),
    post("/api/chat"),
    post("/api/payments/warm-up/approve"),
  ]);
  warmedUp = true;
}
