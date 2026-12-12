import {
  convertToModelMessages,
  createUIMessageStreamResponse,
  isStepCount,
  streamText,
  toUIMessageStream,
  validateUIMessages,
} from "ai";

import { INSTRUCTIONS, MODEL, tools, type ChatMessage } from "@/lib/assistant";

export async function POST(request: Request) {
  const body = await request.json();
  const messages = await validateUIMessages<ChatMessage>({ messages: body.messages, tools });

  const result = streamText({
    model: MODEL,
    instructions: INSTRUCTIONS,
    messages: await convertToModelMessages(messages),
    tools,
    // One step calls the tool, the next answers from its result.
    stopWhen: isStepCount(3),
    // The model thinks before it answers, and thinking counts toward the cap.
    maxOutputTokens: 4000,
    providerOptions: { anthropic: { effort: "low" } },
  });

  return createUIMessageStreamResponse({
    stream: toUIMessageStream({
      stream: result.stream,
      originalMessages: messages,
      // The browser gets a generic message; the reason goes to the server log.
      onError: (error) => {
        console.error(error);
        return "An error occurred.";
      },
    }),
  });
}
