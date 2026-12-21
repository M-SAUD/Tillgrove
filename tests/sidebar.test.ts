import { afterEach, expect, test, vi } from "vitest";
import { planName } from "../src/renderer/components/layout/CloudFeatures";
import { initials } from "../src/renderer/components/layout/WorkspaceAvatar";
import { useLedgerStore } from "../src/renderer/store";

afterEach(() => {
  vi.unstubAllGlobals();
  useLedgerStore.setState(useLedgerStore.getInitialState(), true);
});
test("offline profile, verified cloud plans and unknown status remain distinct", () => {
  expect(initials("  Alex  River Stone ")).toBe("AR");
  expect(planName()).toBe("Plan unavailable");
  expect(planName({ connected: false, configured: false })).toBe("Free plan");
  expect(planName({ connected: true, configured: true })).toBe(
    "Plan unavailable",
  );
  for (const plan of [null, "business", "individual"] as const) {
    expect(
      planName({
        connected: true,
        configured: true,
        account: { plan, cloudBackupAvailable: !!plan },
      }),
    ).toBe(
      plan === "business"
        ? "Business plan"
        : plan
          ? "Individual plan"
          : "Free plan",
    );
  }
});
test("a slow practice response cannot overwrite a later real workspace", async () => {
  const ok = (data: unknown) => ({ ok: true, data });
  let resolve!: (value: unknown) => void;
  const delayed = new Promise((r) => {
    resolve = r;
  });
  const list = { list: () => ok([]) };
  const workspaces = ["live", "demo"].map((id) => ({
    id,
    name: id,
    currency: "USD",
    locale: "en-US",
    fiscalYearStartMonth: 1,
    timezone: "UTC",
    createdAt: "",
  }));
  vi.stubGlobal("window", {
    ledgerApi: {
      workspaces: {
        list: () => ok(workspaces),
        isDemo: (id: string) => ok(id === "demo"),
      },
      accounts: {
        list: (id: string) =>
          id === "demo" ? delayed : ok([{ name: "Real" }]),
      },
      categories: list,
      contacts: list,
      taxes: list,
      budgets: list,
      documents: list,
      audit: list,
      transactions: list,
      recurring: { list: () => ok({ rules: [], occurrences: [] }) },
      reports: { dashboard: (id: string) => ok({ id }) },
    },
  });
  const state = useLedgerStore.getState;
  await state().loadWorkspaces();
  expect(state().demoIds).toEqual(["demo"]);
  state().setWorkspace("demo");
  expect(state().accounts).toEqual([]);
  expect(state().dashboard).toBeUndefined();
  state().setWorkspace("live");
  await vi.waitFor(() => expect(state().loading).toBe(false));
  resolve(ok([{ name: "Sample" }]));
  await new Promise((r) => setTimeout(r, 0));
  expect(state().accounts).toEqual([{ name: "Real" }]);
  expect(state().dashboard).toEqual({ id: "live" });
  state().setWorkspace("missing");
  expect(state().workspaceId).toBe("live");
});
