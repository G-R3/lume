import { expect, it } from "vite-plus/test";
import { searchCommands } from "./command-search";
import { GLOBAL_SHORTCUTS } from "./keyboard-shortcuts";

function labelsOf(query: string) {
  return searchCommands(query).map((command) => GLOBAL_SHORTCUTS[command].label);
}

it("offers every command for a blank query", () => {
  expect(labelsOf(" ")).toEqual([
    "New playlist",
    "Show or hide library",
    "Show or hide queue",
    "Settings",
  ]);
});

it("keeps commands whose labels contain the query, regardless of case", () => {
  expect(labelsOf("QUEUE")).toEqual(["Show or hide queue"]);
  expect(labelsOf(" show or ")).toEqual(["Show or hide library", "Show or hide queue"]);
  expect(labelsOf("play")).toEqual(["New playlist"]);
  expect(labelsOf("volume")).toEqual([]);
});
