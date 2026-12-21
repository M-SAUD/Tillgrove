import { z } from "zod";
import { getSqlite } from "../db/client";
import {
  guideSchema,
  paths,
  exercises,
  lessons,
  type LearningState,
} from "../../shared/learning";
function save(key: string, value: unknown) {
  getSqlite()
    .prepare(
      "INSERT OR REPLACE INTO settings(key,value,updated_at) VALUES(?,?,?)",
    )
    .run("guide:" + key, JSON.stringify(value), new Date().toISOString());
}
function read(key: string) {
  const row = getSqlite()
    .prepare("SELECT value FROM settings WHERE key=?")
    .get("guide:" + key) as { value: string } | undefined;
  return row ? JSON.parse(row.value) : undefined;
}
export const loadSetup = () => guideSchema.optional().parse(read("setup"));
export const storeSetup = (value: unknown) =>
  save("setup", guideSchema.parse(value));
export function progress(): LearningState {
  const rows = getSqlite().prepare("SELECT id,xp FROM achievements").all() as {
    id: string;
    xp: number;
  }[];
  return {
    earned: rows.map((r) => r.id),
    xp: rows.reduce((sum, r) => sum + r.xp, 0),
    steps: read("steps") ?? {},
  };
}
function award(id: string, xp: number) {
  getSqlite()
    .prepare("INSERT OR IGNORE INTO achievements VALUES(?,?,?)")
    .run(id, xp, new Date().toISOString());
}
function chapters() {
  const done = new Set(progress().earned);
  for (const [purpose, path] of Object.entries(paths)) {
    let complete = true;
    for (const id of path) {
      if (
        done.has("tour:" + id) &&
        (!exercises[id] || done.has(purpose + ":" + id))
      )
        award("chapter:" + purpose + ":" + id, 50);
      else complete = false;
    }
    if (complete) award("path:" + purpose, 100);
  }
}
export function tourStep(raw: unknown, index: unknown) {
  const id = z.string().parse(raw),
    step = z.number().int().min(0).max(2).parse(index);
  if (!lessons.some(([key]) => key === id)) throw Error("Unknown lesson");
  const { steps } = progress();
  if (step > (steps[id] ?? 0) + 1)
    throw Error("Complete the previous step first.");
  if (step === 2) {
    delete steps[id];
    award("tour:" + id, id === "welcome" ? 10 : 15);
    chapters();
  } else steps[id] = step;
  save("steps", steps);
  return progress();
}
export function recordSuccess(
  workspaceId: string | undefined,
  channel: string,
  args: unknown[],
  result: unknown,
) {
  if (
    !workspaceId ||
    result === null ||
    result === false ||
    (channel === "reports:generate" && args[4] !== true)
  )
    return;
  const input = args[0] as { type?: string; kind?: string } | undefined;
  const action =
    channel === "transactions:create"
      ? channel + ":" + input?.type
      : channel === "documents:create"
        ? channel + ":" + input?.kind
        : channel === "attachments:add"
          ? "attachments:add-selected"
          : channel;
  const id = Object.keys(exercises).find((key) => exercises[key] === action);
  if (!id || (id === "review" && args[1] !== true)) return;
  const w = getSqlite()
    .prepare("SELECT purpose FROM workspaces WHERE id=?")
    .get(workspaceId) as { purpose: string } | undefined;
  if (!w?.purpose) return;
  if (
    getSqlite()
      .prepare("SELECT 1 FROM achievements WHERE id=?")
      .get(w.purpose + ":" + id)
  )
    return;
  award(
    w.purpose + ":" + id,
    ["transfer", "payment", "invoice", "bill", "report"].includes(id) ? 40 : 25,
  );
  chapters();
  return true;
}
