import { useEffect, useRef, useState } from "react";
import { driver, type Driver } from "driver.js";
import "driver.js/dist/driver.css";
import { GraduationCap } from "lucide-react";
import {
  lessons,
  paths,
  exercises,
  levels,
  rank,
  reminderDue,
  type LearningState,
} from "../../shared/learning";
import type { Workspace, Purpose } from "../../shared/types";
import type { Page } from "../App";
import { practiceWorkspace, useLedgerStore } from "../store";
import { Button, Card, Input, Modal } from "./ui";
import { PipPanel } from "./Progress";

const glossary = {
  Account:
    "A place where money is held or owed, such as cash, a bank account or a credit card.",
  "Opening balance":
    "The amount already in an account when you start tracking it.",
  Reconciliation:
    "Checking that a recorded transaction matches a statement. Marking it does not change the balance.",
  Receivables: "Amounts customers still owe you.",
  Payables: "Amounts you still owe suppliers.",
  "Accrual accounting":
    "Recording income when earned and costs when incurred, even when money moves later.",
  "Cash flow": "Money entering and leaving your accounts over a period.",
  Transfer:
    "Movement between your own accounts. It does not create new income.",
  Budget: "A spending target for a category and period.",
  Profit: "Revenue less expenses for the selected period.",
  Invoice: "A request for payment sent to a customer.",
  Bill: "A payment request received from a supplier.",
  "App lock":
    "The PIN protects access through Tillgrove. Ledger files and attachments on disk are unencrypted.",
  "Windows Hello":
    "Optional device authentication. If unavailable, unlock with your Tillgrove PIN.",
  Backup:
    "A local recovery copy of the database and its attachments. Restore replaces the whole local profile.",
  "Net worth": "Included assets minus included liabilities, used to understand your financial position. For example, 10,000 in assets less 3,000 owed is 7,000.",
  Assets: "Things you hold or are owed, such as bank cash or an amount a customer owes you. They contribute to your financial position.",
  Liabilities: "Amounts you owe, such as a card balance or supplier bill. For example, a 300 card debt reduces net worth by 300.",
  "Base currency": "The workspace's primary accounting currency. For example, a USD workspace can also contain an account in EUR.",
  "Display currency": "The currency used for an estimated combined view. Selecting USD to view EUR balances does not change the original account or entries.",
  "Account currency": "The fixed currency of an account. For example, a EUR account keeps its balance in EUR even when the display currency is USD.",
  "Exchange rate": "The relationship between two currencies. For example, 1 EUR = 1.2 USD is an estimate of the USD value of one euro.",
  "Currency conversion": "An estimate in another currency using an exchange rate. For example, 10 EUR at 1.2 USD per EUR is approximately 12 USD.",
  "Excluded accounts": "Accounts omitted from the Accounts overview while their records remain intact. For example, excluding a 50 cash account leaves its transactions unchanged.",
  "Foreign exchange exposure": "The effect of exchange-rate changes on the displayed value of a foreign balance. For example, a EUR balance may display differently in USD when the rate moves.",
  "Realized exchange gains and losses": "A difference arising when a foreign-currency amount is settled. For example, a payment may convert at a different rate from the original invoice; Tillgrove does not automatically post this adjustment.",
  "Unrealized exchange gains and losses": "A change in the estimated value of an unsettled foreign balance. For example, an unpaid EUR invoice can have a different USD estimate later; Tillgrove does not automatically post this adjustment.",
  "Cross-currency transfer": "Moving money between your own accounts in different currencies. Record the actual amount received and any fee; the transfer itself is not ordinary income or spending.",
  "Foreign currency accounts": "Accounts keep their own currency. A converted overview is an estimate and may be unavailable when a rate is missing. Open the currency basics tutorial to review this guidance.",
};
const last = "tillgrove:cloud:last",
  off = "tillgrove:cloud:off";
