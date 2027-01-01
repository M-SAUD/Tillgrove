import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { _electron as electron, expect, test } from "@playwright/test";

test("missing records can be created without losing the draft", async () => {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), "tillgrove-choices-"));
  const app = await electron.launch({
    executablePath: path.resolve(process.env.TILLGROVE_E2E_EXE || 'out/Tillgrove-win32-x64/Tillgrove.exe'),
    args: ["--user-data-dir=" + data],
  });
  try {
    const page = await app.firstWindow();
    page.setDefaultTimeout(9000);
    const click = (name: string) =>
      page.getByRole("button", { name, exact: true }).click();
    const shot = async (name: string) => {
      if (process.env.TILLGROVE_CAPTURE === "1")
        await page.screenshot({
          path: "docs/sidebar/" + name + ".png",
          scale: "css",
        });
    };
    await page.getByLabel(/^PIN/).fill("2468");
    await page.getByLabel("Confirm PIN").fill("2468");
    await click("Create PIN");
    await page.getByText("Business finances",{exact:true}).click();
    await click("Continue");
    await click("Continue");
    await page.getByLabel("Workspace name").fill("Willow Studio");
    await click("Continue");await click("Continue");
    await click("Create workspace");
    await click("Transactions");
    await click("New transaction");
    const draft = page.getByRole("dialog", { name: "Record transaction" });
    await draft.getByLabel("Amount", { exact: true }).fill("12.55");
    await draft.getByLabel("Note").fill("Fictional lunch");
    await expect(
      draft.getByText("No active accounts in this workspace."),
    ).toBeVisible();
    await expect(
      draft.getByRole("button", { name: "Post transaction" }),
    ).toBeDisabled();
    await shot("missing-account");
    await click("Create account");
    const account = page.getByRole("dialog", { name: "Create account" });
    await account.getByLabel("Name", { exact: true }).fill("Lunch card");
    await account.getByRole("combobox", { name: "Type", exact: true }).click();
    await shot("account-types");
    await page.getByRole("option", { name: "Debit card" }).click();
    await account.getByRole("button", { name: /^Color,/ }).click();
    await shot("account-colors");
    await click("Teal");
    await account
      .getByRole("button", { name: "Create account", exact: true })
      .click();
    await expect(account).toHaveCount(0);
    await expect(draft.getByLabel("Amount", { exact: true })).toHaveValue(
      "12.55",
    );
    await expect(draft.getByLabel("Note")).toHaveValue("Fictional lunch");
    await expect(
      draft.getByRole("combobox", { name: "From account" }),
    ).toContainText("Lunch card");
    await draft.getByRole("button", { name: /^transfer$/i }).click();
    await expect(
      draft.getByRole("button", { name: "Create another account" }),
    ).toBeVisible();
    await draft.getByRole("button", { name: /^expense$/i }).click();
    await draft.getByLabel("Category").click();
    await click("Groceries / Food");
    await click("Post transaction");
    await expect(draft).toHaveCount(0);
    const result = await page.evaluate(async () => {
      const workspaces = await window.ledgerApi.workspaces.list();
      if (!workspaces.ok) throw Error();
      const accounts = await window.ledgerApi.accounts.list(
        workspaces.data[0]!.id,
      );
      if (!accounts.ok) throw Error();
      return accounts.data[0];
    });
    expect(result).toMatchObject({
      name: "Lunch card",
      type: "debit_card",
      color: "#0d9488",
    });
    await click("Dismiss celebration");
    const actions = page.getByRole("button", { name: /^Actions for / });
    await actions.click();
    const remove = page.getByRole("menuitem", { name: "Delete", exact: true });
    await expect(remove).toHaveCSS("cursor", "pointer");
    await remove.click();
    const confirmation = page.getByRole("alertdialog", {
      name: "Delete transaction?",
    });
    await expect(confirmation).toContainText("Fictional lunch");
    await expect(
      confirmation.getByRole("button", { name: "Cancel" }),
    ).toBeFocused();
    await shot("confirm-delete");
    await page.keyboard.press("Escape");
    await expect(confirmation).toHaveCount(0);
    await expect(page.getByText("Unreconciled", { exact: true })).toBeVisible();
    await actions.click();
    await remove.click();
    await click("Delete transaction");
    await expect(page.getByText("Deleted", { exact: true })).toBeVisible();
    await actions.click();
    await page.getByRole("menuitem", { name: "Restore", exact: true }).click();
    await expect(page.getByText("Unreconciled", { exact: true })).toBeVisible();
    await actions.click();
    await page
      .getByRole("menuitem", { name: "Mark reconciled", exact: true })
      .click();
    await expect(page.getByText("Reconciled", { exact: true })).toBeVisible();
    await actions.click();
    await page
      .getByRole("menuitem", { name: "Mark unreconciled", exact: true })
      .click();
    await expect(page.getByText("Unreconciled", { exact: true })).toBeVisible();
    await click("Settings");await click("Currencies");
    const automatic=page.getByRole('checkbox',{name:'Automatic exchange rate updates'});
    await expect(automatic).toBeChecked();await automatic.uncheck();
    await expect(page.getByText('Automatic rate preference saved.')).toBeVisible();
    await page.getByRole('checkbox',{name:'Show estimated account balances'}).check();
    await page.getByText('Manage manual rates (0)').click();
    await page.getByLabel('Units of USD per 1 EUR').fill('1.25');
    await expect(page.getByText('1 EUR = 1.25 USD · 1 USD ≈ 0.8 EUR')).toBeVisible();
    await click('Save manual rate');await expect(page.getByText('Manual rate saved.')).toBeVisible();
    await expect(page.getByText(/1 EUR = 1.25 USD/)).toBeVisible();
    await page.getByRole('button',{name:/Remove EUR to USD rate/}).click();await expect(page.getByText('Manual override removed.')).toBeVisible();
    await click("Appearance & security");await click("citrus");
    await click("Transactions");
    await click('Settings');await click('Currencies');await expect(page.getByRole('checkbox',{name:'Automatic exchange rate updates'})).not.toBeChecked();await expect(page.getByRole('checkbox',{name:'Show estimated account balances'})).toBeChecked();await click('Transactions');
    await click("Help about reconciliation status");
    await expect(
      page.getByRole("dialog", { name: "How to reconcile" }),
    ).toBeVisible();
    await expect(page.locator(".reconcile-help svg")).toHaveCount(1);
    const gap = await page.evaluate(
      () =>
        document.querySelector(".topbar")!.getBoundingClientRect().left -
        document.querySelector(".tg-sidebar")!.getBoundingClientRect().right,
    );
    expect(gap).toBeGreaterThanOrEqual(10);
    await shot("citrus-help");
    await page.keyboard.press("Escape");
    await click("Invoices & bills");
    await click("New invoice");
    await page.getByLabel("Description").first().fill("Design review");
    await click("Create contact");
    const contact = page.getByRole("dialog", { name: "Add contact" });
    await contact
      .getByLabel("Name", { exact: true })
      .fill("Fictional customer");
    await contact.getByRole("button", { name: "Create contact" }).click();
    await expect(
      page.getByRole("combobox", { name: "Contact", exact: true }),
    ).toContainText("Fictional customer");
    await expect(page.getByLabel("Description").first()).toHaveValue(
      "Design review",
    );
    await page.keyboard.press('Escape');await click('Accounts');
    await page.getByRole('button',{name:'Help about net worth'}).click();await expect(page.getByRole('dialog',{name:'What is net worth?'})).toContainText('assets');await page.keyboard.press('Escape');
    await click('Add account');const foreign=page.getByRole('dialog',{name:'Create account'});await foreign.getByLabel('Name',{exact:true}).fill('Fictional euro account');
    await foreign.getByRole('combobox',{name:'Currency'}).click();await page.getByRole('combobox',{name:'Search currency'}).fill('EUR');await page.getByRole('combobox',{name:'Search currency'}).press('Enter');await foreign.getByRole('button',{name:'Create account'}).click();
    const intro=page.getByRole('dialog',{name:'Your finances across currencies'});await expect(intro).toContainText('does not change');
    await intro.getByRole('checkbox',{name:/Don’t show/}).check();await intro.getByRole('button',{name:'Continue'}).click();await expect(intro).toHaveCount(0);
    await page.getByRole('button',{name:'Open Tillgrove Guide'}).click();const guide=page.getByRole('dialog',{name:'Tillgrove Guide'});await guide.getByRole('button',{name:'Tutorials',exact:true}).click();await guide.getByRole('button',{name:'Review currency basics'}).click();await expect(intro).toBeVisible();await intro.getByRole('button',{name:'Continue'}).click();
  } finally {
    await app.close();
    fs.rmSync(data, { recursive: true, force: true });
  }
});
