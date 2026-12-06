import type { AddTracksToPlaylistInput, AddTracksToPlaylistResult } from "@shared/library";
import { formatTrackCount } from "../../../lib/format-track-count";
import type { ActionTarget } from "../selection/track-selection";

export type Destination = { readonly playlistId: number; readonly title: string };

export type DuplicateChoice = Exclude<AddTracksToPlaylistInput["duplicates"], "reject">;

export type DuplicateCounts = {
  readonly alreadyInPlaylist: number;
  readonly newTrackCount: number;
};

type PlaylistPick = { readonly target: ActionTarget };

export type PickerPhase = PlaylistPick &
  (
    | { readonly phase: "picking"; readonly error: string | null }
    | { readonly phase: "checking"; readonly destination: Destination }
  );

export type ConfirmationPhase = PlaylistPick & {
  readonly destination: Destination;
  readonly duplicates: DuplicateCounts;
} & (
    | { readonly phase: "confirmingDuplicates"; readonly error: string | null }
    | { readonly phase: "adding"; readonly mode: DuplicateChoice }
  );

export type OpenPhase = PickerPhase | ConfirmationPhase;

export type AddToPlaylistFlow =
  | { readonly phase: "idle" }
  | { readonly phase: "closed"; readonly last: OpenPhase }
  | OpenPhase;

export type AddToPlaylistEvent =
  | { type: "open"; target: ActionTarget }
  | { type: "pick"; destination: Destination }
  | { type: "createInstead" }
  | { type: "queue" }
  | { type: "choose"; mode: DuplicateChoice }
  | { type: "settled"; result: AddTracksToPlaylistResult }
  | { type: "failed"; message: string }
  | { type: "dismiss" }
  | { type: "exited" };

export type AddRequest = {
  readonly destination: Destination;
  readonly duplicates: AddTracksToPlaylistInput["duplicates"];
  readonly trackIds: readonly number[];
};

export const IDLE_FLOW: AddToPlaylistFlow = { phase: "idle" };

export function reduceAddToPlaylist(
  state: AddToPlaylistFlow,
  event: AddToPlaylistEvent,
): AddToPlaylistFlow {
  switch (event.type) {
    case "open":
      if (state.phase !== "idle" && state.phase !== "closed") return state;

      return {
        error: null,
        phase: "picking",
        target: event.target,
      };
    case "pick":
      if (state.phase !== "picking") return state;

      return {
        destination: event.destination,
        phase: "checking",
        target: state.target,
      };
    case "createInstead":
      if (state.phase !== "picking") return state;

      return { last: state, phase: "closed" };
    case "queue":
      if (state.phase !== "picking") return state;

      return { last: state, phase: "closed" };
    case "choose":
      if (state.phase !== "confirmingDuplicates") return state;

      if (event.mode === "skip" && state.duplicates.newTrackCount === 0) return state;

      return { ...state, mode: event.mode, phase: "adding" };
    case "settled":
      if (state.phase === "adding") return { last: state, phase: "closed" };

      if (state.phase !== "checking") return state;

      if (event.result.kind === "added") return { last: state, phase: "closed" };

      return {
        destination: state.destination,
        duplicates: {
          alreadyInPlaylist: event.result.alreadyInPlaylist,
          newTrackCount: event.result.newTrackCount,
        },
        error: null,
        phase: "confirmingDuplicates",
        target: state.target,
      };
    case "failed":
      if (state.phase === "checking") {
        return {
          error: event.message,
          phase: "picking",
          target: state.target,
        };
      }

      if (state.phase === "adding") {
        return {
          destination: state.destination,
          duplicates: state.duplicates,
          error: event.message,
          phase: "confirmingDuplicates",
          target: state.target,
        };
      }

      return state;
    case "dismiss":
      if (state.phase !== "picking" && state.phase !== "confirmingDuplicates") return state;

      return { last: state, phase: "closed" };
    case "exited":
      return state.phase === "closed" ? IDLE_FLOW : state;
  }
}

export function requestOf(state: AddToPlaylistFlow): AddRequest | null {
  if (state.phase === "checking") {
    return {
      destination: state.destination,
      duplicates: "reject",
      trackIds: state.target.entries.map((entry) => entry.trackId),
    };
  }

  if (state.phase === "adding") {
    return {
      destination: state.destination,
      duplicates: state.mode,
      trackIds: state.target.entries.map((entry) => entry.trackId),
    };
  }

  return null;
}

export function describeAddition(request: AddRequest, addedCount: number): string {
  const { title } = request.destination;
  const targetCount = request.trackIds.length;

  if (addedCount === 0) {
    return targetCount === 1
      ? `Already in ${title}`
      : `All ${targetCount.toLocaleString()} already in ${title}`;
  }

  if (request.duplicates !== "skip" && targetCount === 1) return `Added to ${title}`;

  return `Added ${formatTrackCount(addedCount)} to ${title}`;
}

export function describeDuplicates(
  { alreadyInPlaylist }: DuplicateCounts,
  target: ActionTarget,
  title: string,
): string {
  const count = target.entries.length;

  if (count === 1) return `${target.entries[0].title} is already in ${title}.`;

  if (alreadyInPlaylist === count) {
    return `All ${count.toLocaleString()} tracks are already in ${title}.`;
  }

  return `${alreadyInPlaylist.toLocaleString()} of ${count.toLocaleString()} tracks ${alreadyInPlaylist === 1 ? "is" : "are"} already in ${title}.`;
}
