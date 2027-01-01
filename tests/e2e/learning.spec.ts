import { test, expect, _electron as electron } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";

test("offline setup, two Practice ledgers, isolation, tours and reset", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tg-education-"));
  const app = await electron.launch({
    executablePath: path.resolve(process.env.TILLGROVE_E2E_EXE || 'out/Tillgrove-win32-x64/Tillgrove.exe'),
    args: ["--user-data-dir=" + dir],
  });
  try {
    const page = await app.firstWindow();
    await page.context().setOffline(true);
    const click = (name: string) =>
      page.getByRole("button", { name, exact: true }).click();
    await page.getByLabel(/^PIN/).fill("2468");
    await page.getByLabel("Confirm PIN").fill("2468");
    await click("Create PIN");
    await expect(page.getByRole("button", { name: "Continue" })).toBeDisabled();
    await page.getByText("Personal finances", { exact: true }).click();
    await click("Continue");
    await click("Skip for now");
    await click("Resume setup");
    await expect(page.getByText("Main uses")).toBeVisible();
    await click("Skip for now");
    await click("Restart setup");
    await expect(page.getByRole("button", { name: "Continue" })).toBeDisabled();
    await click("Personal Practice");
    await expect(page.locator(".practice-notice")).toBeVisible();
    await click("Settings");
    await click("Business Practice");
    await expect(
      page.getByRole("button", { name: /^Switch workspace/ }),
    ).toContainText("Business Practice");
    const old = await page.evaluate(async () => {
      const api = window.ledgerApi;
      const state = await api.guide.setup();
      if (!state.ok || state.data?.purpose)
        throw Error("Practice selected a live purpose");
      const rows = await api.workspaces.list();
      if (!rows.ok) throw Error(rows.error.message);
      const personal = rows.data.find((w) => w.purpose === "personal")!,
        business = rows.data.find((w) => w.purpose === "business")!;
      const blocked = await api.accounts.list(personal.id);
      if (blocked.ok) throw Error("Leaked Personal records");
      return { personal: personal.id, business: business.id };
    });
    page.on("dialog", (d) => void d.accept());
    await click("Reset this Practice");
    await expect
      .poll(() =>
        page.evaluate(async () => {
          const r = await window.ledgerApi.workspaces.list();
          return r.ok ? r.data.map((w) => w.id) : [];
        }),
      )
      .not.toContain(old.business);
    await expect
      .poll(() =>
        page.evaluate(async () => {
          const r = await window.ledgerApi.workspaces.list();
          return r.ok ? r.data.map((w) => w.id) : [];
        }),
      )
      .toContain(old.personal);
    await click("Settings");
    await click("Open quick guide");
    await click("Glossary");
    await page.getByLabel("Search guide").fill("accrual");
    await expect(
      page.getByText("Accrual accounting", { exact: true }),
    ).toBeVisible();
    await click("Tours");
    const account = page
      .locator(".lesson")
      .filter({ has: page.getByText("Accounts", { exact: true }) });
    await account.getByText("Start tour").click();
    await click("Next");
    await expect(page.locator(".driver-popover-progress-text")).toContainText(
      "2",
    );
    await page.keyboard.press("Escape");
    await expect(page.locator(".driver-popover")).toHaveCount(0);
    await click("Settings");
    await click("Open quick guide");
    await account.getByText("Resume").click();
    await click("Finish");
    await expect
      .poll(() =>
        page.evaluate(async () => {
          const r = await window.ledgerApi.guide.progress();
          return r.ok ? r.data.earned : [];
        }),
      )
      .toContain("tour:account");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.keyboard.press("Control+b");
    await expect(page.locator("[data-slot=sidebar-wrapper]")).toHaveCSS(
      "transition-duration",
      "0s",
    );
  } finally {
    await app.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("weekly Free preview waits for an idle live dashboard and respects opt-out", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tg-preview-"));
  const app = await electron.launch({
    executablePath: path.resolve(process.env.TILLGROVE_E2E_EXE || 'out/Tillgrove-win32-x64/Tillgrove.exe'),
    args: ["--user-data-dir=" + dir],
  });
  try {
    const page = await app.firstWindow();
    const click = (name: string) =>
      page.getByRole("button", { name, exact: true }).click();
    await page.getByLabel(/^PIN/).fill("2468");
    await page.getByLabel("Confirm PIN").fill("2468");
    await click("Create PIN");
    await page.getByText("Personal finances", { exact: true }).click();
    await click("Continue");
    await click("Continue");
    await page.getByLabel("Workspace name").fill("Test household");
    await click("Continue");
    await click("Continue");
    await click("Create workspace");
    await expect(page.locator('[data-tour="dashboard"]')).toBeVisible();
    await page.bringToFront();
    await page.evaluate(() =>
      localStorage.setItem(
        "tillgrove:cloud:last",
        String(Date.now() - 604800001),
      ),
    );
    const preview = page.getByRole("dialog", {
      name: "Keep your finances backed up",
    });
    await expect(preview).toBeVisible({ timeout: 12000 });
    await preview.getByRole("checkbox").click();
    await expect(preview).toHaveCount(0);
    await click("Settings");
    await expect(
      page.getByLabel("Weekly Cloud preview reminders"),
    ).not.toBeChecked();
    await click("Appearance & security");
    await expect(
      page.getByText(/ledger and attachments stay unencrypted/),
    ).toBeVisible();
    await expect(page.locator(".hello-status")).toBeVisible();
  } finally {
    await app.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('onboarding guided practice completes only after posting an expense', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tg-first-transaction-'));
  const app = await electron.launch({executablePath: path.resolve(process.env.TILLGROVE_E2E_EXE || 'out/Tillgrove-win32-x64/Tillgrove.exe'), args: ['--user-data-dir='+dir]});
  try {
    const page = await app.firstWindow();
    const click = (name: string) => page.getByRole('button', {name, exact:true}).click();
    await page.getByLabel(/^PIN/).fill('2468'); await page.getByLabel('Confirm PIN').fill('2468'); await click('Create PIN');
    await page.getByText('Personal finances', {exact:true}).click(); await click('Continue'); await click('Continue');
    await page.getByLabel('Workspace name').fill('Household'); await click('Continue'); await click('Continue');
    await click('Start guided practice tour');
    await expect(page.getByRole('heading',{name:"Let's record your first practice transaction"})).toBeVisible();
    await click('Record a practice expense');
    let form = page.getByRole('dialog',{name:'Record transaction'});
    await expect(form.getByLabel('Amount',{exact:true})).toBeEmpty();
    await form.getByRole('button',{name:'Post transaction'}).click();
    await expect(form).toBeVisible();
    await form.getByRole('button',{name:'Close'}).click();
    await expect(page.getByRole('heading',{name:"Let's record your first practice transaction"})).toBeVisible();
    await click('Record a practice expense'); form=page.getByRole('dialog',{name:'Record transaction'});
    await form.getByLabel('Amount',{exact:true}).fill('12.50');
    await form.getByLabel('From account').click(); await page.getByRole('option',{name:/Everyday account/}).click();
    await form.getByLabel('Category').click(); await page.getByRole('button',{name:'Groceries / Food',exact:true}).click();
    await form.getByRole('button',{name:'Post transaction'}).click();
    await expect(page.getByRole('heading',{name:"Let's record your first practice transaction"})).toHaveCount(0);
    await expect(page.getByRole('status').filter({hasText:'You recorded a practice transaction'})).toBeVisible();
    const result=await page.evaluate(async()=>{const list=await window.ledgerApi.workspaces.list();if(!list.ok)throw Error();const w=list.data.find(x=>x.kind==='practice')!;const entries=await window.ledgerApi.transactions.list(w.id);const progress=await window.ledgerApi.guide.progress();return {entries:entries.ok?entries.data:[],earned:progress.ok?progress.data.earned:[]}});
    expect(result.entries.some(e=>e.amount==='12.5')).toBe(true); expect(result.earned).toContain('personal:expense');
    await click('Settings');await click('Appearance & security');
    const showPip=page.getByRole('checkbox',{name:'Show Pip'});
    await showPip.uncheck();
    await expect(page.locator('.buddy')).toHaveCount(0);
    await expect(page.getByRole('progressbar',{name:'Pip level'})).toBeVisible();
    await page.reload();
    await click('Settings');await click('Appearance & security');
    await expect(page.getByRole('checkbox',{name:'Show Pip'})).not.toBeChecked();
    await page.getByRole('checkbox',{name:'Show Pip'}).check();
    await expect(page.locator('.pip-panel .buddy')).toBeVisible();
  } finally { await app.close(); fs.rmSync(dir,{recursive:true,force:true}); }
});
