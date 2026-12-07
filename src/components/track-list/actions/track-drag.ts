import type { Destination } from "./add-to-playlist-flow";
import type { ActionTarget } from "../selection/track-selection";

export type TrackDrag =
  | { readonly phase: "idle" }
  | {
      readonly phase: "dragging";
      readonly target: ActionTarget;
      readonly addToPlaylist: (destination: Destination) => void;
      readonly overPlaylistId: number | null;
    };

export type TrackDragEvent =
  | {
      type: "start";
      target: ActionTarget;
      addToPlaylist: (destination: Destination) => void;
    }
  | { type: "over"; playlistId: number }
  | { type: "leave"; playlistId: number }
  | { type: "drop"; destination: Destination }
  | { type: "end" };

export type TrackDragStore = ReturnType<typeof createTrackDragStore>;

const IDLE_DRAG: TrackDrag = { phase: "idle" };

export function reduceTrackDrag(state: TrackDrag, event: TrackDragEvent): TrackDrag {
  switch (event.type) {
    case "start":
      return {
        addToPlaylist: event.addToPlaylist,
        overPlaylistId: null,
        phase: "dragging",
        target: event.target,
      };
    case "over":
      if (state.phase !== "dragging" || state.overPlaylistId === event.playlistId) return state;

      return { ...state, overPlaylistId: event.playlistId };
    case "leave":
      if (state.phase !== "dragging" || state.overPlaylistId !== event.playlistId) return state;

      return { ...state, overPlaylistId: null };
    case "drop":
    case "end":
      return IDLE_DRAG;
  }
}

export function createTrackDragStore() {
  let state = IDLE_DRAG;
  const listeners = new Set<() => void>();

  return {
    dispatch: (event: TrackDragEvent) => {
      const previous = state;

      state = reduceTrackDrag(previous, event);

      if (event.type === "drop" && previous.phase === "dragging") {
        previous.addToPlaylist(event.destination);
      }

      if (state !== previous) for (const listener of listeners) listener();
    },
    getState: () => state,
    subscribe: (listener: () => void) => {
      listeners.add(listener);

      return () => {
        listeners.delete(listener);
      };
    },
  };
}
