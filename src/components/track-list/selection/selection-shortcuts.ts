import {
  type Chord,
  type KeyPress,
  type ListedShortcut,
  matchesChord,
  type PlatformChord,
} from "@/lib/keyboard-shortcuts";
import { showInFolderLabel } from "@/lib/show-track-in-folder";

export type SelectionCapabilities = { readonly queue: boolean; readonly playlist: boolean };

export const SELECTION_CHORDS = {
  commandMenu: { key: "k", mod: true },
  playNext: { key: "Enter", alt: true, shift: true },
  addToQueue: { key: "Enter", alt: true },
  addToPlaylist: { key: "p", mod: true, shift: true },
  createPlaylist: { key: "n", mod: true, shift: true },
  like: { key: "l", mod: true },
  removeFromPlaylist: { mac: { key: "Backspace", mod: true }, other: { key: "Delete" } },
  showDetails: { key: "i", mod: true },
  showInFolder: { key: "r", mod: true, shift: true },
} satisfies Record<string, PlatformChord>;

export type SelectionAction = keyof typeof SELECTION_CHORDS;

export function listSelectionShortcuts(isMac = window.lume.isMac): ListedShortcut[] {
  const labels: Record<Exclude<SelectionAction, "commandMenu">, string> = {
    playNext: "Play next",
    addToQueue: "Add to queue",
    addToPlaylist: "Add to playlist",
    createPlaylist: "New playlist from selection",
    like: "Like or unlike",
    removeFromPlaylist: "Remove from playlist",
    showDetails: "Show details",
    showInFolder: showInFolderLabel(isMac),
  };

  return Object.keys(SELECTION_CHORDS)
    .filter(isSelectionAction)
    .filter((action) => action !== "commandMenu")
    .map((action) => ({ chord: SELECTION_CHORDS[action], label: labels[action] }));
}

function isSelectionAction(action: string): action is SelectionAction {
  return Object.hasOwn(SELECTION_CHORDS, action);
}

const REQUIRED_CAPABILITY: Partial<Record<SelectionAction, keyof SelectionCapabilities>> = {
  addToQueue: "queue",
  playNext: "queue",
  removeFromPlaylist: "playlist",
};

export const SELECT_ALL_CHORD: Chord = { key: "a", mod: true };

export function matchSelectionShortcut(
  event: KeyPress,
  capabilities: SelectionCapabilities,
  isMac = window.lume.isMac,
) {
  const action = Object.keys(SELECTION_CHORDS)
    .filter(isSelectionAction)
    .find((candidate) => matchesChord(SELECTION_CHORDS[candidate], event, isMac));

  if (!action) return null;

  const requirement = REQUIRED_CAPABILITY[action];

  return requirement && !capabilities[requirement] ? null : action;
}
