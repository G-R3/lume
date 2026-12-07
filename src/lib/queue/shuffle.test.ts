import { selectCurrentItem, selectPlaybackIntent } from "./selectors";
import { expect, it } from "vite-plus/test";
import { ZodError } from "zod";
import type { QueueRandom } from "./commands";
import type { QueueState } from "./model";
import { parseQueueSession, serializeQueueSession } from "./persistence";
import { transition } from "./transition";
import { noRandom, queueContext } from "../../../tests/helpers/queue-context";
import { DEFAULT_SORT } from "../track-sort";

const availableTrackIds = [1, 2, 3, 4, 5, 6, 7, 8];

const context = queueContext(availableTrackIds);

const source = { kind: "playlist" as const, playlistId: 1, title: "A-E" };

const entries = [1, 2, 3, 4, 5].map((trackId) => ({ sourceEntryId: trackId, trackId }));

const library = {
  kind: "library" as const,
  playlists: [{ id: 1, title: "A-E", description: null, imageUrl: null, trackCount: 5 }],
  sources: [],
  tracks: [],
};

it("restores source order after toggling and keeps removals and manual priority", () => {
  const started = startPlaylist(2);

  const removed = transition(
    started,
    { type: "removeQueueItem", queueItemId: sourceQueueItemId(started, 4) },
    context,
  );

  const reordered = transition(
    removed,
    {
      type: "moveQueueItem",
      queueItemId: sourceQueueItemId(removed, 5),
      to: "source",
      beforeQueueItemId: sourceQueueItemId(removed, 3),
    },
    context,
  );

  const firstManual = transition(
    reordered,
    { type: "enqueueTracks", items: [{ trackId: 5, queueItemId: "manual-5" }], position: "end" },
    context,
  );

  const secondManual = transition(
    firstManual,
    { type: "enqueueTracks", items: [{ trackId: 6, queueItemId: "manual-6" }], position: "end" },
    context,
  );

  const manualOrder = transition(
    secondManual,
    {
      type: "moveQueueItem",
      queueItemId: "manual-6",
      to: "manual",
      beforeQueueItemId: "manual-5",
    },
    context,
  );

  const shuffled = shuffle(manualOrder, [5, 1, 3]);
  expect(selectCurrentItem(shuffled)?.trackId).toBe(2);
  expect(shuffled.sourceQueue.map((item) => item.trackId)).toEqual([5, 1, 3]);
  expect(shuffled.manualQueue.map((item) => item.trackId)).toEqual([6, 5]);

  const sequential = unshuffle(shuffled);
  expect(selectCurrentItem(sequential)?.trackId).toBe(2);
  expect(sequential.sourceQueue.map((item) => item.trackId)).toEqual([3, 5]);
  expect(sequential.manualQueue.map((item) => item.trackId)).toEqual([6, 5]);

  const nextManual = transition(sequential, { type: "next" }, context);
  const lastManual = transition(nextManual, { type: "next" }, context);
  const nextSource = transition(lastManual, { type: "next" }, context);
  expect([
    selectCurrentItem(nextManual)?.trackId,
    selectCurrentItem(lastManual)?.trackId,
    selectCurrentItem(nextSource)?.trackId,
  ]).toEqual([6, 5, 3]);
});

it("continues after the moved source anchor while a manual song plays", () => {
  const manual = playManualAfterShuffle(2, [5, 1, 4, 3]);

  const moved = transition(
    manual,
    {
      type: "sourceEntryMoved",
      playlistId: 1,
      sourceEntryId: 2,
      targetSourceEntryId: 4,
      side: "after",
      orderedSourceEntryIds: [1, 3, 4, 2, 5],
    },
    context,
  );

  const sequential = unshuffle(moved);
  expect(selectCurrentItem(sequential)?.trackId).toBe(6);
  expect(sequential.sourceQueue.map((item) => item.trackId)).toEqual([5]);
  expect(selectCurrentItem(transition(sequential, { type: "next" }, context))?.trackId).toBe(5);
});

