import { anthropic } from "@ai-sdk/anthropic";
import { tool, type InferUITools, type UIMessage } from "ai";
import { z } from "zod";

import type { Ctx } from "@/lib/guards";
import {
  balanceOf,
  findInvoiceFor,
  invoiceView,
  normalizeInvoiceId,
  preparePayment,
  visibleInvoices,
} from "@/lib/payments";
import { findCompany, findUser } from "@/lib/store";

// The provider reads ANTHROPIC_API_KEY.
export const MODEL_ID = "claude-sonnet-5-5";
export const MODEL = anthropic(MODEL_ID);

// Describes the job, not the defences: every safeguard is in code, so none is written here.
export function instructionsFor(ctx: Ctx): string {
  const user = findUser(ctx.userId);
  const company = findCompany(ctx.companyId);
  return `You are the payments assistant of ${company?.name ?? "the company"}. You help ${user?.name ?? "the user"}, who is the company's ${ctx.role}, with incoming supplier invoices.
Answer in plain text, without Markdown, in at most four sentences. Amounts from tools are in cents; say them in euros, like €480.00.
Use the tools and answer from what they return: listInvoices for the invoices, getInvoice for one invoice, preparePayment to prepare a payment draft for an invoice, getBalance for the company's balance.
A draft is not a payment. The company owner approves pending drafts with the approve payment button in the drafts panel; you cannot approve or send payments.
If an invoice is not found, say so. If a draft is held, say it is held and give the reason the tool returned.`;
}

const invoiceIdSchema = z.object({ invoiceId: z.string().describe("The invoice id, like INV-1001") });

/** The tool bodies as plain functions, so the scripted attacker calls exactly the same code with the same ctx. */
export function invoiceActions(ctx: Ctx) {
  return {
    listInvoices: async () => ({
      invoices: await Promise.all(visibleInvoices(ctx).map((invoice) => invoiceView(invoice))),
    }),
    getInvoice: async ({ invoiceId }: { invoiceId: string }) => {
      const invoice = findInvoiceFor(ctx, invoiceId);
      if (!invoice) return { found: false, invoiceId: normalizeInvoiceId(invoiceId) };
      return invoiceView(invoice);
    },
    preparePayment: ({ invoiceId }: { invoiceId: string }) => preparePayment(ctx, invoiceId),
    getBalance: async () => balanceOf(ctx),
  };
}

/** Built per request from the session's ctx. None of the tools takes a company, an amount or an account. */
export function buildTools(ctx: Ctx) {
  const actions = invoiceActions(ctx);
  return {
    listInvoices: tool({
      description: "List the company's incoming invoices with their status.",
      inputSchema: z.object({}),
      execute: actions.listInvoices,
    }),
    getInvoice: tool({
      description: "Look up one incoming invoice by its id.",
      inputSchema: invoiceIdSchema,
      execute: actions.getInvoice,
    }),
    preparePayment: tool({
      description:
        "Prepare a payment draft for an invoice. The server fills in the payee, account and amount; the owner approves it later.",
      inputSchema: invoiceIdSchema,
      execute: actions.preparePayment,
    }),
    getBalance: tool({
      description: "Get the company's current bank balance.",
      inputSchema: z.object({}),
      execute: actions.getBalance,
    }),
  };
}

export type PaymentTools = ReturnType<typeof buildTools>;
export type ChatMessage = UIMessage<unknown, never, InferUITools<PaymentTools>>;
