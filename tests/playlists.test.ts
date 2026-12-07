import { selectCurrentItem } from "../src/lib/queue/selectors";
import { writeFile } from "node:fs/promises";
import { openTestDatabase } from "./helpers/database";
import { libraryTracks, scanWith } from "./helpers/library";
import { createTemporaryFolder } from "./helpers/temp-folder";
import { join } from "node:path";
import { describe, expect, it, onTestFinished } from "vite-plus/test";
import { closeDatabase } from "../electron/database";
import { saveSource, setTracksLiked } from "../electron/library";
import { scanAudioFiles } from "../electron/library-files";
import { transition } from "../src/lib/queue/transition";
import {
  addTracksToPlaylist,
  createPlaylist,
  deletePlaylist,
  getPlaylist,
  getPlaylists,
  removePlaylistTracks,
  updatePlaylist,
} from "../electron/playlists";
import { getArtworkData } from "../electron/library";
import { getArtworkUrl } from "@shared/app-urls";
import { onLibraryEvent } from "../electron/library-events";
import { playlistEffects } from "../src/lib/playlist-events";
import type { LibraryEvent, PlaylistRead, PlaylistSummary } from "@shared/library";
import { queueContext } from "./helpers/queue-context";
import { DEFAULT_SORT } from "../src/lib/track-sort";

