import { Fragment } from "react";
import { ShortcutKeys } from "@/components/shortcut-keys";
import { listSelectionShortcuts } from "@/components/track-list/selection/selection-shortcuts";
import {
  ariaKeyShortcuts,
  type ListedShortcut,
  listShortcuts,
  resolveChord,
} from "@/lib/keyboard-shortcuts";
import { cn } from "@/lib/utils";

const SHORTCUT_GROUPS: readonly { title: string; shortcuts: readonly ListedShortcut[] }[] = [
  { shortcuts: listShortcuts("Playback"), title: "Playback" },
  { shortcuts: listShortcuts("Library and window"), title: "Library and window" },
  { shortcuts: listSelectionShortcuts(), title: "Selected tracks" },
];

export function ShortcutSettings() {
  return (
    <div className="flex flex-col gap-5">
      {SHORTCUT_GROUPS.map(({ shortcuts, title }) => (
        <section aria-labelledby={`shortcuts-${title}`} className="flex flex-col gap-2" key={title}>
          <h4 className="pl-0.5 text-meta font-semibold text-secondary" id={`shortcuts-${title}`}>
            {title}
          </h4>
          <dl className="flex flex-col rounded-lg bg-[light-dark(#0000000a,#ffffff0a)] inset-ring-[0.5px] inset-ring-separator">
            {shortcuts.map(({ chord, label }, index) => (
              <Fragment key={label}>
                {index > 0 && <div aria-hidden="true" className="ml-3.5 h-[0.5px] bg-separator" />}
                <div className="flex h-9 items-center pr-2.5 pl-3.5">
                  <dt className="flex-1 text-body text-primary">{label}</dt>
                  <dd
                    className={cn(
                      "flex h-5 items-center rounded-sm bg-control px-1.5 text-meta text-(--color-bg-inverse-pressed)",
                      hasModifier(chord) && "tracking-[0.08em]",
                    )}
                  >
                    <span className="sr-only">{ariaKeyShortcuts(chord)}</span>
                    <ShortcutKeys chord={chord} />
                  </dd>
                </div>
              </Fragment>
            ))}
          </dl>
        </section>
      ))}
    </div>
  );
}

function hasModifier(chord: ListedShortcut["chord"]) {
  const { alt, mod, shift } = resolveChord(chord);

  return Boolean(alt || mod || shift);
}
