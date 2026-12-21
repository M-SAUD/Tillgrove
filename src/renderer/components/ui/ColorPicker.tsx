// shadcn/ui Popover (New York, MIT) with a local palette and custom hex field.
import { useState } from "react";
import * as PopoverPrimitive from "@radix-ui/react-popover";
import { Check, ChevronDown, Pipette } from "lucide-react";
const palette = [
  ["Blue", "#0c66e4"],
  ["Sky", "#0284c7"],
  ["Teal", "#0d9488"],
  ["Green", "#15803d"],
  ["Lime", "#65a30d"],
  ["Gold", "#ca8a04"],
  ["Orange", "#ea580c"],
  ["Red", "#dc2626"],
  ["Rose", "#e11d48"],
  ["Pink", "#db2777"],
  ["Purple", "#9333ea"],
  ["Indigo", "#4f46e5"],
  ["Lavender", "#a78bfa"],
  ["Mint", "#34d399"],
  ["Peach", "#fb923c"],
  ["Slate", "#64748b"],
  ["Charcoal", "#334155"],
  ["Silver", "#a1a1aa"],
] as const;
export function ColorPicker({ initial }: { initial?: string | null }) {
  const [color, setColor] = useState(initial || "#0c66e4"),
    [draft, setDraft] = useState(color),
    [open, setOpen] = useState(false);
  const choice = palette.find(([, hex]) => hex === color.toLowerCase());
  const valid = /^#[0-9a-f]{6}$/i.test(draft);
  const commit = (hex: string) => {
    setColor(hex);
    setOpen(false);
  };
  return (
    <div className="field">
      <span>Color</span>
      <input type="hidden" name="color" value={color} />
      <PopoverPrimitive.Root
        open={open}
        onOpenChange={(next) => {
          setDraft(color);
          setOpen(next);
        }}
      >
        <PopoverPrimitive.Trigger
          type="button"
          aria-label={"Color, " + (choice?.[0] ?? color)}
          data-slot="popover-trigger"
          className="input color-trigger"
        >
          <i style={{ background: color }} />
          {choice?.[0] ?? "Custom"}
          <small>{color.toUpperCase()}</small>
          <ChevronDown size={16} />
        </PopoverPrimitive.Trigger>
        <PopoverPrimitive.Portal>
          <PopoverPrimitive.Content
            aria-label="Choose color"
            data-slot="popover-content"
            className="tg-palette"
            align="start"
            sideOffset={5}
            collisionPadding={10}
          >
            <strong>Choose color</strong>
            <div className="swatches">
              {palette.map(([label, hex]) => (
                <button
                  type="button"
                  key={hex}
                  title={label}
                  aria-label={label}
                  aria-pressed={hex === color.toLowerCase()}
                  onClick={() => commit(hex)}
                  style={{ background: hex }}
                >
                  {hex === color.toLowerCase() && <Check size={16} />}
                </button>
              ))}
            </div>
            <div className="custom-color">
              <label title="Pick a custom color">
                <Pipette size={16} />
                <input
                  type="color"
                  aria-label="Custom color"
                  value={valid ? draft : color}
                  onChange={(e) => setDraft(e.target.value)}
                />
              </label>
              <input
                className="input"
                aria-label="Hex color"
                value={draft}
                maxLength={7}
                aria-invalid={!valid}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    if (valid) commit(draft);
                  }
                }}
              />
              <button
                type="button"
                className="button secondary"
                disabled={!valid}
                onClick={() => commit(draft)}
              >
                Apply
              </button>
            </div>
            {!valid && (
              <small role="alert">
                Enter a six-digit color such as #0C66E4.
              </small>
            )}
          </PopoverPrimitive.Content>
        </PopoverPrimitive.Portal>
      </PopoverPrimitive.Root>
    </div>
  );
}