export function ReminderSettings() {
  const [enabled, set] = useState(() => !localStorage.getItem(off));
  return (
    <label className="learn-check">
      <input
        type="checkbox"
        checked={enabled}
        onChange={(e) => {
          set(e.target.checked);
          if (e.target.checked) {
            localStorage.removeItem(off);
            localStorage.setItem(last, String(Date.now()));
          } else localStorage.setItem(off, "1");
        }}
      />{" "}
      Weekly Cloud preview reminders
    </label>
  );
}
export function PracticeTools({ workspace: w }: { workspace: Workspace }) {
  const [error, setError] = useState("");
  const remove = async () => {
    if (!window.confirm("Remove this sample workspace and everything in it?"))
      return;
    const result = await window.ledgerApi.workspaces.removeDemo(w.id);
    if (!result.ok) return setError(result.error.message);
    localStorage.removeItem("trackbuddy:setup:" + w.id);
    await useLedgerStore.getState().loadWorkspaces();
  };
  const choose = async (p: Purpose, reset = false) => {
    try {
      const state = useLedgerStore.getState();
      if (reset) {
        if (
          !window.confirm(
            "Replace this Practice workspace and its attachments with fresh examples? Your XP and other workspaces are kept.",
          )
        )
          return;
        const result = await window.ledgerApi.workspaces.reset(w.id);
        if (!result.ok) throw Error(result.error.message);
        await state.loadWorkspaces();
        state.setWorkspace(result.data.id);
      } else state.setWorkspace(await practiceWorkspace(p));
    } catch (e) {
      setError((e as Error).message);
    }
  };
  return (
    <Card>
      <h2 data-tour="practice">Practice</h2>
      <p className="muted">
        Use fictional records. Your learning progress follows you.
      </p>
      <div className="pip-options">
        {(["personal", "business"] as const).map((p) => (
          <Button
            key={p}
            variant="secondary"
            disabled={w.kind === "practice" && w.purpose === p}
            onClick={() => void choose(p)}
          >
            {p === "personal" ? "Personal" : "Business"} Practice
          </Button>
        ))}
        {w.kind === "practice" && w.purpose && (
          <Button
            variant="danger"
            onClick={() => void choose(w.purpose!, true)}
          >
            Reset this Practice
          </Button>
        )}
        {w.kind === "practice" && (
          <Button variant="ghost" onClick={() => void remove()}>
            Remove sample workspace
          </Button>
        )}
      </div>
      {error && <p role="alert">{error}</p>}
    </Card>
  );
}
const targets: Record<string, string> = {
  welcome: "navigation",
  switch: "switch",
  navigation: "navigation",
  profile: "profile",
  practice: "practice",
  security: "security",
  backup: "backup",
  pip: "pip",
  preferences: "preferences",
  theme: "theme",
  help: "help",
};
type Lesson = (typeof lessons)[number];
const empty: LearningState = { earned: [], steps: {}, xp: 0 };
export function LearningHub({
  workspace: w,
  page,
  go,
  open,
  close,
  free,
}: {
  workspace: Workspace;
  page: Page;
  go: (p: Page) => void;
  open: boolean;
  close: () => void;
  free: boolean;
}) {
  const [state, set] = useState(empty),
    [query, search] = useState(""),
    [section, tab] = useState("Tours"),
    [path, choose] = useState<Purpose>(w.purpose ?? "personal"),
    [message, notify] = useState(""),
    [popup, show] = useState(false);
  const tour = useRef<Driver | undefined>(undefined),
    alive = useRef(true);
  const [revision, bump] = useState(0);
  useEffect(() => {
    if (!open) return;
    search("");
    void window.ledgerApi.guide.setup().then((r) => {
      if (
        r.ok &&
        r.data?.experience === "beginner" &&
        r.data.status === "completed" &&
        !localStorage.getItem("guide:introduced")
      ) {
        tab("Getting started");
        localStorage.setItem("guide:introduced", "1");
      }
    });
  }, [open]);
  useEffect(
    () => window.ledgerApi.guide.onChange(() => bump((v) => v + 1)),
    [],
  );
  const sync = (next: LearningState) => {
    if (!alive.current) return;
    set(next);
    const previous = Number(localStorage.getItem("pip:xp") || 0);
    localStorage.setItem("pip:xp", String(next.xp));
    window.dispatchEvent(new Event("pip-change"));
    if (rank(next.xp) > rank(previous) && !localStorage.getItem("pip:quiet"))
      window.dispatchEvent(
        new CustomEvent("trackbuddy-celebration", {
          detail:
            "Pip reached level " +
            rank(next.xp) +
            "! Equip " +
            levels[rank(next.xp) - 1]![2] +
            " in Settings.",
        }),
      );
  };
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      tour.current?.destroy();
    };
  }, []);
  useEffect(() => {
    let valid = true;
    void window.ledgerApi.guide.progress().then((r) => {
      if (valid && r.ok) sync(r.data);
    });
    return () => {
      valid = false;
    };
  }, [open, revision, page]);
  useEffect(() => {
    if (!free || w.kind !== "live" || page !== "dashboard" || open) {
      show(false);
      return;
    }
    if (!localStorage.getItem(last))
      localStorage.setItem(last, String(Date.now()));
    const timer = setInterval(() => {
      if (
        !document.hasFocus() ||
        document.querySelector(
          "[role=dialog],[role=menu],[role=listbox],.driver-active,input:focus,textarea:focus",
        ) ||
        tour.current
      )
        return;
      if (
        reminderDue(
          Date.now(),
          Number(localStorage.getItem(last)),
          !!localStorage.getItem(off),
        )
      ) {
        localStorage.setItem(last, String(Date.now()));
        show(true);
      }
    }, 4000);
    return () => clearInterval(timer);
  }, [free, page, w.kind, open]);
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => notify(""), 5000);
    return () => clearTimeout(timer);
  }, [message]);
  const start = async (lesson: Lesson) => {
    const [id, route, title, intro, body] = lesson;
    close();
    go(route);
    notify("");
    const save = async (index: number) => {
      const r = await window.ledgerApi.guide.step(id, index);
      if (r.ok) sync(r.data);
      else notify(r.error.message);
      return r.ok;
    };
    const index = state.steps[id] ?? 0;
    const origin = document.activeElement;
    const restore = () => {
      if (origin instanceof HTMLElement && origin.isConnected) origin.focus();
      else
        document
          .querySelector<HTMLElement>('[aria-label="Open Tillgrove Guide"]')
          ?.focus();
    };
    for (let attempt = 0; attempt < 60 && alive.current; attempt++) {
      await new Promise((resolve) => setTimeout(resolve, 75));
      if (!alive.current) return;
      const root = document.querySelector('[data-tour="' + route + '"]');
      if (!root || document.querySelector("[role=dialog]")) continue;
      const first = targets[id]
        ? (document.querySelector('[data-tour="' + targets[id] + '"]') ?? root)
        : (root.querySelector("h1,h2") ?? root);
      const controls: Record<string, string> = {
        income: "quick",
        expense: "quick",
        transfer: "entry",
        backup: "backup-action",
        switch: "switch",
        profile: "profile",
        navigation: "quick",
      };
      const specific =
        document.querySelector('[data-tour="' + (controls[id] ?? id) + '"]') ??
        root.querySelector("h2,h1") ??
        first;
      const hiddenPanel=(specific.closest('section[hidden][id^="settings-"]') ?? first.closest('section[hidden][id^="settings-"]'));
      if(hiddenPanel){
        document.querySelector<HTMLButtonElement>('.settings-index button[aria-controls="'+hiddenPanel.id+'"]')?.click();
        continue;
      }
      const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
      const d = driver({
        animate: !reduce,
        smoothScroll: !reduce,
        showProgress: true,
        allowKeyboardControl: true,
        disableActiveInteraction: true,
        popoverClass: "tillgrove-tour",
        nextBtnText: "Next",
        doneBtnText: "Finish",
        prevBtnText: "Back",
        onDestroyed: () => {
          tour.current = undefined;
          if (alive.current) restore();
        },
        onPopoverRender: ({ closeButton }) => {
          closeButton.setAttribute("aria-label", "Skip tour");
          closeButton.title = "Skip and resume later";
        },
        onNextClick: async () => {
          if (d.getActiveIndex() === 0) {
            if (await save(1)) d.moveNext();
          } else if (await save(2)) {
            d.destroy();
            notify("Completed " + title + ". View your XP in Tillgrove Guide.");
          }
        },
        onPrevClick: async () => {
          if (await save(0)) d.movePrevious();
        },
        steps: [
          { element: first, popover: { title, description: intro } },
          { element: specific, popover: { title: intro, description: body } },
        ],
      });
      tour.current = d;
      if ((await save(index)) && alive.current) d.drive(index);
      return;
    }
    notify("This screen is still loading. Reopen the Guide to resume.");
  };
  const nextLesson = lessons.find(
    (l) =>
      l[0] ===
      paths[path].find(
        (id) => !state.earned.includes("chapter:" + path + ":" + id),
      ),
  );
  const match = (s: string) =>
    s.toLowerCase().includes(query.trim().toLowerCase());
  const lessonRow = (item: Lesson) => {
    const [id, route, title, intro, body] = item;
    const completed = state.earned.includes("tour:" + id);
    const task = exercises[id];
    const done = state.earned.includes(path + ":" + id);
    return (
      <article key={id} className="lesson">
        <div>
          <strong>{title}</strong>
          <p>{section === "Tutorials" ? body : intro}</p>
          {section === "Learn by doing" && (
            <small>
              {state.earned.includes("chapter:" + path + ":" + id)
                ? "Chapter complete"
                : task && !done
                  ? "Exercise · " + body
                  : "Complete the tour to finish the chapter."}
            </small>
          )}
        </div>
        <div>
          <Button variant="secondary" onClick={() => void start(item)}>
            {state.steps[id] !== undefined
              ? "Resume"
              : completed
                ? "Replay"
                : "Start tour"}
          </Button>
          {section === "Learn by doing" && task && !done && (
            <Button
              variant="ghost"
              onClick={async () => {
                try {
                  const id = await practiceWorkspace(path);
                  useLedgerStore.getState().setWorkspace(id);
                  go(route);
                  close();
                } catch (e) {
                  notify((e as Error).message);
                }
              }}
            >
              Practise
            </Button>
          )}
        </div>
      </article>
    );
  };
  return (
    <>
      {message && (
        <button
          className="lesson-toast"
          role="status"
          onClick={() => notify("")}
        >
          {message} ×
        </button>
      )}
      <Modal
        open={popup}
        onOpenChange={show}
        title="Keep your finances backed up"
        description="Tillgrove Cloud is coming soon. Explore encrypted cloud backups and upcoming features for individuals and businesses."
      >
        <div className="setup-actions">
          <Button
            onClick={() => {
              show(false);
              go("cloud-features");
            }}
          >
            View plans
          </Button>
          <Button variant="secondary" onClick={() => show(false)}>
            Remind me later
          </Button>
        </div>
        <label className="learn-check">
          <input
            type="checkbox"
            onChange={() => {
              localStorage.setItem(off, "1");
              show(false);
            }}
          />{" "}
          Don't show this again
        </label>
      </Modal>
      <Modal
        open={open}
        onOpenChange={(v) => {
          if (!v) close();
        }}
        title="Tillgrove Guide"
        description="Learn offline with Pip. Every local tool is free."
      >
        <div className="guide-body">
          <div className="pip-options">
            {[
              "Tours",
              "Learn by doing",
              "Tutorials",
              "Glossary",
              "Getting started",
              "Troubleshooting",
            ].map((name) => (
              <Button
                key={name}
                variant={name === section ? "primary" : "secondary"}
                onClick={() => {
                  tab(name);
                  search("");
                }}
              >
                {name}
              </Button>
            ))}
          </div>
          <Input
            aria-label="Search guide"
            placeholder="Search this section"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          {section === "Learn by doing" && (
            <>
              <PipPanel id={w.id} settings />
              <div className="pip-options">
                {(["personal", "business"] as const).map((p) => (
                  <Button
                    key={p}
                    variant={path === p ? "primary" : "secondary"}
                    onClick={() => choose(p)}
                  >
                    {p === "personal" ? "Personal" : "Business"} path
                  </Button>
                ))}
              </div>
              <p>
                {nextLesson
                  ? "Pip suggests " + nextLesson[2] + ". " + nextLesson[3] + "."
                  : "You completed this path."}
              </p>
              <p>
                {
                  paths[path].filter((id) =>
                    state.earned.includes("chapter:" + path + ":" + id),
                  ).length
                }{" "}
                of 10 chapters · Start a tour, then try its exercise using
                fictional records.
              </p>
              {paths[path]
                .map((id) => lessons.find((l) => l[0] === id)!)
                .filter((l) => match(l.join(" ")))
                .map(lessonRow)}
            </>
          )}
          {section === "Getting started" && (
            <>
              <Button
                onClick={() => {
                  close();
                  window.dispatchEvent(new Event("resume-setup"));
                }}
              >
                Resume or restart setup
              </Button>
              <PracticeTools workspace={w} />
              {lessons
                .slice(0, 5)
                .filter((l) => match(l.join(" ")))
                .map(lessonRow)}
            </>
          )}
          {section === "Glossary" &&
            Object.entries(glossary)
              .filter((row) => match(row.join(" ")))
              .map(([word, definition]) => (
                <article className="lesson" key={word}>
                  <div>
                    <strong>{word}</strong>
                    <p>{definition}</p>
                  </div>
                </article>
              ))}
          {section === "Troubleshooting" && (
            <>
              <p>
                Windows Hello unavailable? Unlock with your PIN and check
                Windows sign-in options. If a backup fails, choose a writable
                folder outside the application data folder. Missing entries?
                Check the active workspace, filters and date range.
              </p>
              {lessons
                .filter(
                  (l) =>
                    ["backup", "security", "switch", "practice"].includes(
                      l[0],
                    ) && match(l.join(" ")),
                )
                .map(lessonRow)}
            </>
          )}
          {["Tours", "Tutorials"].includes(section) && (
            <>
              {section === "Tutorials" && match('foreign currency accounts currency basics') && <article className="lesson"><div><strong>Foreign currency accounts</strong><p>Review how native balances and estimated conversions work.</p><Button type="button" variant="secondary" onClick={()=>{close();window.dispatchEvent(new CustomEvent('tillgrove:currency-guide',{detail:{id:w.id,kind:w.kind}}));}}>Review currency basics</Button></div></article>}
              <p>
                <GraduationCap size={17} /> {state.xp} XP ·{" "}
                {state.earned.filter((k) => k.startsWith("tour:")).length} of{" "}
                {lessons.length} tours complete
              </p>
              {lessons.filter((l) => match(l.join(" "))).map(lessonRow)}
            </>
          )}
          {message && <p role="status">{message}</p>}
        </div>
      </Modal>
    </>
  );
}
