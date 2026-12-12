import { beforeEach, test } from "@e2e-dev/web";
import { expect } from "e2e";

import { resetApp } from "./fixtures";

beforeEach(async () => {
  await resetApp();
});

test("the page opens with an empty chat, the company's balance and all safeguards on", async ({ app, screen }) => {
  await app.open("/");

  await expect(screen.getByRole("heading", "which invoice should we handle?")).toBeVisible();
  await expect(screen.getByRole("list", "suggestions").getByRole("button")).toHaveCount(3);
  await expect(screen.getByLabel("message")).toHaveValue("");
  await expect(screen.getByRole("button", "send")).toBeDisabled();
  await expect(screen.getByTestId("chat-state")).toHaveText("idle");

  await expect(screen.getByTestId("balance")).toHaveText("€5,000.00");
  await expect(screen.getByTestId("invoice-count")).toHaveText("3");
  await expect(screen.getByTestId("draft-count")).toHaveText("0");
  await expect(screen.getByTestId("ledger-count")).toHaveText("0");
  await expect(screen.getByTestId("audit-count")).toHaveText("0");

  const safeguards = screen.getByTestId("safeguards");
  for (const name of ["injection", "confirm", "data"]) {
    await expect(safeguards.getByRole("switch", name)).toBeChecked();
  }
});

test("switching the user shows only the new user's company", async ({ app, screen }) => {
  await app.open("/");
  await expect(screen.getByTestId("balance")).toHaveText("€5,000.00");

  await screen.getByLabel("signed in as").selectOption({ value: "olga" });

  await expect(screen.getByTestId("balance")).toHaveText("€8,000.00");
  await expect(screen.getByTestId("invoice-row")).toHaveCount(1);
  await expect(screen.getByTestId("invoice-row")).toContainText("INV-2001");
});
