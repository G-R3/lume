import { describe, expect, it, vi } from "vite-plus/test";
import type { Destination } from "@/components/track-list/actions/add-to-playlist-flow";
import { createTrackDragStore } from "@/components/track-list/actions/track-drag";
import type { ActionTarget } from "@/components/track-list/selection/track-selection";

const target: ActionTarget = {
  context: { kind: "all-tracks" },
  entries: [{ artworkUrl: null, liked: false, sourceEntryId: 1, title: "alpha", trackId: 1 }],
};

const nightDrive: Destination = { playlistId: 1, title: "Night Drive" };

const roadTrip: Destination = { playlistId: 2, title: "Road Trip" };

function startDrag() {
  const store = createTrackDragStore();
  const addToPlaylist = vi.fn<(destination: Destination) => void>();

  store.dispatch({ addToPlaylist, target, type: "start" });

  return { addToPlaylist, store };
}

function overPlaylistId(store: ReturnType<typeof createTrackDragStore>) {
  const state = store.getState();

  return state.phase === "dragging" ? state.overPlaylistId : null;
}

describe("dragging tracks onto a playlist", () => {
  it("highlights only the playlist under the pointer", () => {
    const { store } = startDrag();

    expect(store.getState()).toMatchObject({ overPlaylistId: null, phase: "dragging", target });

    store.dispatch({ playlistId: nightDrive.playlistId, type: "over" });
    expect(overPlaylistId(store)).toBe(nightDrive.playlistId);

    store.dispatch({ playlistId: roadTrip.playlistId, type: "over" });
    store.dispatch({ playlistId: nightDrive.playlistId, type: "leave" });
    expect(overPlaylistId(store)).toBe(roadTrip.playlistId);

    store.dispatch({ playlistId: roadTrip.playlistId, type: "leave" });
    expect(overPlaylistId(store)).toBeNull();
  });

  it("adds the dragged tracks once to the playlist they are dropped on", () => {
    const { addToPlaylist, store } = startDrag();

    store.dispatch({ playlistId: roadTrip.playlistId, type: "over" });
    store.dispatch({ destination: roadTrip, type: "drop" });
    store.dispatch({ destination: roadTrip, type: "drop" });
    store.dispatch({ type: "end" });

    expect(addToPlaylist.mock.calls).toEqual([[roadTrip]]);
    expect(store.getState()).toEqual({ phase: "idle" });
  });

  it("returns to idle without adding when the drag ends elsewhere", () => {
    const { addToPlaylist, store } = startDrag();

    store.dispatch({ playlistId: nightDrive.playlistId, type: "over" });
    store.dispatch({ type: "end" });

    expect(store.getState()).toEqual({ phase: "idle" });
    expect(addToPlaylist).not.toHaveBeenCalled();
  });

  it("ignores drags that did not start from a track list", () => {
    const store = createTrackDragStore();
    const listener = vi.fn();

    store.subscribe(listener);
    store.dispatch({ playlistId: nightDrive.playlistId, type: "over" });
    store.dispatch({ destination: nightDrive, type: "drop" });

    expect(store.getState()).toEqual({ phase: "idle" });
    expect(listener).not.toHaveBeenCalled();
  });
});
