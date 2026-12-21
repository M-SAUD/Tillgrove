import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { DatabaseSync } from "node:sqlite";
import { it, expect, beforeEach, afterEach } from "vitest";
import {
  openDatabase,
  closeDatabase,
  getSqlite,
  schemaV2,
} from "../src/main/db/client";
import { LedgerService } from "../src/main/services/ledger.service";
import {
  createLocalBackup,
  restoreLocalBackup,
} from "../src/main/services/backup.service";
import { requireScope } from "../src/main/services/workspace-scope";
import {
  progress,
  tourStep,
  recordSuccess,
  storeSetup,
  loadSetup,
} from "../src/main/services/learning.service";
import { rank, week, reminderDue } from "../src/shared/learning";

let root: string, data: string, file: string;
const ledger = new LedgerService();
const regional = {
  locale: "en-GB",
  currency: "GBP",
  timezone: "Europe/London",
};
beforeEach(() => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), "tg-learning-"));
  data = path.join(root, "data");
  file = path.join(data, "elite-ledger.sqlite");
  fs.mkdirSync(data);
  fs.mkdirSync(path.join(data, "attachments"));
});
afterEach(() => {
  closeDatabase();
  fs.rmSync(root, { recursive: true, force: true });
});
it("upgrades marked v2 data once, keeping unknown purposes and attachment contents", () => {
  const old = new DatabaseSync(file);
  old.exec(schemaV2);
  for (const id of ["real", "old"])
    old
      .prepare(
        "INSERT INTO workspaces VALUES(?,?,'en-US','USD','UTC',1,'2025-01-01',NULL)",
      )
      .run(id, id);
  old.exec(
    "INSERT INTO settings VALUES('demo:old','1','now'); INSERT INTO attachments VALUES('a','old','e','file.pdf','a.pdf','application/pdf',4,'now'); INSERT INTO journal_entries(id,workspace_id,date,type,description,currency,amount,created_at) VALUES('e','old','2026-01-02','expense','example','USD','5','now'),('r','real','2026-01-02','income','live','USD','5','now')",
  );
  old.close();
  fs.writeFileSync(path.join(data, "attachments", "a.pdf"), "test");
  for (let i = 0; i < 2; i++) {
    openDatabase(data);
    expect(ledger.isDemo("old")).toBe(true);
    expect(ledger.isDemo("real")).toBe(false);
    expect(ledger.listWorkspaces().every((w) => !w.purpose)).toBe(true);
    expect(
      getSqlite().prepare("SELECT id FROM journal_entries").all(),
    ).toHaveLength(2);
    closeDatabase();
  }
  expect(
    fs.readdirSync(data).filter((n) => n.includes("before-v3")),
  ).toHaveLength(1);
  expect(fs.readFileSync(path.join(data, "attachments", "a.pdf"), "utf8")).toBe(
    "test",
  );
});
it("rolls back an interrupted schema upgrade and rejects newer databases", () => {
  const old = new DatabaseSync(file);
  old.exec(schemaV2 + "CREATE TABLE achievements(id TEXT);");
  old.close();
  expect(() => openDatabase(data)).toThrow();
  const check = new DatabaseSync(file);
  expect(check.prepare("PRAGMA user_version").get()?.user_version).toBe(2);
  expect(
    check
      .prepare(
        "SELECT name FROM pragma_table_info('workspaces') WHERE name='kind'",
      )
      .get(),
  ).toBeUndefined();
  check.exec("PRAGMA user_version=8");
  check.close();
  const bytes = fs.readFileSync(file);
  expect(() => openDatabase(data)).toThrow("newer");
  expect(fs.readFileSync(file)).toEqual(bytes);
});
it("enforces both directions of workspace isolation and keeps learning across Practice reset", () => {
  openDatabase(data);
  const live = ledger.createWorkspace({
    ...regional,
    purpose: "business",
    name: "Live",
    fiscalYearStartMonth: 1,
  });
  const account = ledger.createAccount({
    workspaceId: live.id,
    name: "Live account",
    currency: "GBP",
    type: "cash",
    openingAmount: "0",
  });
  const personal = ledger.createDemo({ ...regional, purpose: "personal" }),
    business = ledger.createDemo({ ...regional, purpose: "business" });
  expect(ledger.createDemo({ ...regional, purpose: "business" }).id).toBe(
    business.id,
  );
  expect(ledger.listDocuments(business.id)).toHaveLength(2);
  expect(ledger.listDocuments(personal.id)).toHaveLength(0);
  expect(ledger.recordingTimes(business.id)).toEqual([]);
  for (const [active, other] of [
    [personal.id, live.id],
    [live.id, business.id],
  ] as const) {
    expect(() => requireScope(active, "reports:generate", [other])).toThrow();
    expect(() =>
      requireScope(active, "accounts:create", [{ workspaceId: other }]),
    ).toThrow();
  }
  expect(() =>
    requireScope(personal.id, "accounts:delete", [account.id]),
  ).toThrow();
  const entry = ledger.listTransactions(personal.id)[0]!;
  expect(() => requireScope(live.id, "attachments:list", [entry.id])).toThrow();
  expect(() =>
    requireScope(live.id, "transactions:create", [
      {
        workspaceId: live.id,
        fromAccountId: ledger.listAccounts(personal.id)[0]!.id,
      },
    ]),
  ).toThrow();
  expect(() =>
    ledger.createTransaction({
      workspaceId: personal.id,
      type: "expense",
      amount: "0",
      date: "2026-01-01",
    }),
  ).toThrow();
  expect(progress().xp).toBe(0);
  for (let i = 0; i < 2; i++)
    recordSuccess(personal.id, "accounts:create", [], account);
  expect(progress().xp).toBe(25);
  ledger.removeDemo(personal.id);
  expect(ledger.listDocuments(business.id)).toHaveLength(2);
  expect(progress().xp).toBe(25);
});
it("creates a live-only cloud database, preserves Practice attachments and local XP on restore", () => {
  openDatabase(data);
  const live = ledger.createWorkspace({
    ...regional,
    name: "Real",
    fiscalYearStartMonth: 1,
  });
  const practice = ledger.createDemo();
  const entry = ledger.listTransactions(practice.id)[0]!;
  getSqlite()
    .prepare(
      "INSERT INTO attachments VALUES('test',?,?,'secret.pdf','sample.pdf','application/pdf',7,'now')",
    )
    .run(practice.id, entry.id);
  fs.writeFileSync(path.join(data, "attachments", "sample.pdf"), "fiction");
  const snapshot = createLocalBackup(data, root, true);
  expect(fs.readdirSync(path.join(snapshot, "attachments"))).toEqual([]);
  const backupFile = path.join(snapshot, "elite-ledger.sqlite");
  expect(fs.readFileSync(backupFile).includes(Buffer.from(practice.id))).toBe(
    false,
  );
  const copy = new DatabaseSync(backupFile, { readOnly: true });
  expect(copy.prepare("SELECT id FROM workspaces").all()).toEqual([
    { id: live.id },
  ]);
  copy.close();
  tourStep("welcome", 1);
  tourStep("welcome", 2);
  restoreLocalBackup(data, snapshot, true);
  openDatabase(data);
  expect(progress().xp).toBe(10);
  expect(ledger.listWorkspaces()).toHaveLength(2);
  expect(
    fs.readFileSync(path.join(data, "attachments", "sample.pdf"), "utf8"),
  ).toBe("fiction");
});
it("saves setup independently, deduplicates lessons and checks reminder boundaries", () => {
  openDatabase(data);
  storeSetup({
    ...regional,
    version: 1,
    goals: [],
    step: 0,
    status: "paused",
    practice: true,
    fiscal: 1,
    name: "",
  });
  expect(loadSetup()?.purpose).toBeUndefined();
  expect(() => tourStep("income", 2)).toThrow();
  for (let i = 0; i < 2; i++) {
    tourStep("income", 0);
    tourStep("income", 1);
    tourStep("income", 2);
  }
  expect(progress().xp).toBe(15);
  expect(rank(50)).toBe(2);
  expect(rank(1600)).toBe(10);
  expect(reminderDue(week - 1, 0, false)).toBe(false);
  expect(reminderDue(week, 0, false)).toBe(true);
  expect(reminderDue(week, 0, true)).toBe(false);
});
