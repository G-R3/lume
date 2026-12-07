import { useEffect, useRef } from "react";

export type Chord = {
  readonly key: string;
  readonly mod?: true;
  readonly shift?: true;
  readonly alt?: true;
};

export type PlatformChord = Chord | { readonly mac: Chord; readonly other: Chord };

export type KeyPress = Pick<KeyboardEvent, "key" | "altKey" | "ctrlKey" | "metaKey" | "shiftKey">;

export type ShortcutSection = "Playback" | "Library and window";

type GlobalShortcut = {
  readonly chord: PlatformChord;
  readonly label: string;
  readonly section: ShortcutSection;
  readonly allowInEditable?: true;
  readonly yieldToControls?: true;
  readonly yieldToHandled?: true;
  readonly yieldToOverlays?: true;
};

export const GLOBAL_SHORTCUTS = {
  togglePlayback: {
    chord: { key: " " },
    label: "Play or pause",
    section: "Playback",
    yieldToControls: true,
  },
  nextTrack: { chord: { key: "ArrowRight", mod: true }, label: "Next track", section: "Playback" },
  previousTrack: {
    chord: { key: "ArrowLeft", mod: true },
    label: "Previous track",
    section: "Playback",
  },
  toggleMute: { chord: { key: "m" }, label: "Mute", section: "Playback" },
  focusFilter: {
    chord: { key: "f", mod: true },
    label: "Filter tracks",
    section: "Library and window",
    allowInEditable: true,
    yieldToOverlays: true,
  },
  search: {
    chord: { key: "k", mod: true },
    label: "Search",
    section: "Library and window",
    allowInEditable: true,
    yieldToHandled: true,
    yieldToOverlays: true,
  },
  newPlaylist: {
    chord: { key: "n", mod: true },
    label: "New playlist",
    section: "Library and window",
    yieldToOverlays: true,
  },
  toggleSidebar: {
    chord: { key: "b", mod: true },
    label: "Show or hide library",
    section: "Library and window",
  },
  toggleQueue: { chord: { key: "q" }, label: "Show or hide queue", section: "Library and window" },
  goBack: {
    chord: { key: "[", mod: true },
    label: "Back",
    section: "Library and window",
    allowInEditable: true,
    yieldToOverlays: true,
  },
  goForward: {
    chord: { key: "]", mod: true },
    label: "Forward",
    section: "Library and window",
    allowInEditable: true,
    yieldToOverlays: true,
  },
  openSettings: {
    chord: { key: ",", mod: true },
    label: "Settings",
    section: "Library and window",
  },
} satisfies Record<string, GlobalShortcut>;

export type ListedShortcut = { readonly label: string; readonly chord: PlatformChord };

export function listShortcuts(section: ShortcutSection): ListedShortcut[] {
  return Object.values<GlobalShortcut>(GLOBAL_SHORTCUTS)
    .filter((shortcut) => shortcut.section === section)
    .map(({ chord, label }) => ({ chord, label }));
}

export type GlobalShortcutId = keyof typeof GLOBAL_SHORTCUTS;

function isGlobalShortcutId(id: string): id is GlobalShortcutId {
  return Object.hasOwn(GLOBAL_SHORTCUTS, id);
}

export const DIALOG_CHORDS = {
  confirmDelete: { key: "Backspace", mod: true },
  submitDescription: { key: "Enter", mod: true },
} satisfies Record<string, Chord>;

export function resolveChord(chord: PlatformChord, isMac = window.lume.isMac): Chord {
  if (!("mac" in chord)) return chord;

  return isMac ? chord.mac : chord.other;
}

export function matchesChord(chord: PlatformChord, event: KeyPress, isMac = window.lume.isMac) {
  const { key, mod, shift, alt } = resolveChord(chord, isMac);

  return (
    key.toLowerCase() === event.key.toLowerCase() &&
    Boolean(mod) === (isMac ? event.metaKey : event.ctrlKey) &&
    !(isMac ? event.ctrlKey : event.metaKey) &&
    Boolean(shift) === event.shiftKey &&
    Boolean(alt) === event.altKey
  );
}

export function keyName(key: string) {
  if (key === " ") return "Space";

  return key.length === 1 ? key.toUpperCase() : key;
}

export function ariaKeyShortcuts(chord: PlatformChord, isMac = window.lume.isMac) {
  const { key, mod, shift, alt } = resolveChord(chord, isMac);

  return [mod && (isMac ? "Meta" : "Control"), shift && "Shift", alt && "Alt", keyName(key)]
    .filter(Boolean)
    .join("+");
}

const EDITABLE_SELECTOR =
  "input:not([type='range']), textarea, select, [contenteditable]:not([contenteditable='false'])";

const CONTROL_SELECTOR =
  "button, [role='button'], [role='checkbox'], [role='menuitemcheckbox'], [role='menuitemradio'], [role='option'], [role='radio'], [role='switch'], [role='tab']";

const OVERLAY_SELECTOR = "[role='dialog'], [role='alertdialog'], [role='menu'], [role='listbox']";

export function isEditableElement(element: Element) {
  return element.closest(EDITABLE_SELECTOR) !== null;
}

export function isInOverlay(element: Element) {
  return element.closest(OVERLAY_SELECTOR) !== null;
}

function isEligible(shortcut: GlobalShortcut, event: KeyboardEvent) {
  const target = event.target;

  if (shortcut.yieldToHandled && event.defaultPrevented) return false;

  if (!(target instanceof Element)) return true;

  return !(
    (!shortcut.allowInEditable && isEditableElement(target)) ||
    (shortcut.yieldToControls && target.closest(CONTROL_SELECTOR)) ||
    (shortcut.yieldToOverlays && isInOverlay(target))
  );
}

export function useGlobalShortcuts(actions: Partial<Record<GlobalShortcutId, () => void>>) {
  const actionsRef = useRef(actions);
  actionsRef.current = actions;

  useEffect(() => {
    const keyDownHandler = (runsAfterFocusedHandlers: boolean) => (event: KeyboardEvent) => {
      if (event.repeat || event.isComposing) return;

      for (const id of Object.keys(actionsRef.current).filter(isGlobalShortcutId)) {
        const shortcut: GlobalShortcut = GLOBAL_SHORTCUTS[id];
        const action = actionsRef.current[id];

        if (
          !action ||
          Boolean(shortcut.yieldToHandled) !== runsAfterFocusedHandlers ||
          !matchesChord(shortcut.chord, event) ||
          !isEligible(shortcut, event)
        ) {
          continue;
        }

        event.preventDefault();
        action();

        return;
      }
    };

    const handleBeforeFocusedHandlers = keyDownHandler(false);
    const handleAfterFocusedHandlers = keyDownHandler(true);

    window.addEventListener("keydown", handleBeforeFocusedHandlers, { capture: true });
    window.addEventListener("keydown", handleAfterFocusedHandlers);

    return () => {
      window.removeEventListener("keydown", handleBeforeFocusedHandlers, { capture: true });
      window.removeEventListener("keydown", handleAfterFocusedHandlers);
    };
  }, []);
}
