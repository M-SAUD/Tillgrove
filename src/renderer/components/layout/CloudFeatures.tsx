import { Check, Cloud, HardDrive, ShieldCheck, Users } from "lucide-react";
import type { CloudStatus } from "../../../shared/types";

export function planName(status?: CloudStatus) {
  if (!status) return "Plan unavailable";
  if (!status.connected) return "Free plan";
  if (!status.account) return "Plan unavailable";
  return status.account.plan === "business"
    ? "Business plan"
    : status.account.plan === "individual"
      ? "Individual plan"
      : "Free plan";
}
const plans = [
  {
    name: "Free",
    icon: HardDrive,
    price: "$0",
    unit: "forever",
    items: [
      "Personal and business workspaces",
      "Accounts, budgets and reports",
      "Invoices and bills",
      "Local backup and restore",
    ],
  },
  {
    name: "Individual",
    icon: ShieldCheck,
    price: "$9",
    unit: "per month",
    items: [
      "Everything in Free",
      "Encrypted cloud backups",
      "Restore with a password or recovery key",
      "1 GB per personal vault",
    ],
  },
  {
    name: "Business",
    icon: Users,
    price: "$15",
    unit: "per user per month",
    items: [
      "Everything in Individual",
      "Shared backup vaults",
      "Owner, editor and viewer roles",
      "1 GB per shared vault",
    ],
  },
];
const questions = [
  [
    "Do I need an account?",
    "No. All local tools stay free and work offline, including Personal and Business workspaces. A Business workspace does not require a Business subscription.",
  ],
  [
    "How do backups work?",
    "Local backups stay in a folder you choose. Cloud backups will be encrypted on your device before upload. Your PIN locks the app. It does not encrypt local ledger files.",
  ],
  [
    "What if I forget my backup password?",
    "Use your recovery key. If you lose both, encrypted backups cannot be recovered.",
  ],
  [
    "What happens if I cancel?",
    "Local records stay on your device. Under the planned policy, cloud backup access pauses until you reactivate.",
  ],
  [
    "Will my devices sync automatically?",
    "No. Backups are snapshots that you restore. They do not provide two-way synchronization.",
  ],
  [
    "Can teammates see my records?",
    "Local workspaces stay on your device. Business will let you grant access to shared backup vaults. Live ledger collaboration is unavailable.",
  ],
];
export function CloudFeatures({ plan }: { plan: string }) {
  return (
    <section className="cloud-pricing">
      <div className="cloud-kicker">
        <Cloud size={18} /> Tillgrove Cloud
      </div>
      <h1>Cloud features</h1>
      <p>
        Keep tracking for free on this device. Add encrypted backups or share a
        backup vault with your team when cloud plans launch.
      </p>
      <div className="plan-grid">
        {plans.map(({ name, price, unit, items, icon: Icon }) => (
          <article
            key={name}
            className="plan-card"
            data-current={plan === name + " plan"}
          >
            <h2>
              <Icon size={19} />
              {name}
            </h2>
            <div>
              <strong>{price}</strong> {unit}
            </div>
            <ul>
              {items.map((item) => (
                <li key={item}>
                  <Check size={16} />
                  {item}
                </li>
              ))}
            </ul>
            <b>
              {plan === name + " plan"
                ? "Current plan"
                : name === "Free"
                  ? "Included"
                  : "Coming soon"}
            </b>
          </article>
        ))}
      </div>
      <p className="muted">
        Prices in USD. Public sign-up and billing are closed. Cloud features are
        in private testing.
      </p>
      <details>
        <summary>Compare all features</summary>
        <table>
          <thead>
            <tr>
              <th>Feature</th>
              {plans.map((p) => (
                <th key={p.name}>{p.name}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {[
              "Offline access",
              "Personal and business workspaces",
              "Accounts and transactions",
              "Budgets and reports",
              "Invoices and bills",
              "Local backup and restore",
              "Encrypted cloud backup and restore",
              "Recovery key",
              "Cloud storage",
              "Shared backup vaults",
              "Team roles",
            ].map((feature, i) => (
              <tr key={feature}>
                <th scope="row">{feature}</th>
                {plans.map((p, j) => (
                  <td key={p.name}>
                    {i === 8 && j
                      ? "1 GB per vault"
                      : i < 6 || j === 2 || (j === 1 && i < 9)
                        ? "Yes"
                        : "—"}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
      <h2>Frequently asked questions</h2>
      {questions.map(([q, a]) => (
        <details key={q}>
          <summary>{q}</summary>
          <p>{a}</p>
        </details>
      ))}
    </section>
  );
}
