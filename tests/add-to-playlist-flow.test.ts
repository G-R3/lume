import { expect, it } from "vite-plus/test";
import {
  type AddToPlaylistEvent,
  type AddToPlaylistFlow,
  describeAddition,
  describeDuplicates,
  IDLE_FLOW,
  reduceAddToPlaylist,
  requestOf,
} from "../src/components/track-list/actions/add-to-playlist-flow";
import type {
  ActionTarget,
  TargetEntry,
} from "../src/components/track-list/selection/track-selection";

function entry(sourceEntryId: number, trackId = sourceEntryId): TargetEntry {
  return { artworkUrl: null, liked: false, sourceEntryId, title: `Track ${trackId}`, trackId };
}

const target: ActionTarget = {
  context: { kind: "all-tracks" },
  entries: [entry(1, 10), entry(2, 20), entry(3, 10), entry(4, 30)],
};

const mix = { playlistId: 7, title: "Mix" };

const road = { playlistId: 8, title: "Road" };

const pick = (destination = mix) => ({ destination, target, type: "pick" }) as const;

const duplicate = (alreadyInPlaylist: number, newTrackCount: number) =>
  ({
    result: { alreadyInPlaylist, kind: "duplicate", newTrackCount },
    type: "settled",
  }) as const;

const added: AddToPlaylistEvent = { result: { kind: "added", tracks: [] }, type: "settled" };

function run(...events: AddToPlaylistEvent[]) {
  return events.reduce(reduceAddToPlaylist, IDLE_FLOW);
}

function send(state: AddToPlaylistFlow, ...events: AddToPlaylistEvent[]) {
  return events.reduce(reduceAddToPlaylist, state);
}

it("checks the picked playlist with the whole ordered target, repeats included", () => {
  const checking = run(pick());

  expect(checking.phase).toBe("checking");
  expect(requestOf(checking)).toEqual({
    destination: mix,
    duplicates: "reject",
    trackIds: [10, 20, 10, 30],
  });
});

it("finishes without a dialog when the reject add finds no duplicates", () => {
  expect(run(pick(), added)).toEqual(IDLE_FLOW);
});

it("asks about duplicates, then adds only the new tracks", () => {
  const confirming = run(pick(), duplicate(2, 2));

  expect(confirming).toMatchObject({
    destination: mix,
    duplicates: { alreadyInPlaylist: 2, newTrackCount: 2 },
    phase: "confirmingDuplicates",
  });
  expect(requestOf(confirming)).toBeNull();

  const adding = send(confirming, { mode: "skip", type: "choose" });

  expect(requestOf(adding)).toEqual({
    destination: mix,
    duplicates: "skip",
    trackIds: [10, 20, 10, 30],
  });
  expect(send(adding, added)).toMatchObject({ phase: "closed" });
});

it("adds the whole target anyway when chosen", () => {
  const adding = run(pick(), duplicate(2, 2), { mode: "allow", type: "choose" });

  expect(requestOf(adding)).toMatchObject({ duplicates: "allow", trackIds: [10, 20, 10, 30] });
});

it("offers no add-only-new when every target is already there", () => {
  const confirming = run(pick(), duplicate(4, 0));

  expect(send(confirming, { mode: "skip", type: "choose" })).toBe(confirming);
  expect(requestOf(send(confirming, { mode: "allow", type: "choose" }))).toMatchObject({
    duplicates: "allow",
  });
});

it("submits each step at most once", () => {
  const checking = run(pick());

  expect(send(checking, pick(road))).toBe(checking);

  const adding = send(checking, duplicate(2, 2), { mode: "skip", type: "choose" });

  expect(send(adding, { mode: "allow", type: "choose" })).toBe(adding);
  expect(send(adding, { mode: "skip", type: "choose" })).toBe(adding);
});

it("cannot be dismissed while a request is in flight", () => {
  const checking = run(pick());
  const adding = send(checking, duplicate(2, 2), { mode: "allow", type: "choose" });

  expect(send(checking, { type: "dismiss" })).toBe(checking);
  expect(send(adding, { type: "dismiss" })).toBe(adding);
});

it("cancels the duplicate question without writing", () => {
  const state = run(pick(), duplicate(2, 2), { type: "dismiss" });

  expect(state).toMatchObject({ phase: "closed" });
  expect(requestOf(state)).toBeNull();
});

it("finishes without a dialog when the check fails, ready for the next pick", () => {
  const failed = run(pick(), { message: "Playlist does not exist", type: "failed" });

  expect(failed).toEqual(IDLE_FLOW);
  expect(send(failed, pick(road), duplicate(1, 3))).toMatchObject({
    destination: road,
    duplicates: { alreadyInPlaylist: 1, newTrackCount: 3 },
    error: null,
    phase: "confirmingDuplicates",
  });
});

it("keeps the duplicate question open after a failed add so it can be retried", () => {
  const failed = run(
    pick(),
    duplicate(2, 2),
    { mode: "skip", type: "choose" },
    {
      message: "Track does not exist",
      type: "failed",
    },
  );

  expect(failed).toMatchObject({ error: "Track does not exist", phase: "confirmingDuplicates" });
  expect(requestOf(send(failed, { mode: "allow", type: "choose" }))).toMatchObject({
    duplicates: "allow",
  });
});

it("forgets the closed flow once its exit finishes and accepts a pick while it exits", () => {
  const closed = run(pick(), duplicate(2, 2), { type: "dismiss" });

  expect(send(closed, { type: "exited" })).toEqual(IDLE_FLOW);
  expect(send(closed, pick(road))).toMatchObject({ destination: road, phase: "checking" });
});

it("describes what the add did", () => {
  const request = (duplicates: "reject" | "allow" | "skip", trackIds: number[]) => ({
    destination: mix,
    duplicates,
    trackIds,
  });

  expect(describeAddition(request("reject", [10]), 1)).toBe("Added to Mix");
  expect(describeAddition(request("reject", [10, 20, 10, 30]), 4)).toBe("Added 4 tracks to Mix");
  expect(describeAddition(request("allow", [10, 20, 10, 30]), 4)).toBe("Added 4 tracks to Mix");
  expect(describeAddition(request("skip", [10, 20, 10, 30]), 2)).toBe("Added 2 tracks to Mix");
  expect(describeAddition(request("skip", [10, 20, 10, 30]), 1)).toBe("Added 1 track to Mix");
  expect(describeAddition(request("skip", [10, 20, 10, 30]), 0)).toBe("All 4 already in Mix");
});

it("describes how many targets are already in the playlist", () => {
  const single: ActionTarget = { context: target.context, entries: [entry(1, 10)] };

  expect(describeDuplicates({ alreadyInPlaylist: 2, newTrackCount: 2 }, target, "Mix")).toBe(
    "2 of 4 tracks are already in Mix.",
  );
  expect(describeDuplicates({ alreadyInPlaylist: 1, newTrackCount: 3 }, target, "Mix")).toBe(
    "1 of 4 tracks is already in Mix.",
  );
  expect(describeDuplicates({ alreadyInPlaylist: 4, newTrackCount: 0 }, target, "Mix")).toBe(
    "All 4 tracks are already in Mix.",
  );
  expect(describeDuplicates({ alreadyInPlaylist: 1, newTrackCount: 0 }, single, "Mix")).toBe(
    "Track 10 is already in Mix.",
  );
});
