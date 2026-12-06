import { ShortcutKeys } from "@/components/shortcut-keys";
import { DropdownMenuShortcut } from "@/components/ui/dropdown-menu";
import {
  type SelectionAction,
  SELECTION_CHORDS,
} from "@/components/track-list/selection/selection-shortcuts";
import { resolveChord } from "@/lib/keyboard-shortcuts";
import { cn } from "@/lib/utils";

export function SelectionMenuShortcut({ action }: { action: SelectionAction }) {
  const chord = SELECTION_CHORDS[action];
  const endsWithReturnSymbol = window.lume.isMac && resolveChord(chord).key === "Enter";

  return (
    <DropdownMenuShortcut
      className={cn(
        "flex shrink-0 items-center pl-2 font-sans text-body tracking-[0.04em]",
        endsWithReturnSymbol && "-mr-[1.5px]",
      )}
    >
      <ShortcutKeys chord={chord} />
    </DropdownMenuShortcut>
  );
}
