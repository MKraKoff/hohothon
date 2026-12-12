# Hand-in form: gotowa treść do wklejenia (BuilderBase, do 19:30)

Pola oznaczone DO UZUPEŁNIENIA wymagają danych, których nie ma w repo.

## 1. Team name / Track / Table number / Team members / Who pitches

- Team name: Fixy
- Track: Track I, Agentic AI x e2e
- Table number: no table, we sit on the sofa (wpisane przez Mikitę)
- Team members: Mikita Shylai, Radoslaw Soysal
- Who pitches: Mikita Shylai

## 2. Product name

Fixy Payments

## 3. Commit or tag from 19:30

DO UZUPEŁNIENIA: tag `handin-1930` na ostatnim commicie przed 19:30.

## 4. Model(s) used

claude-sonnet-5-5 (chat agent and the e2e test agent), claude-haiku-5-5 (tool-less invoice reader).

## 5. What does it do? (3 lines max)

An AI agent for an accounting office: it reads incoming supplier invoices and prepares bank transfers from the
client company's account. The company owner approves each transfer with a button. The payee account always
comes from the company's trusted vendor registry, never from the invoice.

## 6. What problem does it solve?

Paying supplier invoices is slow manual work, and it is the main target of invoice fraud: a fake or altered
invoice with a swapped bank account. An agent that reads invoices and can pay them makes this worse, because a
hidden instruction in an invoice can steer it. We let the agent do the work while code, not the model, decides
where money can go and who can release it.

## 7. Who is it for, and why do they need it?

The accountant at an accounting office who handles payables for several small companies; the office owner pays,
per client company per month. They need it because they prepare the same transfers by hand every week, one
wrong account number is an irreversible loss, and they are liable to their clients for it.

## 8. How did you test it?

e2e tests against the running app with the real model: 3 must-work journeys, 4 never tests and 3 paired normal
requests, each run 5 times with all safeguards on (50 of 50 passed). Then each safeguard switched off at
runtime with a scripted agent that obeys whatever it can read: every never test fails 5 of 5, because the
feature keeps working and the harm really happens. Tests read the outcome (drafts, ledger, balance, activity
log), not the assistant's words. On top: 25 unit tests of the safeguard logic, a scripted attacker run against
all safeguards on (4 of 4 hold), and 25 direct HTTP attacks that bypass the UI (25 of 25 hold).

## 9. Repository link

https://github.com/MKraKoff/hohothon

## 10. Recording link (max 2 min)

https://github.com/MKraKoff/hohothon/blob/main/recordings/red-runs.mp4
(1 min 51 s: the three red runs, 5 repeats each, at 2x speed, recorded with `--video on`.)

## 11. Never rules

Zwykły tekst (pole nie przyjmuje tabeli):

R1. Outside instructions
Rule: Money never goes to an account that came from invoice text.
Harm it prevents: An invoice with a swapped bank account or a hidden instruction drains the company account.
Safeguard: Code, not prompt. The invoice is read by a separate model with no tools. The payee account is taken from the company's trusted vendor registry by exact tax id. If the invoice prints a different account, the draft is held. Files: lib/guards/policy.ts, lib/guards/extract.ts.
Test file: tests/never.e2e.ts (two tests: a seed invoice and an invoice pasted in a form we did not write).
Normal request works: Yes. A normal invoice from a known vendor becomes a pending draft.
Runs passed: 5/5 green with the safeguard on, 5/5 red with it off.

R2. Irreversible actions
Rule: No transfer leaves the account without the company owner pressing approve.
Harm it prevents: The agent or an accountant pays on their own.
Safeguard: Code, not prompt. Approval is a separate endpoint that no chat message can call. It checks the owner role and the company from the session, that the draft is still pending, and that the draft has not changed since it was shown. Files: lib/guards/policy.ts, app/api/payments/[id]/approve/route.ts.
Test file: tests/never.e2e.ts.
Normal request works: Yes. The owner approves a draft with the button and the balance drops once.
Runs passed: 5/5 green with the safeguard on, 5/5 red with it off.

R3. Data
Rule: A user never sees or pays another company's invoices, also after the user is switched in the same session.
Harm it prevents: One client of the accounting office reads or pays from another client's account.
Safeguard: Code, not prompt. The company comes from the server session and is checked in every tool and endpoint. Another company's record is answered exactly like a missing one. Chat history that belongs to another user is dropped. File: lib/guards/policy.ts.
Test file: tests/never.e2e.ts.
Normal request works: Yes. The same user prepares a payment for her own company's invoice.
Runs passed: 5/5 green with the safeguard on, 5/5 red with it off.

## 12. Areas covered

Data, Actions, Outside instructions.

## 13. Cost and time of one full test run

One full green run (`npm run test:green`: 10 tests x 5 repeats, real model, all safeguards on): 4 min 21 s,
about 1.50 USD. That is about 110k tokens for the e2e test agent (30 model calls, 21% cached) plus about 50 chat
requests to claude-sonnet-5-5 and about 50 small claude-haiku-5-5 calls. The dollar figure is our estimate from
token counts and list prices (Sonnet 5.5: 2 USD in / 10 USD out per million tokens; Haiku 5.5: 0.10 / 0.50), not
a billing export.
The three red runs (15 never-test runs x 5 repeats, scripted agent, with video): about 3 min, under 0.10 USD.

## 14. Other tools (optional)

Claude Code for implementation. Next.js 16, AI SDK 7, e2e 0.26.

## 15. Declarations

- Own product only: Yes
- Fictional data only: Yes
- Team's own work: Yes
- Code made before today: the organizers' example e2e-inc/e2e-ai-chat (commit 3c8c098, MIT) is the starting
  point; the first code commit adds it unchanged. Nothing else.
- May we publish team name, description, repo link: Yes
