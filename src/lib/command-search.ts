import { GLOBAL_SHORTCUTS, type GlobalShortcutId } from "./keyboard-shortcuts";
import { matchesTitle } from "./playlist-filter";

const SEARCH_COMMANDS = [
  "newPlaylist",
  "toggleSidebar",
  "toggleQueue",
  "openSettings",
] as const satisfies readonly GlobalShortcutId[];

export type SearchCommand = (typeof SEARCH_COMMANDS)[number];

export function searchCommands(query: string): SearchCommand[] {
  return SEARCH_COMMANDS.filter((command) => matchesTitle(GLOBAL_SHORTCUTS[command].label, query));
}