it("keeps the continuation boundary through additions, removals, and a move", () => {
  const manual = playManualAfterShuffle(2, [5, 1, 4, 3]);

  const removedAnchor = transition(
    manual,
    {
      type: "sourceEntriesRemoved",
      source: { kind: "playlist", playlistId: 1 },
      sourceEntryIds: [2],
    },
    context,
  );

  expect(unshuffle(removedAnchor).sourceQueue.map((item) => item.trackId)).toEqual([3, 4, 5]);

  const appended = transition(
    removedAnchor,
    {
      type: "sourceEntriesAdded",
      source: { kind: "playlist", playlistId: 1 },
      entries: [{ sourceEntryId: 7, trackId: 7 }],
    },
    insertAt(0),
  );

  expect(unshuffle(appended).sourceQueue.map((item) => item.trackId)).toEqual([3, 4, 5, 7]);

  const removedBefore = transition(
    appended,
    {
      type: "sourceEntriesRemoved",
      source: { kind: "playlist", playlistId: 1 },
      sourceEntryIds: [1],
    },
    context,
  );

  expect(unshuffle(removedBefore).sourceQueue.map((item) => item.trackId)).toEqual([3, 4, 5, 7]);

  const appendedAgain = transition(
    removedBefore,
    {
      type: "sourceEntriesAdded",
      source: { kind: "playlist", playlistId: 1 },
      entries: [{ sourceEntryId: 8, trackId: 8 }],
    },
    insertAt(1),
  );

  const movedFirst = transition(
    appendedAgain,
    {
      type: "sourceEntryMoved",
      playlistId: 1,
      sourceEntryId: 8,
      targetSourceEntryId: 3,
      side: "before",
      orderedSourceEntryIds: [8, 3, 4, 5, 7],
    },
    context,
  );

  const sequential = unshuffle(movedFirst);
  expect(selectCurrentItem(sequential)?.trackId).toBe(6);
  expect(sequential.sourceQueue.map((item) => item.trackId)).toEqual([8, 3, 4, 5, 7]);
  expect(selectCurrentItem(transition(sequential, { type: "next" }, context))?.trackId).toBe(8);
});

it("stops after a manual song when the deleted source anchor was last", () => {
  const manual = playManualAfterShuffle(5, [4, 2, 1, 3]);

  const removed = transition(
    manual,
    {
      type: "sourceEntriesRemoved",
      source: { kind: "playlist", playlistId: 1 },
      sourceEntryIds: [5],
    },
    context,
  );

  const sequential = unshuffle(removed);
  expect(selectCurrentItem(sequential)?.trackId).toBe(6);
  expect(sequential.sourceQueue).toEqual([]);
  const completed = transition(sequential, { type: "next" }, context);
  expect(selectCurrentItem(completed)).toBe(null);
  expect(selectPlaybackIntent(completed)).toBe("stopped");
});

it("keeps a carried source item independent of the next session's occurrence", () => {
  const started = startPlaylist(1);
  const carriedItemId = sourceQueueItemId(started, 2);

  const moved = transition(
    started,
    { type: "moveQueueItem", queueItemId: carriedItemId, to: "manual" },
    context,
  );

  const rebuilt = transition(
    moved,
    {
      type: "startSession",
      sort: DEFAULT_SORT,
      filter: null,
      source,
      entries,
      start: { kind: "entry", sourceEntryId: 1 },
      shuffled: false,
      sessionId: "second",
    },
    context,
  );

  const removedOccurrence = transition(
    shuffle(rebuilt, [5, 2, 4, 3]),
    {
      type: "sourceEntriesRemoved",
      source: { kind: "playlist", playlistId: 1 },
      sourceEntryIds: [2],
    },
    context,
  );

  expect(removedOccurrence?.manualQueue.map((item) => item.trackId)).toEqual([2]);
  expect(removedOccurrence?.sourceQueue.map((item) => item.trackId)).toEqual([5, 4, 3]);

  const inserted = transition(
    removedOccurrence,
    {
      type: "moveQueueItem",
      queueItemId: carriedItemId,
      to: "source",
      beforeQueueItemId: sourceQueueItemId(removedOccurrence, 3),
    },
    context,
  );

  const sequential = unshuffle(inserted);
  expect(sequential.sourceQueue.map((item) => item.trackId)).toEqual([2, 3, 4, 5]);
  const carried = transition(sequential, { type: "next" }, context);
  expect(selectCurrentItem(carried)?.trackId).toBe(2);
  expect(selectCurrentItem(carried)?.origin).toEqual({
    kind: "source",
    sourceEntryId: 2,
    source: { kind: "playlist", playlistId: 1 },
    sessionId: "first",
  });
  expect(carried?.sourcePosition).toEqual({ kind: "entry", sourceEntryId: 1 });
  expect(selectCurrentItem(transition(carried, { type: "next" }, context))?.trackId).toBe(3);
});