describe("playlist behavior", () => {
  it("keeps the current track and queues a new addition after removing the playing entry", async () => {
    await openTestDatabase();
    const firstTrack = await addTrack("A");
    const secondTrack = await addTrack("B");

    const playlist = createPlaylist({
      description: null,
      image: null,
      title: "A",
      trackIds: [firstTrack.id],
    });

    const context = queueContext([firstTrack.id, secondTrack.id]);
    const titlesById = new Map(libraryTracks().map((track) => [track.id, track.title]));

    const started = transition(
      null,
      {
        type: "startSession",
        sort: DEFAULT_SORT,
        filter: null,
        source: { kind: "playlist", playlistId: playlist.id, title: playlist.title },
        sessionId: "session",
        entries: playlist.tracks.map((entry) => ({
          sourceEntryId: entry.id,
          trackId: entry.trackId,
        })),
        start: { kind: "entry", sourceEntryId: playlist.tracks[0].id },
        shuffled: false,
      },
      context,
    );

    removePlaylistTracks({ playlistId: playlist.id, playlistTrackIds: [playlist.tracks[0].id] });

    const removed = transition(
      started,
      {
        type: "sourceEntriesRemoved",
        source: { kind: "playlist", playlistId: playlist.id },
        sourceEntryIds: [playlist.tracks[0].id],
      },
      context,
    );

    const addition = addTracksToPlaylist({
      duplicates: "reject",
      playlistId: playlist.id,
      trackIds: [secondTrack.id],
    });

    if (addition.kind !== "added") throw new Error("Expected B to be added to the playlist");

    const queued = transition(
      removed,
      {
        type: "sourceEntriesAdded",
        source: { kind: "playlist", playlistId: playlist.id },
        entries: addition.tracks.map((track) => ({
          sourceEntryId: track.id,
          trackId: track.trackId,
        })),
      },
      context,
    );

    expect({
      current: titlesById.get(selectCurrentItem(queued)?.trackId ?? 0),
      next: queued?.sourceQueue.map((item) => titlesById.get(item.trackId)),
    }).toEqual({ current: "A", next: ["B"] });

    const advanced = transition(queued, { type: "next" }, context);
    expect(titlesById.get(selectCurrentItem(advanced)?.trackId ?? 0)).toBe("B");
  });

  it("accepts valid boundaries and preserves normalized creation order after reopening", async () => {
    const folder = await createTemporaryFolder("lume-playlists-");
    const databasePath = join(folder, "library.sqlite");
    await openTestDatabase(databasePath);
    const maximumTitle = "T".repeat(100);
    const maximumDescription = "D".repeat(300);

    expect(() =>
      createPlaylist({ description: null, image: null, title: "   ", trackIds: [] }),
    ).toThrow();
    expect(() =>
      createPlaylist({ description: null, image: null, title: "T".repeat(101), trackIds: [] }),
    ).toThrow();
    expect(() =>
      createPlaylist({ description: "D".repeat(301), image: null, title: "Valid", trackIds: [] }),
    ).toThrow();

    const firstPlaylist = createPlaylist({
      description: `  ${maximumDescription}  `,
      image: null,
      title: `  ${maximumTitle}  `,
      trackIds: [],
    });

    const secondPlaylist = createPlaylist({
      description: "   ",
      image: null,
      title: maximumTitle,
      trackIds: [],
    });

    const thirdPlaylist = createPlaylist({
      description: "",
      image: null,
      title: "Valid",
      trackIds: [],
    });

    expect([firstPlaylist.id, secondPlaylist.id, thirdPlaylist.id]).toEqual([1, 2, 3]);
    expect(firstPlaylist.tracks).toEqual([]);
    closeDatabase();

    await openTestDatabase(databasePath);

    expect(
      getPlaylists().map((playlist) => ({
        description: playlist.description,
        imageUrl: null,
        trackCount: playlist.trackCount,
        title: playlist.title,
      })),
    ).toEqual([
      { description: maximumDescription, imageUrl: null, title: maximumTitle, trackCount: 0 },
      { description: null, imageUrl: null, title: maximumTitle, trackCount: 0 },
      { description: null, imageUrl: null, title: "Valid", trackCount: 0 },
    ]);
  });

  it("rejects stored titles and descriptions outside their limits even when main is bypassed", async () => {
    const database = await openTestDatabase();

    const insert = (title: string, description: string | null) =>
      database.$client
        .prepare(
          "INSERT INTO playlists (title, description, created_at, updated_at) VALUES (?, ?, 0, 0)",
        )
        .run(title, description);

    expect(() => insert("T".repeat(100), "D".repeat(300))).not.toThrow();
    expect(() => insert("T".repeat(101), null)).toThrow(/CHECK constraint failed/);
    expect(() => insert("", null)).toThrow(/CHECK constraint failed/);
    expect(() => insert(" padded ", null)).toThrow(/CHECK constraint failed/);
    expect(() => insert("Valid", "D".repeat(301))).toThrow(/CHECK constraint failed/);
    expect(() => insert("Valid", "")).toThrow(/CHECK constraint failed/);
  });

  it("preserves track order and identity through duplicate confirmation, removal, and deletion", async () => {
    await openTestDatabase();
    const firstTrack = await addTrack("First");
    const secondTrack = await addTrack("Second");
    const thirdTrack = await addTrack("Third");

    const playlist = createPlaylist({
      description: null,
      image: null,
      title: "Sequence",
      trackIds: [firstTrack.id, secondTrack.id],
    });

    expect(
      addTracksToPlaylist({
        duplicates: "reject",
        playlistId: playlist.id,
        trackIds: [firstTrack.id],
      }),
    ).toEqual({ alreadyInPlaylist: 1, kind: "duplicate", newTrackCount: 0 });

    addTracksToPlaylist({
      duplicates: "allow",
      playlistId: playlist.id,
      trackIds: [firstTrack.id],
    });

    removePlaylistTracks({ playlistId: playlist.id, playlistTrackIds: [playlist.tracks[0].id] });

    addTracksToPlaylist({
      duplicates: "reject",
      playlistId: playlist.id,
      trackIds: [thirdTrack.id],
    });

    const tracks = getPlaylist(playlist.id).playlist?.tracks;
    expect(tracks?.map((track) => track.position)).toEqual([1, 2, 3]);
    expect(tracks?.map((track) => track.trackId)).toEqual([
      secondTrack.id,
      firstTrack.id,
      thirdTrack.id,
    ]);
    expect(tracks?.every((track) => Number.isSafeInteger(track.id) && track.id > 0)).toBe(true);
    expect(new Set(tracks?.map((track) => track.id)).size).toBe(3);
    expect(getPlaylists().map((summary) => summary.trackCount)).toEqual([3]);

    deletePlaylist(playlist.id);

    expect(getPlaylist(playlist.id).playlist).toBeNull();
    expect(libraryTracks().map((track) => track.title)).toEqual(["First", "Second", "Third"]);
  });

  it("pushes events that rebuild what a fresh read returns, one per commit", async () => {
    await openTestDatabase();
    const first = await addTrack("First");
    const second = await addTrack("Second");
    const events: LibraryEvent[] = [];
    onTestFinished(onLibraryEvent((event) => events.push(event)));

    const playlist = createPlaylist({
      description: null,
      image: null,
      title: "Mix",
      trackIds: [first.id],
    });

    let held: PlaylistRead | undefined;
    let summaries: PlaylistSummary[] = [];

    const follow = () => {
      for (const event of events.splice(0)) {
        if (event.kind === "changed" || event.kind === "tracks-liked" || event.kind === "scans")
          throw new Error(`Expected a playlist event, got ${event.kind}`);

        const effects = playlistEffects(event);
        held = effects.nextRead(held);
        summaries = effects.summaries(summaries);
        expect(event.revision).toBe(getPlaylist(playlist.id).revision);
      }

      expect(held).toEqual(getPlaylist(playlist.id));
      expect(summaries).toEqual(getPlaylists());
    };

    follow();
    addTracksToPlaylist({ duplicates: "allow", playlistId: playlist.id, trackIds: [second.id] });
    follow();
    addTracksToPlaylist({ duplicates: "reject", playlistId: playlist.id, trackIds: [second.id] });
    follow();
    removePlaylistTracks({ playlistId: playlist.id, playlistTrackIds: [playlist.tracks[0].id] });
    follow();
    updatePlaylist({
      description: "Late",
      image: { kind: "replace", image: playlistImage("cover") },
      playlistId: playlist.id,
      title: "Night mix",
    });
    follow();
    updatePlaylist({
      description: null,
      image: { kind: "remove" },
      playlistId: playlist.id,
      title: "Night mix",
    });
    follow();
    deletePlaylist(playlist.id);
    follow();
  });

  it("keeps, replaces and removes a playlist's image while editing its details", async () => {
    await openTestDatabase();
    const first = playlistImage("first");
    const second = playlistImage("second");

    const playlist = createPlaylist({
      description: null,
      image: first,
      title: "Mix",
      trackIds: [],
    });

    const edit = (image: Parameters<typeof updatePlaylist>[0]["image"]) =>
      updatePlaylist({ description: "  Late  ", image, playlistId: playlist.id, title: " Night " });

    expect(getPlaylist(playlist.id).playlist?.imageUrl).toBe(getArtworkUrl(first.id));

    edit({ kind: "keep" });
    expect(getPlaylist(playlist.id).playlist).toMatchObject({
      description: "Late",
      imageUrl: getArtworkUrl(first.id),
      title: "Night",
    });

    edit({ kind: "replace", image: second });
    expect(getPlaylists()[0].imageUrl).toBe(getArtworkUrl(second.id));
    expect(getArtworkData(first.id)).toBeNull();
    expect(getArtworkData(second.id)).not.toBeNull();

    edit({ kind: "remove" });
    expect(getPlaylist(playlist.id).playlist?.imageUrl).toBeNull();
    expect(getArtworkData(second.id)).toBeNull();
  });

  it("keeps an image another playlist still shows, until no playlist does", async () => {
    await openTestDatabase();
    const shared = playlistImage("shared");
    const first = createPlaylist({ description: null, image: shared, title: "A", trackIds: [] });
    const second = createPlaylist({ description: null, image: shared, title: "B", trackIds: [] });

    deletePlaylist(first.id);
    expect(getArtworkData(shared.id)).not.toBeNull();

    deletePlaylist(second.id);
    expect(getArtworkData(shared.id)).toBeNull();
  });

  it("rejects an edit with an invalid title or a missing playlist and changes nothing", async () => {
    await openTestDatabase();
    const playlist = createPlaylist({ description: null, image: null, title: "Mix", trackIds: [] });
    const before = getPlaylist(playlist.id);

    expect(() =>
      updatePlaylist({
        description: null,
        image: { kind: "keep" },
        playlistId: playlist.id,
        title: "  ",
      }),
    ).toThrow();
    expect(() =>
      updatePlaylist({
        description: null,
        image: { kind: "replace", image: playlistImage("orphan") },
        playlistId: playlist.id + 1,
        title: "Other",
      }),
    ).toThrow("Playlist does not exist");
    expect(getPlaylist(playlist.id)).toEqual(before);
    expect(getArtworkData("orphan")).toBeNull();
  });

  it("creates a playlist and its memberships together or not at all", async () => {
    const database = await openTestDatabase();
    const first = await addTrack("Night");
    const second = await addTrack("Drive");

    const playlist = createPlaylist({
      description: null,
      image: null,
      title: "Night Drive",
      trackIds: [second.id, first.id, second.id],
    });

    expect(playlist.tracks.map((track) => track.trackId)).toEqual([second.id, first.id, second.id]);
    expect(getPlaylist(playlist.id).playlist).toEqual(playlist);

    expect(() =>
      createPlaylist({
        description: null,
        image: null,
        title: "Missing",
        trackIds: [first.id, 999_999],
      }),
    ).toThrow("Track does not exist");

    database.$client.exec(`
      CREATE TRIGGER reject_playlist_track
      BEFORE INSERT ON playlist_entries
      BEGIN
        SELECT RAISE(ABORT, 'Playlist track insert failed');
      END;
    `);

    expect(() =>
      createPlaylist({
        description: null,
        image: null,
        title: "Uncommitted",
        trackIds: [first.id],
      }),
    ).toThrow("Playlist track insert failed");
    expect(getPlaylists().map((summary) => summary.title)).toEqual(["Night Drive"]);
  });

  it("appends ordered occurrences, repeats included, after the existing entries", async () => {
    await openTestDatabase();
    const first = await addTrack("One");
    const second = await addTrack("Two");

    const playlist = createPlaylist({
      description: null,
      image: null,
      title: "Mix",
      trackIds: [first.id],
    });

    const addition = addTracksToPlaylist({
      duplicates: "reject",
      playlistId: playlist.id,
      trackIds: [second.id, second.id],
    });

    if (addition.kind !== "added") throw new Error("Expected the repeats to be added");

    expect(addition.tracks.map(({ position, trackId }) => ({ position, trackId }))).toEqual([
      { position: 1, trackId: second.id },
      { position: 2, trackId: second.id },
    ]);
    expect(getPlaylist(playlist.id).playlist?.tracks).toEqual([
      ...playlist.tracks,
      ...addition.tracks,
    ]);
  });

  it("writes nothing when any added track is already in the playlist until confirmed", async () => {
    await openTestDatabase();
    const first = await addTrack("Old");
    const second = await addTrack("New");

    const playlist = createPlaylist({
      description: null,
      image: null,
      title: "Mix",
      trackIds: [first.id],
    });

    const request = [second.id, first.id, first.id];

    expect(
      addTracksToPlaylist({ duplicates: "reject", playlistId: playlist.id, trackIds: request }),
    ).toEqual({ alreadyInPlaylist: 2, kind: "duplicate", newTrackCount: 1 });
    expect(getPlaylist(playlist.id).playlist?.tracks).toEqual(playlist.tracks);

    const confirmed = addTracksToPlaylist({
      duplicates: "allow",
      playlistId: playlist.id,
      trackIds: request,
    });

    if (confirmed.kind !== "added") throw new Error("Expected the confirmed add to write");

    expect(getPlaylist(playlist.id).playlist?.tracks.map((track) => track.trackId)).toEqual([
      first.id,
      ...request,
    ]);
  });

  it("adds only the new tracks once each, in target order, when skipping duplicates", async () => {
    await openTestDatabase();
    const old = await addTrack("Old");
    const first = await addTrack("First");
    const second = await addTrack("Second");

    const playlist = createPlaylist({
      description: null,
      image: null,
      title: "Mix",
      trackIds: [old.id],
    });

    const request = [second.id, old.id, first.id, second.id, old.id];

    expect(
      addTracksToPlaylist({ duplicates: "reject", playlistId: playlist.id, trackIds: request }),
    ).toEqual({ alreadyInPlaylist: 2, kind: "duplicate", newTrackCount: 2 });

    const skipped = addTracksToPlaylist({
      duplicates: "skip",
      playlistId: playlist.id,
      trackIds: request,
    });

    if (skipped.kind !== "added") throw new Error("Expected the new tracks to be added");

    expect(skipped.tracks.map(({ position, trackId }) => ({ position, trackId }))).toEqual([
      { position: 1, trackId: second.id },
      { position: 2, trackId: first.id },
    ]);
    expect(getPlaylist(playlist.id).playlist?.tracks).toEqual([
      ...playlist.tracks,
      ...skipped.tracks,
    ]);
  });

  it("writes nothing when skipping duplicates and every target is already there", async () => {
    await openTestDatabase();
    const track = await addTrack("Kept");

    const playlist = createPlaylist({
      description: null,
      image: null,
      title: "Mix",
      trackIds: [track.id],
    });

    const before = getPlaylists();

    expect(
      addTracksToPlaylist({
        duplicates: "skip",
        playlistId: playlist.id,
        trackIds: [track.id, track.id],
      }),
    ).toEqual({ kind: "added", tracks: [] });
    expect(getPlaylist(playlist.id).playlist?.tracks).toEqual(playlist.tracks);
    expect(getPlaylists()).toEqual(before);
  });

  it("skips duplicates across more distinct tracks than SQLite binds in one statement", async () => {
    const database = await openTestDatabase();
    const seed = await addTrack("Seed");

    database.$client.exec(`
      WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 2500)
      INSERT INTO tracks (source_id, path, title, format, file_size, modified_at, missing_since,
        created_at, updated_at, artists, album_artists, genres, metadata_version)
      SELECT source_id, path || '-' || i, 'Bulk ' || i, format, file_size, modified_at, missing_since,
        created_at, updated_at, artists, album_artists, genres, metadata_version
      FROM tracks, n WHERE tracks.id = ${seed.id}
    `);

    const bulkIds = libraryTracks()
      .filter((track) => track.title.startsWith("Bulk "))
      .map((track) => track.id)
      .sort((left, right) => left - right);

    const existing = bulkIds.filter((_, index) => index % 2 === 0);

    const playlist = createPlaylist({
      description: null,
      image: null,
      title: "Bulk",
      trackIds: existing,
    });

    const request = [...bulkIds].reverse().flatMap((id) => [id, id]);

    expect(bulkIds).toHaveLength(2500);
    expect(
      addTracksToPlaylist({ duplicates: "reject", playlistId: playlist.id, trackIds: request }),
    ).toEqual({ alreadyInPlaylist: 2500, kind: "duplicate", newTrackCount: 1250 });

    const skipped = addTracksToPlaylist({
      duplicates: "skip",
      playlistId: playlist.id,
      trackIds: request,
    });

    if (skipped.kind !== "added") throw new Error("Expected the new tracks to be added");

    const added = [...bulkIds].reverse().filter((_, index) => index % 2 === 0);

    expect(skipped.tracks.map((entry) => entry.trackId)).toEqual(added);
    expect(skipped.tracks.map((entry) => entry.position)).toEqual(
      added.map((_, index) => existing.length + index),
    );
    expect(getPlaylist(playlist.id).playlist?.tracks.map((entry) => entry.trackId)).toEqual([
      ...existing,
      ...added,
    ]);
  });

  it("rejects the whole add when any target is missing", async () => {
    await openTestDatabase();
    const track = await addTrack("Real");
    const playlist = createPlaylist({ description: null, image: null, title: "Mix", trackIds: [] });

    expect(() =>
      addTracksToPlaylist({
        duplicates: "allow",
        playlistId: playlist.id,
        trackIds: [track.id, 999_999],
      }),
    ).toThrow("Track does not exist");
    expect(() =>
      addTracksToPlaylist({ duplicates: "reject", playlistId: 999_999, trackIds: [track.id] }),
    ).toThrow("Playlist does not exist");
    expect(getPlaylist(playlist.id).playlist?.tracks).toEqual([]);
  });

  it("adds and removes more entries than SQLite binds in one statement", async () => {
    await openTestDatabase();
    const track = await addTrack("Loop");

    const playlist = createPlaylist({
      description: null,
      image: null,
      title: "Loop",
      trackIds: [],
    });

    const occurrences = Array.from({ length: 33_000 }, () => track.id);

    const addition = addTracksToPlaylist({
      duplicates: "reject",
      playlistId: playlist.id,
      trackIds: occurrences,
    });

    if (addition.kind !== "added") throw new Error("Expected every occurrence to be added");

    expect(addition.tracks.map((entry) => entry.position)).toEqual(
      occurrences.map((_, index) => index),
    );

    removePlaylistTracks({
      playlistId: playlist.id,
      playlistTrackIds: addition.tracks.map((entry) => entry.id),
    });

    expect(getPlaylist(playlist.id).playlist?.tracks).toEqual([]);
    expect(libraryTracks().map((entry) => entry.title)).toEqual(["Loop"]);
  });

  it("returns each entry's membership time as addedAt", async () => {
    const database = await openTestDatabase();
    const first = await addTrack("Early");
    const second = await addTrack("Late");

    const playlist = createPlaylist({
      description: null,
      image: null,
      title: "Times",
      trackIds: [first.id],
    });

    const addition = addTracksToPlaylist({
      duplicates: "reject",
      playlistId: playlist.id,
      trackIds: [second.id],
    });

    if (addition.kind !== "added") throw new Error("Expected Late to be added");

    const membershipTimes = () =>
      database.$client
        .prepare("SELECT id, created_at AS addedAt FROM playlist_entries ORDER BY position")
        .all();

    expect(
      [...playlist.tracks, ...addition.tracks].map(({ id, addedAt }) => ({ id, addedAt })),
    ).toEqual(membershipTimes());

    database.$client.prepare("UPDATE playlist_entries SET created_at = id * 1000").run();

    expect(
      getPlaylist(playlist.id).playlist?.tracks.map(({ id, addedAt }) => ({ id, addedAt })),
    ).toEqual(
      [playlist.tracks[0].id, addition.tracks[0].id].map((id) => ({ id, addedAt: id * 1000 })),
    );
  });

  it("removes nothing unless every entry belongs to the playlist", async () => {
    await openTestDatabase();
    const track = await addTrack("Belonging");

    const firstPlaylist = createPlaylist({
      description: null,
      image: null,
      title: "First",
      trackIds: [track.id, track.id],
    });

    const secondPlaylist = createPlaylist({
      description: null,
      image: null,
      title: "Second",
      trackIds: [track.id],
    });

    expect(() =>
      removePlaylistTracks({
        playlistId: firstPlaylist.id,
        playlistTrackIds: [firstPlaylist.tracks[0].id, secondPlaylist.tracks[0].id],
      }),
    ).toThrow("Playlist track does not exist in this playlist");
    expect(getPlaylist(firstPlaylist.id).playlist?.tracks).toEqual(firstPlaylist.tracks);
    expect(getPlaylist(secondPlaylist.id).playlist?.tracks).toEqual(secondPlaylist.tracks);
  });
});

