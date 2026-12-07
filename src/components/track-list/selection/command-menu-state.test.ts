import { describe, expect, it } from "vite-plus/test";
import {
  CLOSED_COMMAND_MENU,
  type CommandMenuEvent,
  type CommandMenuState,
  reduceCommandMenu,
} from "@/components/track-list/selection/command-menu-state";
import type { ActionTarget } from "@/components/track-list/selection/track-selection";

const target: ActionTarget = {
  context: { kind: "all-tracks" },
  entries: [
    { artworkUrl: null, liked: false, sourceEntryId: 1, title: "alpha", trackId: 1 },
    { artworkUrl: null, liked: true, sourceEntryId: 2, title: "bravo", trackId: 2 },
  ],
};

function run(...events: CommandMenuEvent[]) {
  return events.reduce<CommandMenuState>(reduceCommandMenu, CLOSED_COMMAND_MENU);
}

describe("the command menu", () => {
  it.each(["actions", "playlists"] as const)("opens on the %s step with no query", (step) => {
    expect(run({ step, target, type: "open" })).toEqual({
      kind: "open",
      openedOn: step,
      query: "",
      step,
      target,
    });
  });

  it("keeps what was typed", () => {
    expect(
      run({ step: "actions", target, type: "open" }, { query: "queue", type: "type" }),
    ).toMatchObject({
      query: "queue",
      step: "actions",
    });
  });

  it("moves to the playlists step with a fresh query", () => {
    expect(
      run(
        { step: "actions", target, type: "open" },
        { query: "add", type: "type" },
        { type: "showPlaylists" },
      ),
    ).toMatchObject({ openedOn: "actions", query: "", step: "playlists" });
  });

  it("goes back to the actions step when it was opened there", () => {
    expect(
      run(
        { step: "actions", target, type: "open" },
        { type: "showPlaylists" },
        { query: "mix", type: "type" },
        { type: "back" },
      ),
    ).toMatchObject({ query: "", step: "actions" });
  });

  it("stays on the playlists step when it was opened there", () => {
    const opened = run({ step: "playlists", target, type: "open" });

    expect(reduceCommandMenu(opened, { type: "back" })).toBe(opened);
  });

  it("closes from any step", () => {
    expect(run({ step: "playlists", target, type: "open" }, { type: "close" })).toEqual(
      CLOSED_COMMAND_MENU,
    );
  });

  it("ignores typing and steps while closed", () => {
    expect(run({ query: "x", type: "type" }, { type: "showPlaylists" }, { type: "back" })).toBe(
      CLOSED_COMMAND_MENU,
    );
  });

  it("acts on the tracks captured when it opened", () => {
    const state = run(
      { step: "actions", target, type: "open" },
      { query: "q", type: "type" },
      { type: "showPlaylists" },
      { type: "back" },
    );

    expect(state.kind === "open" && state.target).toBe(target);
  });
});
