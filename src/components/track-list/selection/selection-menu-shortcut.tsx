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
  // The ↵ glyph leaves 2.4px empty on its right, so pull it onto the other shortcuts' ink edge.
  const endsInReturnSymbol = window.lume.isMac && resolveChord(chord).key === "Enter";

  return (
    <DropdownMenuShortcut
      className={cn(
        "flex shrink-0 items-center pl-2 font-sans text-body tracking-[0.04em]",
        endsInReturnSymbol && "-mr-[1.5px]",
      )}
    >
      <ShortcutKeys chord={chord} />
    </DropdownMenuShortcut>
  );
}