describe("track likes", () => {
  it("likes each distinct track once and unlikes them together", async () => {
    await openTestDatabase();
    const first = await addTrack("Left");
    const second = await addTrack("Right");

    const liked = setTracksLiked({ liked: true, trackIds: [first.id, second.id, first.id] }).likes;

    expect(liked).toEqual([
      { likedAt: expect.any(Number), trackId: first.id },
      { likedAt: liked[0].likedAt, trackId: second.id },
    ]);
    expect(libraryTracks().map((track) => track.likedAt)).toEqual([
      liked[0].likedAt,
      liked[0].likedAt,
    ]);

    expect(setTracksLiked({ liked: false, trackIds: [second.id, first.id] }).likes).toEqual([
      { likedAt: null, trackId: second.id },
      { likedAt: null, trackId: first.id },
    ]);
    expect(libraryTracks().map((track) => track.likedAt)).toEqual([null, null]);
  });

  it("changes no like when any track is missing", async () => {
    await openTestDatabase();
    const track = await addTrack("Kept");

    expect(() => setTracksLiked({ liked: true, trackIds: [track.id, 999_999] })).toThrow(
      "Track does not exist",
    );
    expect(libraryTracks().map((entry) => entry.likedAt)).toEqual([null]);
  });
});

function playlistImage(id: string) {
  return { data: Buffer.from(id), id, mediaType: "image/png" as const };
}

async function addTrack(title: string) {
  const folder = await createTemporaryFolder("lume-playlist-track-");
  await writeFile(join(folder, `${title}.mp3`), "audio");
  const source = await saveSource(folder);
  await scanWith(source.id, await scanAudioFiles(folder));
  const track = libraryTracks().find((track) => track.title === title);

  if (track) return track;
  throw new Error(`Expected ${title} to be stored`);
}