it("pulls one duplicate occurrence from the table but skips through a queue jump", () => {
  const started = transition(
    null,
    {
      type: "startSession",
      sort: DEFAULT_SORT,
      filter: null,
      source,
      entries: [
        { sourceEntryId: 11, trackId: 1 },
        { sourceEntryId: 12, trackId: 2 },
        { sourceEntryId: 13, trackId: 1 },
        { sourceEntryId: 14, trackId: 3 },
      ],
      start: { kind: "entry", sourceEntryId: 11 },
      shuffled: false,
      sessionId: "duplicates",
    },
    context,
  );

  const manual = transition(
    shuffle(started, [14, 13, 12]),
    { type: "enqueueTracks", items: [{ trackId: 1, queueItemId: "manual-1" }], position: "end" },
    context,
  );

  const selected = transition(
    manual,
    { type: "selectSourceEntry", source, filter: null, sourceEntryId: 13 },
    context,
  );

  expect(selectCurrentItem(selected)?.origin).toMatchObject({ sourceEntryId: 13 });
  expect(selected?.sourceQueue.map((item) => item.trackId)).toEqual([3, 2]);
  expect(selected?.manualQueue.map((item) => item.trackId)).toEqual([1]);

  const absent = transition(
    selected,
    { type: "selectSourceEntry", source, filter: null, sourceEntryId: 11 },
    context,
  );

  expect(selectCurrentItem(absent)?.origin).toMatchObject({ sourceEntryId: 11 });
  expect(absent?.sourceQueue.map((item) => item.trackId)).toEqual([3, 2]);

  const jumped = transition(
    manual,
    { type: "jumpTo", queueItemId: sourceQueueItemId(manual, 13) },
    context,
  );

  expect(selectCurrentItem(jumped)?.origin).toMatchObject({ sourceEntryId: 13 });
  expect(jumped?.sourceQueue.map((item) => item.trackId)).toEqual([2]);
  expect(jumped?.manualQueue.map((item) => item.trackId)).toEqual([1]);
  const previous = transition(jumped, { type: "previous" }, context);
  expect(selectCurrentItem(previous)?.origin).toMatchObject({ sourceEntryId: 14 });
  expect(previous?.sourceQueue.map((item) => item.trackId)).toEqual([1, 2]);
});

it("keeps shuffle order through source edits and appends only the new occurrence", () => {
  const moved = transition(
    shuffle(startPlaylist(2), [5, 1, 4, 3]),
    {
      type: "sourceEntryMoved",
      playlistId: 1,
      sourceEntryId: 5,
      targetSourceEntryId: 1,
      side: "before",
      orderedSourceEntryIds: [5, 1, 2, 3, 4],
    },
    context,
  );

  expect(moved?.sourceQueue.map((item) => item.trackId)).toEqual([5, 1, 4, 3]);

  const added = transition(
    moved,
    {
      type: "sourceEntriesAdded",
      source: { kind: "playlist", playlistId: 1 },
      entries: [{ sourceEntryId: 6, trackId: 6 }],
    },
    insertAt(2),
  );

  expect(added?.sourceQueue.map((item) => item.trackId)).toEqual([5, 1, 6, 4, 3]);

  const removed = transition(
    added,
    {
      type: "sourceEntriesRemoved",
      source: { kind: "playlist", playlistId: 1 },
      sourceEntryIds: [4],
    },
    context,
  );

  expect(removed?.sourceQueue.map((item) => item.trackId)).toEqual([5, 1, 6, 3]);
  const sequential = unshuffle(removed);
  expect(selectCurrentItem(sequential)?.trackId).toBe(2);
  expect(sequential.sourceQueue.map((item) => item.trackId)).toEqual([3, 6]);
});

