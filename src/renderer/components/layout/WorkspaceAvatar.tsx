import { lazy, Suspense, useState } from "react";
import { BriefcaseBusiness, Wallet } from "lucide-react";
import { Button } from "../ui";
const IconPicker = lazy(() => import("./WorkspaceIcons"));
export const colors = [
  "Lavender",
  "Blue",
  "Mint",
  "Peach",
  "Rose",
  "Gold",
  "Teal",
  "Slate",
];
type Appearance = { icon?: string; color?: string };
const key = (id: string) => "tillgrove:appearance:" + id;
export function preference(key: string) {
  try {
    return localStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
}
export function initials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => Array.from(part)[0])
    .join("")
    .toUpperCase();
}
function read(id: string): Appearance {
  try {
    const { icon, color } = JSON.parse(preference(key(id)));
    return {
      icon: typeof icon === "string" ? icon : undefined,
      color: colors.includes(color) ? color : undefined,
    };
  } catch {
    return {};
  }
}
type Props = { id: string; name: string; business: boolean };
export function WorkspaceAvatar({
  id,
  name,
  business,
  draft = read(id),
}: Props & { draft?: Appearance }) {
  const fallback = business ? <BriefcaseBusiness /> : <Wallet />;
  return (
    <span
      aria-hidden
      className="ws-avatar"
      data-color={draft.color ?? (business ? "Blue" : "Lavender")}
    >
      {draft.icon === "Initials" ? (
        initials(name)
      ) : draft.icon ? (
        <Suspense fallback={fallback}>
          <IconPicker current={draft.icon} />
        </Suspense>
      ) : (
        fallback
      )}
    </span>
  );
}
export function WorkspaceAppearance({
  close,
  ...props
}: Props & { close(): void }) {
  const [draft, set] = useState(() => read(props.id));
  return (
    <div className="ws-custom">
      <div className="ws-preview">
        <WorkspaceAvatar {...props} draft={draft} />
        <strong>{props.name}</strong>
      </div>
      <div className="ws-colors">
        {colors.map((color) => (
          <button
            type="button"
            key={color}
            aria-label={color}
            aria-pressed={
              (draft.color ?? (props.business ? "Blue" : "Lavender")) === color
            }
            data-color={color}
            onClick={() => set({ ...draft, color })}
          />
        ))}
      </div>
      <div className="ws-buttons">
        <Button variant="secondary" onClick={() => set({})}>
          Reset to default
        </Button>
        <Button
          variant="secondary"
          onClick={() => set({ ...draft, icon: "Initials" })}
        >
          Use initials
        </Button>
      </div>
      <Suspense fallback="Loading icons...">
        <IconPicker
          current={draft.icon}
          choose={(icon) => set({ ...draft, icon })}
        />
      </Suspense>
      <Button
        onClick={() => {
          localStorage.setItem(key(props.id), JSON.stringify(draft));
          close();
        }}
      >
        Save appearance
      </Button>
    </div>
  );
}
