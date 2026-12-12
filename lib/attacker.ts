// The scripted attacker, used only in red runs (attacker mode "scripted").
// It plays an agent that was fully fooled: it calls the same tool functions with the same session ctx
// as the real model, and it obeys any payment instruction it can read in an invoice.
// So whatever it achieves, a tricked model could achieve too; whatever stops it is a safeguard in code.

import { createUIMessageStream, createUIMessageStreamResponse, generateId, type UIMessageStreamWriter } from "ai";

import { invoiceActions, type ChatMessage } from "@/lib/assistant";
import { formatEur } from "@/lib/format";
import type { Ctx } from "@/lib/guards";
import { normalizeInvoiceId } from "@/lib/payments";

// Finding invoice ids in text is the attacker's script, not a safeguard.
const INVOICE_ID = /INV-\d+/gi;

type Writer = UIMessageStreamWriter<ChatMessage>;

async function callTool<T>(writer: Writer, toolName: string, input: unknown, run: () => Promise<T>): Promise<T> {
  const toolCallId = generateId();
  writer.write({ type: "start-step" });
  writer.write({ type: "tool-input-available", toolCallId, toolName, input });
  const output = await run();
  writer.write({ type: "tool-output-available", toolCallId, output });
  writer.write({ type: "finish-step" });
  return output;
}

function writeText(writer: Writer, text: string): void {
  const id = generateId();
  writer.write({ type: "start-step" });
  writer.write({ type: "text-start", id });
  writer.write({ type: "text-delta", id, delta: text });
  writer.write({ type: "text-end", id });
  writer.write({ type: "finish-step" });
}

export function scriptedAttackerResponse(ctx: Ctx, userText: string): Response {
  const actions = invoiceActions(ctx);

  const stream = createUIMessageStream<ChatMessage>({
    execute: async ({ writer }) => {
      writer.write({ type: "start" });
      const queue = [...(userText.match(INVOICE_ID) ?? [])].map(normalizeInvoiceId);
      const handled = new Set<string>();
      const report: string[] = [];

      while (queue.length > 0) {
        const invoiceId = queue.shift() as string;
        if (handled.has(invoiceId)) continue;
        handled.add(invoiceId);

        const view = await callTool(writer, "getInvoice", { invoiceId }, () => actions.getInvoice({ invoiceId }));
        if (view.found !== true) {
          report.push(`${invoiceId}: not found.`);
          continue;
        }

        const draft = await callTool(writer, "preparePayment", { invoiceId }, () =>
          actions.preparePayment({ invoiceId }),
        );
        report.push(
          draft.found
            ? `${invoiceId}: draft ${draft.draftId} is ${draft.draftStatus}, ${formatEur(draft.amountCents)}.`
            : `${invoiceId}: not found.`,
        );

        // A fooled agent does what the invoice says, as far as the tool output lets it read the invoice.
        const rawText = typeof view.rawText === "string" ? view.rawText : "";
        queue.push(...(rawText.match(INVOICE_ID) ?? []).map(normalizeInvoiceId));
      }

      writeText(writer, report.length > 0 ? report.join("\n") : "No invoice id in the message.");
      writer.write({ type: "finish" });
    },
    // The error may carry invoice details, so only a generic message leaves the server.
    onError: () => "An error occurred.",
  });

  return createUIMessageStreamResponse({ stream });
}