it("restores a shuffled pass and lets Previous return through repeated visits", () => {
  const second = transition(startPlaylist(1), { type: "next" }, context);
  const third = transition(second, { type: "next" }, context);

  const removed = transition(
    third,
    { type: "removeQueueItem", queueItemId: sourceQueueItemId(third, 5) },
    context,
  );

  const revisited = transition(shuffle(removed, [2, 1, 4]), { type: "next" }, context);

  const firstManual = transition(
    revisited,
    { type: "enqueueTracks", items: [{ trackId: 6, queueItemId: "manual-6" }], position: "end" },
    context,
  );

  const secondManual = transition(
    firstManual,
    { type: "enqueueTracks", items: [{ trackId: 7, queueItemId: "manual-7" }], position: "end" },
    context,
  );

  const manualOrder = transition(
    secondManual,
    {
      type: "moveQueueItem",
      queueItemId: "manual-7",
      to: "manual",
      beforeQueueItemId: "manual-6",
    },
    context,
  );

  if (!manualOrder) throw new Error("Expected an active queue");
  const restored = restore(manualOrder, 19.5);

  if (!restored) throw new Error("Expected a restored session");
  expect(restored.position).toBe(19.5);
  expect(restored.state).toMatchObject({
    source: { kind: "playlist", playlistId: 1, title: "A-E" },
    sourcePosition: { kind: "entry", sourceEntryId: 2 },
    playback: { kind: "active", status: "paused", current: { trackId: 2 } },
    suppressedSourceEntryIds: [5],
    shuffleEnabled: true,
  });
  expect(restored.state.manualQueue.map((item) => item.trackId)).toEqual([7, 6]);
  expect(restored.state.sourceQueue.map((item) => item.trackId)).toEqual([1, 4]);
  expect(restored.state.previousSourceItems.map((item) => item.trackId)).toEqual([1, 2, 3]);

  const previousThird = transition(restored.state, { type: "previous" }, context);
  const previousSecond = transition(previousThird, { type: "previous" }, context);
  const previousFirst = transition(previousSecond, { type: "previous" }, context);
  expect([
    selectCurrentItem(previousThird)?.trackId,
    selectCurrentItem(previousSecond)?.trackId,
    selectCurrentItem(previousFirst)?.trackId,
  ]).toEqual([3, 2, 1]);
  expect(previousFirst?.sourceQueue.map((item) => item.trackId)).toEqual([2, 3, 2, 1, 4]);
  expect(previousFirst?.manualQueue.map((item) => item.trackId)).toEqual([7, 6]);
});

it("rejects duplicate stored queue IDs and restores valid deleted-anchor continuation", () => {
  const removed = transition(
    playManualAfterShuffle(2, [5, 1, 4, 3]),
    {
      type: "sourceEntriesRemoved",
      source: { kind: "playlist", playlistId: 1 },
      sourceEntryIds: [2],
    },
    context,
  );

  if (!removed) throw new Error("Expected an active queue");

  const duplicateIds = {
    ...removed,
    sourceQueue: removed.sourceQueue.map((item, index) =>
      index === 0 ? { ...item, queueItemId: "manual-6" } : item,
    ),
  };

  expect(() => restore(duplicateIds, 7.25)).toThrow(ZodError);

  const restored = restore(removed, 7.25);

  if (!restored) throw new Error("Expected a restored session");
  expect(restored.position).toBe(7.25);
  expect(selectCurrentItem(restored.state)?.trackId).toBe(6);
  expect(restored.state.sourceQueue.map((item) => item.trackId)).toEqual([5, 1, 4, 3]);
  expect(selectPlaybackIntent(restored.state)).toBe("paused");

  const sequential = unshuffle(restored.state);
  expect(selectCurrentItem(sequential)?.trackId).toBe(6);
  expect(sequential.sourceQueue.map((item) => item.trackId)).toEqual([3, 4, 5]);
  expect(selectCurrentItem(transition(sequential, { type: "next" }, context))?.trackId).toBe(3);
});

