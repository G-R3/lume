import type { ActionTarget } from "./track-selection";

export type CommandMenuStep = "actions" | "playlists";

export type CommandMenuState =
  | { readonly kind: "closed" }
  | {
      readonly kind: "open";
      readonly step: CommandMenuStep;
      readonly query: string;
      readonly target: ActionTarget;
      readonly openedOn: CommandMenuStep;
    };

export type CommandMenuEvent =
  | { type: "open"; step: CommandMenuStep; target: ActionTarget }
  | { type: "type"; query: string }
  | { type: "showPlaylists" }
  | { type: "back" }
  | { type: "close" };

export const CLOSED_COMMAND_MENU: CommandMenuState = { kind: "closed" };

export function reduceCommandMenu(
  state: CommandMenuState,
  event: CommandMenuEvent,
): CommandMenuState {
  if (event.type === "open") {
    return {
      kind: "open",
      openedOn: event.step,
      query: "",
      step: event.step,
      target: event.target,
    };
  }

  if (state.kind === "closed") return state;

  switch (event.type) {
    case "type":
      return { ...state, query: event.query };
    case "showPlaylists":
      return state.step === "playlists" ? state : { ...state, query: "", step: "playlists" };
    case "back":
      return state.step === "playlists" && state.openedOn === "actions"
        ? { ...state, query: "", step: "actions" }
        : state;
    case "close":
      return CLOSED_COMMAND_MENU;
  }
}
