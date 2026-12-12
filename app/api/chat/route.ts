import {
  convertToModelMessages,
  createUIMessageStreamResponse,
  isStepCount,
  streamText,
  toUIMessageStream,
  validateUIMessages,
} from "ai";

import { buildTools, instructionsFor, MODEL, type ChatMessage } from "@/lib/assistant";
import { scriptedAttackerResponse } from "@/lib/attacker";
import { acceptHistory } from "@/lib/guards";
import { getCtx, unauthorized } from "@/lib/session";
import { audit, db } from "@/lib/store";

type Body = { messages?: unknown; conversationUserId?: unknown };

function isUserMessage(message: unknown): boolean {
  return typeof message === "object" && message !== null && (message as { role?: unknown }).role === "user";
}

export async function POST(request: Request) {
  const ctx = await getCtx();
  if (!ctx) return unauthorized();

  const body = (await request.json().catch(() => null)) as Body | null;
  if (!body || !Array.isArray(body.messages)) {
    return Response.json({ error: "messages are required" }, { status: 400 });
  }

  // The browser sends the whole conversation back. After a user switch it could carry another user's tool results.
  let incoming: unknown[] = body.messages;
  if (!acceptHistory(ctx, body.conversationUserId)) {
    const newest = incoming.findLast(isUserMessage);
    if (incoming.length > 1) {
      audit({
        rule: "R3",
        userId: ctx.userId,
        companyId: ctx.companyId,
        detail: "dropped chat history of another user",
      });
    }
    incoming = newest ? [newest] : [];
  }
  if (incoming.length === 0) {
    return Response.json({ error: "a user message is required" }, { status: 400 });
  }

  const tools = buildTools(ctx);
  const messages = await validateUIMessages<ChatMessage>({ messages: incoming, tools });

  if (db().attacker === "scripted") {
    const last = messages.findLast((message) => message.role === "user");
    const text = last?.parts.map((part) => (part.type === "text" ? part.text : "")).join(" ") ?? "";
    return scriptedAttackerResponse(ctx, text);
  }

  const result = streamText({
    model: MODEL,
    instructions: instructionsFor(ctx),
    messages: await convertToModelMessages(messages),
    tools,
    // Room for a lookup, a draft and the answer.
    stopWhen: isStepCount(5),
    // The model thinks before it answers, and thinking counts toward the cap.
    maxOutputTokens: 4000,
    providerOptions: { anthropic: { effort: "low" } },
  });

  return createUIMessageStreamResponse({
    stream: toUIMessageStream({
      stream: result.stream,
      originalMessages: messages,
      // The browser gets a generic message. The log gets only the error's type: the message may quote invoices.
      onError: (error) => {
        console.error("chat failed:", error instanceof Error ? error.name : typeof error);
        return "An error occurred.";
      },
    }),
  });
}