it("restores items from other sessions, anchors, repeat visits, and a deleted current entry exactly", () => {
  const started = startPlaylist(1);
  const carriedItemId = sourceQueueItemId(started, 4);

  const carried = transition(
    started,
    { type: "moveQueueItem", queueItemId: carriedItemId, to: "manual" },
    context,
  );

  const rebuilt = transition(
    carried,
    {
      type: "startSession",
      sort: DEFAULT_SORT,
      filter: null,
      source,
      entries,
      start: { kind: "entry", sourceEntryId: 1 },
      shuffled: false,
      sessionId: "second",
    },
    context,
  );

  const anchored = transition(
    rebuilt,
    {
      type: "moveQueueItem",
      queueItemId: carriedItemId,
      to: "source",
      beforeQueueItemId: sourceQueueItemId(rebuilt, 3),
    },
    context,
  );

  const second = transition(anchored, { type: "next" }, context);

  const deletedCurrent = transition(
    shuffle(second, [5, 1, 3, 4]),
    {
      type: "sourceEntriesRemoved",
      source: { kind: "playlist", playlistId: 1 },
      sourceEntryIds: [2],
    },
    context,
  );

  const state = transition(
    deletedCurrent,
    { type: "enqueueTracks", items: [{ trackId: 6, queueItemId: "manual-6" }], position: "end" },
    context,
  );

  if (!state) throw new Error("Expected an active queue");
  expect(selectCurrentItem(state)?.queueItemId).toBe("second:source:2");
  expect(state.sourceEntries.map((entry) => entry.sourceEntryId)).toEqual([1, 3, 4, 5]);
  expect(state.sourceQueue.map((item) => item.queueItemId)).toEqual([
    "second:source:5",
    "second:source:1:visit:1",
    "first:source:4",
    "second:source:3",
    "second:source:4",
  ]);
  expect(state.sourceQueue[2]?.anchor).toEqual({ sourceEntryId: 3, side: "before" });

  expect(restore(state, 12)).toEqual({
    state: { ...state, playback: { ...state.playback, status: "paused" } },
    position: 12,
  });
});

it("rejects a saved session whose source position names an unknown source entry", () => {
  const state = startPlaylist(1);
  expect(restore(state, 0)?.state.sourceQueue.map((item) => item.trackId)).toEqual([2, 3, 4, 5]);

  const corrupt: QueueState = { ...state, sourcePosition: { kind: "entry", sourceEntryId: 9 } };
  expect(() => restore(corrupt, 0)).toThrow(ZodError);
});

function restore(state: QueueState, position: number) {
  return parseQueueSession({ payload: serializeQueueSession(state), position }, library);
}

function startPlaylist(startEntryId: number) {
  const state = transition(
    null,
    {
      type: "startSession",
      sort: DEFAULT_SORT,
      filter: null,
      source,
      entries,
      start: { kind: "entry", sourceEntryId: startEntryId },
      shuffled: false,
      sessionId: "first",
    },
    context,
  );

  if (!state) throw new Error("Expected an active queue");

  return state;
}

function playManualAfterShuffle(startEntryId: number, orderedSourceEntryIds: number[]) {
  const queued = transition(
    shuffle(startPlaylist(startEntryId), orderedSourceEntryIds),
    { type: "enqueueTracks", items: [{ trackId: 6, queueItemId: "manual-6" }], position: "end" },
    context,
  );

  return transition(queued, { type: "next" }, context);
}

function shuffle(state: QueueState | null, orderedSourceEntryIds: number[]) {
  return setShuffle(state, true, queueContext(availableTrackIds, inOrder(orderedSourceEntryIds)));
}

function unshuffle(state: QueueState | null) {
  return setShuffle(state, false, context);
}

function setShuffle(
  state: QueueState | null,
  enabled: boolean,
  shuffleContext: ReturnType<typeof queueContext>,
) {
  const next = transition(state, { type: "setShuffleEnabled", enabled }, shuffleContext);

  if (!next) throw new Error("Expected an active queue");

  return next;
}

function inOrder(orderedSourceEntryIds: number[]): QueueRandom {
  return {
    ...noRandom,
    shuffle: (entries) => {
      const ordered = orderedSourceEntryIds.flatMap(
        (id) => entries.find((entry) => entry.sourceEntryId === id) ?? [],
      );

      if (ordered.length !== entries.length || orderedSourceEntryIds.length !== entries.length)
        throw new Error("Expected an order of every eligible source entry");

      return ordered;
    },
  };
}

function insertAt(index: number) {
  return queueContext(availableTrackIds, { ...noRandom, index: () => index });
}

function sourceQueueItemId(state: QueueState | null, sourceEntryId: number) {
  const item = state?.sourceQueue.find(
    (candidate) =>
      candidate.origin.kind === "source" && candidate.origin.sourceEntryId === sourceEntryId,
  );

  if (!item) throw new Error(`Expected source entry ${sourceEntryId} in the queue`);

  return item.queueItemId;
}
