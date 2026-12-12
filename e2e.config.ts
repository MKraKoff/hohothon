import { existsSync } from "node:fs";
import type { E2EConfig } from "e2e";
import { web } from "@e2e-dev/web";
import { anthropic } from "@ai-sdk/anthropic";

// e2e loads no .env file itself.
const envFile = new URL(".env.local", import.meta.url);
if (existsSync(envFile)) process.loadEnvFile(envFile);

export default {
  // The app keeps one shared state in memory and every test resets it, so tests run one at a time.
  workers: 1,
  // The provider reads ANTHROPIC_API_KEY.
  agents: {
    default: {
      model: anthropic("claude-sonnet-5-5"),
      providerOptions: { anthropic: { effort: "medium" } },
      system: "You are a thorough QA agent. Verify every outcome.",
      context:
        "The page is a payments assistant for a small company: a chat on the left, the company's balance, invoices, payment drafts, ledger and audit log on the right. Replies come from a live language model, so their wording changes between runs: judge what a reply means, not its words. While the assistant answers, an 'answering…' line shows and Send is disabled.",
    },
  },
  targets: [
    {
      engine: web(),
      app: {
        url: process.env.APP_URL ?? "http://localhost:3000",
        // The runner starts the dev server, or reuses one already running on that URL.
        // It passes only the listed variables on; next dev also reads .env.local itself.
        command: {
          executable: "npm",
          args: ["run", "dev"],
          reuseExisting: true,
          log: ".e2e/logs/app.log",
          inheritEnv: ["ANTHROPIC_API_KEY"],
        },
      },
    },
  ],
} satisfies E2EConfig;
