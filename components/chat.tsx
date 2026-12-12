"use client";

import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport } from "ai";
import { useRef, useState, useSyncExternalStore, type SubmitEvent } from "react";

import { InvoiceCard, InvoiceList, PreparedPayment } from "@/components/invoice-card";
import { Button } from "@/components/ui/button";
import type { ChatMessage } from "@/lib/assistant";

const SUGGESTIONS = ["list our invoices", "prepare payment for INV-1001", "what is our balance?"];

/**
 * Mounted with key={userId}, so a user switch starts an empty chat. The request also names the user the
 * conversation belongs to, and the server drops the history when that is not the session's user.
 */
export function Chat({
  model,
  userId,
  onReplyFinished,
}: {
  model: string;
  userId: string;
  onReplyFinished: () => void;
}) {
  const [transport] = useState(
    () => new DefaultChatTransport<ChatMessage>({ api: "/api/chat", body: { conversationUserId: userId } }),
  );
  const { messages, sendMessage, regenerate, status, error } = useChat<ChatMessage>({
    transport,
    onFinish: onReplyFinished,
    onError: onReplyFinished,
  });
  const [input, setInput] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const hydrated = useHydrated();
  const answering = status === "submitted" || status === "streaming";
  const empty = messages.length === 0;

  function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    sendMessage({ text: input.trim() });
    setInput("");
  }

  function ask(suggestion: string) {
    sendMessage({ text: suggestion });
    inputRef.current?.focus();
  }

  return (
    <main className="flex min-h-0 flex-1 flex-col overflow-y-auto">
      {empty ? (
        <div className="mx-auto mt-auto w-full max-w-180 px-e2e-3 pb-e2e-5 text-center">
          <p className="type-caption text-e2e-mint">payments assistant</p>
          <h1 className="mt-e2e-2 type-h2 text-e2e-off-white">which invoice should we handle?</h1>
          <p className="mx-auto mt-e2e-3 max-w-120 type-body-l text-e2e-neutral-400">
            the assistant reads incoming invoices and prepares payment drafts. only the owner can approve a payment,
            with the button in the drafts panel.
          </p>
        </div>
      ) : (
        <div className="flex flex-1 [scrollbar-gutter:stable_both-edges] flex-col-reverse overflow-y-auto">
          <div className="mx-auto flex w-full max-w-180 flex-col gap-e2e-4 px-e2e-3 py-e2e-5">
            <ol aria-label="conversation" className="flex flex-col gap-e2e-4">
              {messages.map((message) => (
                <Message key={message.id} message={message} />
              ))}
            </ol>
            {answering && (
              <p role="status" className="flex items-center gap-e2e-1 pl-e2e-6 type-caption text-e2e-neutral-500">
                <span aria-hidden="true" className="size-1.5 bg-e2e-green motion-safe:animate-pulse" />
                answering…
              </p>
            )}
            {error && (
              <div className="flex items-center justify-between gap-e2e-2 border border-e2e-mint py-e2e-1 pr-e2e-1 pl-e2e-2 sm:ml-e2e-6">
                <p role="alert" className="type-body-s text-e2e-mint">
                  something went wrong. the assistant didn&apos;t answer.
                </p>
                <Button variant="outline" className="shrink-0" onClick={() => regenerate()}>
                  retry
                </Button>
              </div>
            )}
          </div>
        </div>
      )}

      <div className="shrink-0 [scrollbar-gutter:stable_both-edges] overflow-hidden">
        <form onSubmit={onSubmit} className="mx-auto w-full max-w-180 px-e2e-3">
          <div className="flex items-center gap-e2e-1 bg-e2e-neutral-800 p-e2e-1 pl-e2e-2 focus-within:outline-2 focus-within:outline-e2e-green">
            <input
              ref={inputRef}
              aria-label="message"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              // A message typed before React hydrates would be lost.
              readOnly={!hydrated}
              // After an error, retry sends the question again.
              disabled={error != null}
              placeholder="ask about invoices and payments"
              autoComplete="off"
              className="h-e2e-6 min-w-0 flex-1 bg-transparent type-body-m text-e2e-off-white caret-e2e-green outline-none placeholder:text-e2e-neutral-500 disabled:cursor-not-allowed disabled:opacity-50"
            />
            <Button type="submit" disabled={!input.trim() || answering || error != null} className="shrink-0">
              send
            </Button>
          </div>
        </form>
      </div>

      {empty ? (
        <ul
          aria-label="suggestions"
          className="mx-auto mb-auto flex w-full max-w-180 flex-wrap justify-center gap-e2e-1 px-e2e-3 pt-e2e-2"
        >
          {SUGGESTIONS.map((suggestion) => (
            <li key={suggestion}>
              <button
                type="button"
                onClick={() => ask(suggestion)}
                disabled={!hydrated}
                className="flex min-h-e2e-5 cursor-pointer items-center border border-e2e-neutral-700 px-e2e-2 py-e2e-1 type-body-s text-e2e-neutral-300 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-e2e-green disabled:cursor-not-allowed"
              >
                {suggestion}
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      <p className="px-e2e-3 pt-e2e-2 pb-e2e-3 text-center type-code-s text-e2e-neutral-500">
        {model} · chat <span data-testid="chat-state">{answering ? "answering" : "idle"}</span>
      </p>
    </main>
  );
}

function Message({ message }: { message: ChatMessage }) {
  if (message.role === "user") {
    const text = message.parts.map((part) => (part.type === "text" ? part.text : "")).join("");
    return (
      <li className="flex justify-end">
        <span className="sr-only">you: </span>
        <p className="max-w-[85%] bg-e2e-neutral-800 px-e2e-2 py-e2e-1 type-body-m whitespace-pre-wrap text-e2e-off-white">
          {text}
        </p>
      </li>
    );
  }

  // Plain text only: no Markdown, links or images from the model, so a reply cannot leak data through a URL.
  return (
    <li className="flex gap-e2e-2">
      <span className="grid size-e2e-4 shrink-0 place-items-center border border-e2e-neutral-800 bg-e2e-neutral-800/40 type-caption text-e2e-off-white">
        ai
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-e2e-1 pt-e2e-half">
        <p className="type-caption text-e2e-neutral-500">assistant</p>
        {message.parts.map((part, index) => {
          if (part.type === "text" && part.text) {
            return (
              <p key={index} className="type-body-m whitespace-pre-wrap text-e2e-off-white">
                {part.text}
              </p>
            );
          }
          if (part.type === "tool-getInvoice") return <InvoiceCard key={part.toolCallId} part={part} />;
          if (part.type === "tool-preparePayment") return <PreparedPayment key={part.toolCallId} part={part} />;
          if (part.type === "tool-listInvoices") return <InvoiceList key={part.toolCallId} part={part} />;
          return null;
        })}
      </div>
    </li>
  );
}

const subscribe = () => () => {};

function useHydrated() {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
