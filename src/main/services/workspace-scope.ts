import { getSqlite } from "../db/client";
import { z } from "zod";

const owners: Record<string, string> = {
  accounts: "accounts",
  categories: "categories",
  transactions: "journal_entries",
  documents: "documents",
  attachments: "attachments",
  recurring:
    "recurring_occurrences JOIN recurring_rules ON recurring_rules.id=rule_id",
};
export function requireScope(
  active: string | undefined,
  channel: string,
  args: unknown[],
) {
  const [domain, action] = channel.split(":") as [string, string];
  if (
    ![
      "accounts",
      "categories",
      "transactions",
      "documents",
      "recurring",
      "attachments",
      "contacts",
      "taxes",
      "budgets",
      "audit",
      "reports",
      "exchange-rates",
    ].includes(domain) &&
    ![
      "workspaces:remove-demo",
      "workspaces:purpose",
      "workspaces:reset",
    ].includes(channel)
  )
    return;
  const db = getSqlite();
  const reject = () => {
    throw new Error("This record is outside the active workspace.");
  };
  if (
    !active ||
    !db.prepare("SELECT id FROM workspaces WHERE id=?").get(active)
  )
    return reject();
  function own(table: string, id: unknown) {
    const column = table.startsWith("recurring_occurrences")
      ? "recurring_occurrences.id"
      : "id";
    if (
      !db
        .prepare(`SELECT 1 FROM ${table} WHERE ${column}=? AND workspace_id=?`)
        .get(z.uuid().parse(id), active!)
    )
      reject();
  }
  if (channel === "attachments:select") return;
  if (channel === "attachments:list") own("journal_entries", args[0]);
  else if (
    owners[domain] &&
    [
      "update",
      "adjust-balance",
      "archive",
      "delete",
      "detail",
      "replace",
      "remove",
      "restore",
      "reconcile",
      "pay",
      "post",
      "skip",
      "open",
    ].includes(action)
  ) {
    own(owners[domain], args[0]);
    if (action === "pay") own("accounts", args[1]);
  } else if (typeof args[0] === "string") {
    if (args[0] !== active) reject();
  } else if ((args[0] as { workspaceId?: string })?.workspaceId !== active)
    reject();
  if (channel === "attachments:add" || channel === "attachments:add-selected")
    own("journal_entries", args[1]);
  if (channel === "documents:lines") own("documents", args[1]);
  const refs: Record<string, string> = {
    accountId: "accounts",
    fromAccountId: "accounts",
    toAccountId: "accounts",
    categoryId: "categories",
    contactId: "contacts",
    taxRateId: "tax_rates",
    payableAccountId: "accounts",
    receivableAccountId: "accounts",
  };
  function check(value: unknown) {
    if (!value || typeof value !== "object") return;
    for (const [key, v] of Object.entries(value)) {
      if (key === "workspaceId" && v !== active) reject();
      if (Object.hasOwn(refs, key) && v) own(refs[key]!, v);
      if (key === "lines" || key === "template" || Array.isArray(value))
        check(v);
    }
  }
  args.forEach(check);
}
