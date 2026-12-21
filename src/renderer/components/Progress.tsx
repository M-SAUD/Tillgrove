import { useEffect, useState } from "react";
import { levels, rank } from "../../shared/learning";
import { Buddy } from "./Buddy";
import { Button, Card } from "./ui";

const items = { setup: "Visor", backup: "Glasses", report: "Bow tie" } as const;
type Achievement = keyof typeof items;
export type Accessory =
  (typeof items)[Achievement] | (typeof levels)[number][2];
const key = "tillgrove:pip:shared";
function progress(id: string) {
  let data: Record<string, unknown> | undefined;
  try {
    data = JSON.parse(localStorage.getItem(key) || "{}");
  } catch {
    /* Local preferences are optional. */
  }
  const xp = Number(localStorage.getItem("pip:xp") || 0),
    level = rank(xp);
  const unlocked: Accessory[] = levels.slice(0, level).map((item) => item[2]);
  try {
    for (const oldKey of Object.keys(localStorage).filter(
      (k) => k.startsWith("tillgrove:pip:") && k !== key,
    )) {
      const old = JSON.parse(localStorage.getItem(oldKey) || "{}");
      data ??= {};
      for (const item of Object.keys(items))
        if (old[item] === true) data[item] = true;
      if (oldKey.endsWith(":" + id)) {
        data.equipped ??= old.equipped;
        data.hidden ??= old.hidden;
      }
    }
  } catch {
    /* Keep usable preferences if an outdated value is malformed. */
  }
  // A saved onboarding selection confirms setup on older installs.
  let setup = false;
  try {
    setup = Object.keys(localStorage).some((k) =>
      k.startsWith("trackbuddy:setup:"),
    );
  } catch {
    /* optional */
  }
  if (data?.setup === true || setup) unlocked.push(items.setup);
  if (data?.backup === true) unlocked.push(items.backup);
  if (data?.report === true) unlocked.push(items.report);
  const equipped: Accessory =
    unlocked.find((item) => item === data?.equipped) ?? "None";
  return { xp, level, unlocked, equipped, hidden: data?.hidden === true };
}
function update(
  id: string,
  change: Partial<Record<Achievement, boolean>> & {
    equipped?: Accessory;
    hidden?: boolean;
  },
) {
  const { unlocked, equipped, hidden } = progress(id);
  try {
    localStorage.setItem(
      key,
      JSON.stringify({
        setup: unlocked.includes("Visor"),
        backup: unlocked.includes("Glasses"),
        report: unlocked.includes("Bow tie"),
        equipped,
        hidden,
        ...change,
      }),
    );
    window.dispatchEvent(new Event("pip-change"));
    return true;
  } catch {
    return false;
  }
}
export function equipLevelReward(id:string) {
  const {level}=progress(id);
  return update(id,{equipped:levels[level-1]![2]});
}
export function award(id: string, achievement: Achievement) {
  const item = items[achievement],
    state = progress(id);
  if (state.unlocked.includes(item)) return;
  if (update(id, { [achievement]: true }) && !state.hidden) {
    window.dispatchEvent(
      new CustomEvent("trackbuddy-celebration", {
        detail:
          "Pip unlocked a new accessory! " +
          item +
          " is available in Settings.",
      }),
    );
  }
}
export function usePip(id: string) {
  const [, refresh] = useState(0);
  useEffect(() => {
    const handle = () => refresh((n) => n + 1);
    window.addEventListener("pip-change", handle);
    return () => window.removeEventListener("pip-change", handle);
  }, []);
  return progress(id);
}
export function PipPanel({
  id,
  settings = false,
}: {
  id: string;
  settings?: boolean;
}) {
  const { xp, level, unlocked, equipped, hidden } = usePip(id);
  const [quiet, mute] = useState(() => !!localStorage.getItem("pip:quiet"));
  const [failed, setFailed] = useState(false);
  return (
    <Card className="pip-panel">
      <div className="pip-heading">
        {!hidden && <Buddy expression="cheerful" accessory={equipped} />}
        <div>
          <h2>
            Pip · Level {level} · {levels[level - 1]![1]}
          </h2>
          <progress
            data-tour="pip"
            aria-label="Pip level"
            value={xp}
            max={levels[level]?.[0] ?? 1600}
          />
          <p>
            {xp} XP{" "}
            {levels[level]
              ? `· ${levels[level]![0] - xp} XP to unlock ${levels[level]![2]}`
              : "· Maximum level reached"}
          </p>
          <p>
            {!unlocked.includes("Visor")
              ? "Finish setup to unlock a visor."
              : !unlocked.includes("Glasses")
                ? "Create a local backup to unlock glasses."
                : !unlocked.includes("Bow tie")
                  ? "Export a report to unlock a bow tie."
                  : "You’ve earned the three starter accessories. Keep learning for more."}
          </p>
        </div>
      </div>
      {settings && (
        <>
          <div className="pip-options">
            {unlocked.map((item) => (
              <Button
                key={item}
                variant={equipped === item ? "primary" : "secondary"}
                aria-pressed={equipped === item}
                onClick={() => setFailed(!update(id, { equipped: item }))}
              >
                {item}
              </Button>
            ))}
          </div>
          <label>
            <input
              type="checkbox"
              checked={!hidden}
              onChange={(e) =>
                setFailed(!update(id, { hidden: !e.target.checked }))
              }
            />{" "}
            Show Pip
          </label>
          <label>
            <input
              type="checkbox"
              checked={!quiet}
              onChange={(e) => {
                mute(!e.target.checked);
                if (e.target.checked) localStorage.removeItem("pip:quiet");
                else localStorage.setItem("pip:quiet", "1");
              }}
            />{" "}
            Celebrate achievements
          </label>
          {failed && (
            <p role="alert">Could not save this preference on this device.</p>
          )}
        </>
      )}
    </Card>
  );
}
