// Adapted from shadcn/ui New York Select (MIT). Use the app's semantic tokens.
import {
  Children,
  isValidElement,
  useState,
  type ReactNode,
  type ComponentProps,
} from "react";
import * as SelectPrimitive from "@radix-ui/react-select";
import { Check, ChevronDown, ChevronUp } from "lucide-react";

type Props = Pick<
  ComponentProps<typeof SelectPrimitive.Root>,
  "name" | "defaultValue" | "value" | "onValueChange" | "required" | "disabled"
> & {
  children: ReactNode;
  "aria-invalid"?: boolean; "aria-label"?:string;
};
const empty = "__optional_none__";

// Keep the option children used by existing forms, including implicit values
// and the first-item default. Only optional choices can clear a selection.
export function Select({
  children,
  value,
  defaultValue,
  onValueChange,
  name,
  required,
  disabled,
  ...attrs
}: Props) {
  const options = Children.toArray(children).flatMap((child) => {
    if (
      !isValidElement<ComponentProps<"option">>(child) ||
      child.type !== "option"
    )
      return [];
    return [
      {
        value: String(child.props.value ?? child.props.children),
        text: child.props.children,
        disabled: child.props.disabled,
      },
    ];
  });
  const [local, setLocal] = useState(
    () => defaultValue ?? options[0]?.value ?? "",
  );
  const selected = value ?? local;
  const placeholder = options.find((item) => item.value === "")?.text;
  const choices = options.filter((o) => o.value || !required);
  const mapped = selected === "" && !required && placeholder ? empty : selected;
  return (
    <SelectPrimitive.Root
      value={mapped}
      disabled={disabled || !choices.length}
      required={required}
      onValueChange={(next) => {
        const actual = next === empty ? "" : next;
        setLocal(actual);
        onValueChange?.(actual);
      }}
    >
      <SelectPrimitive.Trigger
        {...attrs}
        data-slot="select-trigger"
        className="input tg-select"
      >
        <SelectPrimitive.Value
          placeholder={placeholder ?? "Select an option"}
        />
        <SelectPrimitive.Icon asChild>
          <ChevronDown size={16} />
        </SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>
      {name && (
        <input type="hidden" name={name} value={selected} disabled={disabled} />
      )}
      <SelectPrimitive.Portal>
        <SelectPrimitive.Content
          data-slot="select-content"
          className="tg-options"
          position="popper"
          sideOffset={5}
          align="start"
          collisionPadding={10}
        >
          <SelectPrimitive.ScrollUpButton>
            <ChevronUp size={15} />
          </SelectPrimitive.ScrollUpButton>
          <SelectPrimitive.Viewport>
            {choices.map((o) => (
              <SelectPrimitive.Item
                data-slot="select-item"
                key={o.value}
                value={o.value || empty}
                disabled={o.disabled}
              >
                <SelectPrimitive.ItemText>{o.text}</SelectPrimitive.ItemText>
                <SelectPrimitive.ItemIndicator>
                  <Check size={16} />
                </SelectPrimitive.ItemIndicator>
              </SelectPrimitive.Item>
            ))}
          </SelectPrimitive.Viewport>
          <SelectPrimitive.ScrollDownButton>
            <ChevronDown size={15} />
          </SelectPrimitive.ScrollDownButton>
        </SelectPrimitive.Content>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  );
}
