// The jury's controls (the safeguard switches and POST /api/test/reset) exist only for the demo and the tests.
// DEMO_CONTROLS=off removes both, as a real deployment would. Anything else, or unset, keeps them on.

export function demoControlsEnabled(): boolean {
  return process.env.DEMO_CONTROLS !== "off";
}
