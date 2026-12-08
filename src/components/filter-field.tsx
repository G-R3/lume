import { MagnifyingGlassIcon } from "@phosphor-icons/react";
import {
  type ComponentProps,
  type KeyboardEvent,
  type Ref,
  useImperativeHandle,
  useRef,
  useState,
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
  onBlur,
  onFocus,
  onKeyDown,
  onValueChange,
  ref,
  value,
  ...props
}: FilterFieldProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isFocused, setIsFocused] = useState(false);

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
        "h-7 inset-ring-0 has-[>[data-align=inline-end]]:[&>input]:pr-1.5 has-[>[data-align=inline-start]]:[&>input]:pl-1.5",
        className,
      )}
    >
      <InputGroupInput
        {...props}
        aria-keyshortcuts={ariaKeyShortcuts(GLOBAL_SHORTCUTS.focusFilter.chord)}
        onBlur={(event) => {
          setIsFocused(false);
          onBlur?.(event);
        }}
        onChange={(event) => onValueChange(event.target.value)}
        onFocus={(event) => {
          setIsFocused(true);
          onFocus?.(event);
        }}
        onKeyDown={handleKeyDown}
        ref={inputRef}
        value={value}
      />
      <InputGroupAddon className="pl-2">
        <MagnifyingGlassIcon aria-hidden="true" />
      </InputGroupAddon>
      <InputGroupAddon align="inline-end" className="has-[>kbd]:pr-2">
        <FilterFieldHint clearsOnEscape={isFocused && value !== ""} />
      </InputGroupAddon>
    </InputGroup>
  );
}

function FilterFieldHint({ clearsOnEscape }: { clearsOnEscape: boolean }) {
  return (
    <Kbd aria-hidden="true" className="h-auto min-w-0 px-0 tracking-normal inset-ring-0">
      {clearsOnEscape ? "esc" : <ShortcutKeys chord={GLOBAL_SHORTCUTS.focusFilter.chord} />}
    </Kbd>
  );
}
