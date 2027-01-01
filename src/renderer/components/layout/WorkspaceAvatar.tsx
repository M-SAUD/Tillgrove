import {workspaceImage} from "./workspace-image";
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
export type Appearance = { icon?: string; image?: string; color?: string };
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
export function saveAppearance(id: string, appearance: Appearance) {
  localStorage.setItem(key(id),JSON.stringify(appearance));
}
function read(id: string): Appearance {
  try {
    const { icon, color, image } = JSON.parse(preference(key(id)));
    return {
      image: typeof image === "string" && image.startsWith("data:image/png;base64,") ? image : undefined,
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
      {draft.image ? <img src={draft.image} alt="" width="28" height="28"/> : draft.icon === "Initials" ? (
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
  close, onDraft, onBusy,
  ...props
}: Props & { close?(): void; onDraft?(draft: Appearance):void; onBusy?(busy:boolean):void }) {
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const [draft, setDraft] = useState(() => read(props.id));
  const set = (next: Appearance) => {setDraft(next);onDraft?.(next);};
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
      <label>Custom workspace image <input type="file" accept="image/png" disabled={busy} onChange={async event=>{
        const file=event.currentTarget.files?.[0];
        event.currentTarget.value="";
        if(!file)return;
        setBusy(true);onBusy?.(true);setError("");
        try {const image=await workspaceImage(file);set({...draft,image});}
        catch(problem){setError(problem instanceof Error ? problem.message : "Could not open this image.");}
        finally {setBusy(false);onBusy?.(false);}
      }}/></label>
      <small>PNG, up to 1 MB and 2048 x 2048 pixels.</small>
      {error && <p role="alert">{error}</p>}
      <div className="ws-buttons">
        <Button type="button" variant="secondary" onClick={() => set({})}>
          Reset to default
        </Button>
        <Button type="button"
          variant="secondary"
          onClick={() => set({ ...draft, image:undefined, icon: "Initials" })}
        >
          Use initials
        </Button>
      </div>
      <Suspense fallback="Loading icons...">
        <IconPicker
          current={draft.icon}
          choose={(icon) => set({ ...draft, image:undefined, icon })}
        />
      </Suspense>
      {close && <Button type="button" disabled={busy}
        onClick={() => {
          try {saveAppearance(props.id,draft);} catch {setError("Could not save this image. Device storage may be full.");return;}
          close();
        }}
      >
        Save appearance
      </Button>}
    </div>
  );
}
