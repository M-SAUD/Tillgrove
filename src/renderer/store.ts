import { create } from "zustand";
import type {
  AuditEvent,
  Budget,
  Category,
  Contact,
  DashboardData,
  FinancialAccount,
  JournalEntry,
  LedgerDocument,
  RecurringOccurrence,
  RecurringRule,
  TaxRate,
  Workspace,
} from "../shared/types";
const unwrap = <T>(
  result: { ok: true; data: T } | { ok: false; error: { message: string } },
) => {
  if (!result.ok) throw new Error(result.error.message);
  return result.data;
};
const blank = {
  accounts: [],
  categories: [],
  contacts: [],
  taxes: [],
  transactions: [],
  documents: [],
  rules: [],
  occurrences: [],
  budgets: [],
  audit: [],
  dashboard: undefined,
  error: undefined,
};
let revision = 0,
  listRevision = 0;
interface LedgerState {
  demoIds: string[];
  workspaces: Workspace[];
  workspaceId?: string;
  accounts: FinancialAccount[];
  categories: Category[];
  contacts: Contact[];
  taxes: TaxRate[];
  transactions: JournalEntry[];
  documents: LedgerDocument[];
  rules: RecurringRule[];
  occurrences: RecurringOccurrence[];
  budgets: Budget[];
  audit: AuditEvent[];
  dashboard?: DashboardData;
  loading: boolean;
  error?: string;
  setWorkspace(id: string): void;
  clearError(): void;
  loadWorkspaces(): Promise<void>;
  refresh(): Promise<void>;
}
export const useLedgerStore = create<LedgerState>((set, get) => ({
  demoIds: [],
  workspaces: [],
  accounts: [],
  categories: [],
  contacts: [],
  taxes: [],
  transactions: [],
  documents: [],
  rules: [],
  occurrences: [],
  budgets: [],
  audit: [],
  loading: false,
  setWorkspace: (workspaceId) => {
    if (
      !get().workspaces.some((w) => w.id === workspaceId) ||
      workspaceId === get().workspaceId
    )
      return;
    set({ ...blank, workspaceId, loading: true });
    void get().refresh();
  },
  clearError: () => set({ error: undefined }),
  loadWorkspaces: async () => {
    const request = ++listRevision;
    try {
      set({ loading: true });
      const workspaces = unwrap(await window.ledgerApi.workspaces.list());
      const demoIds = (
        await Promise.all(
          workspaces.map(async (w) =>
            unwrap(await window.ledgerApi.workspaces.isDemo(w.id)) ? w.id : "",
          ),
        )
      ).filter(Boolean);
      if (request !== listRevision) return;
      const workspaceId =
        get().workspaceId &&
        workspaces.some((item) => item.id === get().workspaceId)
          ? get().workspaceId
          : workspaces[0]?.id;
      set({
        ...(workspaceId !== get().workspaceId ? blank : {}),
        workspaces,
        demoIds,
        workspaceId,
        loading: !!workspaceId,
      });
      if (workspaceId) await get().refresh();
    } catch (error) {
      if (request !== listRevision) return;
      set({
        loading: false,
        error:
          error instanceof Error ? error.message : "Unable to load workspaces",
      });
    }
  },
  refresh: async () => {
    const workspaceId = get().workspaceId;
    if (!workspaceId) return;
    const request = ++revision;
    const stale = () =>
      request !== revision || get().workspaceId !== workspaceId;
    set({ loading: true });
    try {
      if(window.ledgerApi.workspaces.activate) unwrap(await window.ledgerApi.workspaces.activate(workspaceId));
      if(stale())return;
      const [
          accounts,
          categories,
          contacts,
          taxes,
          transactions,
          documents,
          recurring,
          budgets,
          audit,
          dashboard,
        ] = await Promise.all([
          window.ledgerApi.accounts.list(workspaceId, true),
          window.ledgerApi.categories.list(workspaceId, true),
          window.ledgerApi.contacts.list(workspaceId),
          window.ledgerApi.taxes.list(workspaceId),
          window.ledgerApi.transactions.list(workspaceId),
          window.ledgerApi.documents.list(workspaceId),
          window.ledgerApi.recurring.list(workspaceId),
          window.ledgerApi.budgets.list(workspaceId),
          window.ledgerApi.audit.list(workspaceId),
          window.ledgerApi.reports.dashboard(workspaceId),
        ]),
        recurringData = unwrap(recurring);
      if (stale()) return;
      set({
        accounts: unwrap(accounts),
        categories: unwrap(categories),
        contacts: unwrap(contacts),
        taxes: unwrap(taxes),
        transactions: unwrap(transactions),
        documents: unwrap(documents),
        rules: recurringData.rules,
        occurrences: recurringData.occurrences,
        budgets: unwrap(budgets),
        audit: unwrap(audit),
        dashboard: unwrap(dashboard),
        loading: false,
      });
    } catch (error) {
      if (stale()) return;
      set({
        loading: false,
        error:
          error instanceof Error
            ? error.message
            : "Unable to refresh workspace",
      });
    }
  },
}));

export async function practiceWorkspace(purpose?:import('../shared/types').Purpose) {
  const state=useLedgerStore.getState();
  const source=state.workspaces.find(w=>w.id===state.workspaceId);
  const choice=purpose??source?.purpose??'personal';
  const existing=state.workspaces.find(w=>w.kind==='practice'&&w.purpose===choice);
  if(existing)return existing.id;
  const created=unwrap(await window.ledgerApi.workspaces.createDemo({
    purpose:choice,locale:source?.locale??navigator.language,currency:source?.currency??'LKR',
    timezone:source?.timezone??Intl.DateTimeFormat().resolvedOptions().timeZone
  }));
  await state.loadWorkspaces();
  return created.id;
}
