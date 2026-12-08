import { MagnifyingGlassIcon } from "@phosphor-icons/react";
import {
  type ComponentProps,
  type KeyboardEvent,
  type Ref,
  useImperativeHandle,
  useRef,
} from "react";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { ShortcutKeys } from "@/components/shortcut-keys";
import { Kbd } from "@/components/ui/kbd";
import { ariaKeyShortcuts, GLOBAL_SHORTCUTS, useGlobalShortcuts } from "@/lib/keyboard-shortcuts";
import { cn } from "@/lib/utils";

export type FilterFieldHandle = { focus: () => void };

type FilterFieldProps = Omit<
  ComponentProps<typeof InputGroupInput>,
  "onChange" | "ref" | "value"
> & {
  onValueChange: (value: string) => void;
  ref?: Ref<FilterFieldHandle>;
  value: string;
};

export function FilterField({
  className,
  onKeyDown,
  onValueChange,
  ref,
  value,
  ...props
}: FilterFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  const focusField = () => {
    inputRef.current?.focus();
    inputRef.current?.select();
  };

  useImperativeHandle(ref, () => ({ focus: () => inputRef.current?.focus() }));

  useGlobalShortcuts({ focusFilter: focusField });

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    onKeyDown?.(event);

    if (event.key !== "Escape" || event.nativeEvent.isComposing || !value) return;

    event.preventDefault();
    event.stopPropagation();
    onValueChange("");
  };

  return (
    <InputGroup
      className={cn(
        "h-7 inset-ring-0 has-[[data-slot=input-group-control]:focus-visible]:bg-raised-selected has-[>[data-align=inline-end]]:[&>input]:pr-1.5 has-[>[data-align=inline-start]]:[&>input]:pl-1.5",
        className,
      )}
    >
      <InputGroupInput
        {...props}
        aria-keyshortcuts={ariaKeyShortcuts(GLOBAL_SHORTCUTS.focusFilter.chord)}
        onChange={(event) => onValueChange(event.target.value)}
        onKeyDown={handleKeyDown}
        ref={inputRef}
        value={value}
      />
      <InputGroupAddon className="pl-2">
        <MagnifyingGlassIcon aria-hidden="true" />
      </InputGroupAddon>
      {value === "" && (
        <InputGroupAddon align="inline-end" className="has-[>kbd]:pr-2">
          <Kbd aria-hidden="true" className="h-auto min-w-0 px-0 tracking-normal inset-ring-0">
            <ShortcutKeys chord={GLOBAL_SHORTCUTS.focusFilter.chord} />
          </Kbd>
        </InputGroupAddon>
      )}
    </InputGroup>
  );
}
