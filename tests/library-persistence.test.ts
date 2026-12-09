import { mkdir, rename, rm, writeFile } from "node:fs/promises";
import { openTestDatabase } from "./helpers/database";
import { getActiveSource, libraryTracks, readLibrary, scanWith } from "./helpers/library";
import { createTemporaryFolder } from "./helpers/temp-folder";
import { basename, dirname, join } from "node:path";
import { describe, expect, it } from "vite-plus/test";
import { closeDatabase } from "../electron/database";
import {
  disableSource,
  enableSource,
  forgetSource,
  getArtworkData,
  getExistingTrackPath,
  getSources,
  getTrackFile,
  getTrackPath,
  saveSource,
  scanSource,
  setTracksLiked,
} from "../electron/library";
import { createPlaylist, getPlaylist } from "../electron/playlists";
import {
  scanAudioFiles,
  TRACK_METADATA_VERSION,
  type ScannedTrack,
} from "../electron/library-files";
import { getArtworkUrl } from "@shared/app-urls";

describe("library source persistence", () => {
  it("reuses a source ID after the database is reopened", async () => {
    const folder = await createTemporaryFolder("lume-source-");
    const databaseFolder = await createTemporaryFolder("lume-database-");
    const databasePath = join(databaseFolder, "nested", "library.sqlite");
    await openTestDatabase(databasePath);
    const source = await saveSource(folder);
    closeDatabase();

    await openTestDatabase(databasePath);
    expect(getSources()).toEqual([
      { displayPath: source.path, id: source.id, path: source.path, status: { kind: "unscanned" } },
    ]);
    await expect(saveSource(folder)).resolves.toEqual(source);
  });

  it("shows a source inside the home folder with a home-relative path", async () => {
    await openTestDatabase();
    const folder = await createTemporaryFolder("lume-source-");
    const source = await saveSource(folder);

    expect(getSources(dirname(source.path))).toMatchObject([
      { displayPath: `~/${basename(source.path)}`, path: source.path },
    ]);
  });

  it("rejects nested and containing source folders", async () => {
    await openTestDatabase();
    const parent = await createTemporaryFolder("lume-source-");
    const child = join(parent, "album");
    await mkdir(child);
    await saveSource(parent);

    await expect(saveSource(child)).rejects.toThrow("overlaps");

    const otherParent = await createTemporaryFolder("lume-source-");
    const otherChild = join(otherParent, "music");
    await mkdir(otherChild);
    await saveSource(otherChild);

    await expect(saveSource(otherParent)).rejects.toThrow("overlaps");
  });

  it("plays a re-enabled folder's tracks before it is scanned again", async () => {
    const database = await openTestDatabase();
    const folder = await createTemporaryFolder("lume-source-");
    await writeFile(join(folder, "song.mp3"), "");
    const source = await saveSource(folder);
    await scanWith(source.id, await scanAudioFiles(folder));
    expect(getActiveSource(source.id).status).toMatchObject({ kind: "scanned", trackCount: 1 });

    const storedTracks = () =>
      database.$client.prepare("SELECT id, missing_since, updated_at FROM tracks").all();

    const tracksBefore = storedTracks();

    disableSource(source.id);
    expect(getActiveSource(source.id).status).toEqual({ kind: "off" });
    expect(libraryTracks().map((track) => track.unavailableReason)).toEqual(["source-off"]);
    expect(await scanWith(source.id, await scanAudioFiles(folder))).toEqual({
      kind: "dropped",
      reason: "not-enabled",
    });
    expect(storedTracks()).toEqual(tracksBefore);

    void enableSource(source.id, () => new Promise<never>(() => {}));
    expect(getActiveSource(source.id).status).toMatchObject({ kind: "scanned", trackCount: 1 });
    expect(libraryTracks().map((track) => track.available)).toEqual([true]);
    expect(storedTracks()).toEqual(tracksBefore);

    expect(
      await scanSource(source.id, (_path, metadata) => scanAudioFiles(folder, metadata)),
    ).toEqual({ kind: "committed" });
  });

  it("restores forgotten sources with the same track IDs", async () => {
    const database = await openTestDatabase();
    expect(readLibrary().kind).toBe("first-run");
    const folder = await createTemporaryFolder("lume-source-");
    await writeFile(join(folder, "song.mp3"), "");
    const source = await saveSource(folder);
    await scanWith(source.id, await scanAudioFiles(folder));
    const trackId = database.$client.prepare("SELECT id FROM tracks").get()?.id;

    forgetSource(source.id);
    expect(getSources()).toEqual([]);
    expect(readLibrary().kind).toBe("library");
    expect(libraryTracks()).toMatchObject([
      { available: false, id: trackId, unavailableReason: "source-forgotten" },
    ]);

    await expect(saveSource(folder)).resolves.toEqual(source);
    expect(getActiveSource(source.id).status).toMatchObject({ kind: "scanned", trackCount: 1 });
    expect(libraryTracks()).toMatchObject([{ available: true, id: trackId }]);
  });

  it("keeps a folder's last scan outcome while it is off", async () => {
    await openTestDatabase();
    const source = await saveSource(await createTemporaryFolder("lume-source-"));
    await scanSource(source.id, async () => {
      throw Object.assign(new Error("EACCES: permission denied"), { code: "EACCES" });
    });
    const failed = getActiveSource(source.id).status;
    expect(failed).toEqual({
      errorMessage: "EACCES: permission denied",
      kind: "permission",
      lastScannedAt: null,
    });

    disableSource(source.id);
    expect(getActiveSource(source.id).status).toEqual({ kind: "off" });

    const rescan = enableSource(source.id);
    expect(getActiveSource(source.id).status).toEqual(failed);
    await rescan;
  });

  it("moves preserved tracks when a new source replaces a forgotten overlap", async () => {
    const database = await openTestDatabase();
    const parent = await createTemporaryFolder("lume-source-");
    const child = join(parent, "album");
    await mkdir(child);
    await writeFile(join(child, "song.mp3"), "");
    const childSource = await saveSource(child);
    await scanWith(childSource.id, await scanAudioFiles(child));
    const trackId = database.$client.prepare("SELECT id FROM tracks").get()?.id;
    database.$client.exec("INSERT INTO track_state (track_id, liked_at) SELECT id, 1 FROM tracks");
    forgetSource(childSource.id);

    const parentSource = await saveSource(parent);
    await scanWith(parentSource.id, await scanAudioFiles(parent));

    expect(database.$client.prepare("SELECT id, source_id FROM tracks").get()).toEqual({
      id: trackId,
      source_id: parentSource.id,
    });
    expect(libraryTracks()).toMatchObject([{ id: trackId, unavailableReason: null }]);
    expect(database.$client.prepare("SELECT track_id, liked_at FROM track_state").get()).toEqual({
      liked_at: 1,
      track_id: trackId,
    });
  });
});

describe("onboarding", () => {
  it("leaves first run once a folder is saved, across restarts", async () => {
    const databasePath = join(await createTemporaryFolder("lume-database-"), "library.sqlite");
    await openTestDatabase(databasePath);
    expect(readLibrary().kind).toBe("first-run");

    await saveSource(await createTemporaryFolder("lume-source-"));
    closeDatabase();
    await openTestDatabase(databasePath);

    expect(readLibrary().kind).toBe("library");
  });

  it("stays in first run when the folder can't be saved", async () => {
    const database = await openTestDatabase();
    const file = join(await createTemporaryFolder("lume-source-"), "song.mp3");
    await writeFile(file, "");

    await expect(saveSource(file)).rejects.toThrow("must be a folder");
    expect(readLibrary().kind).toBe("first-run");

    for (const table of ["library_sources", "app_state"]) {
      database.$client.exec(`
        CREATE TRIGGER reject_write
        BEFORE INSERT ON ${table}
        BEGIN
          SELECT RAISE(ABORT, 'disk full');
        END;
      `);

      await expect(saveSource(await createTemporaryFolder("lume-source-"))).rejects.toThrow(
        "disk full",
      );
      expect(getSources()).toEqual([]);
      expect(readLibrary().kind).toBe("first-run");

      database.$client.exec("DROP TRIGGER reject_write");
    }
  });

  it("keeps the library after every folder is forgotten", async () => {
    await openTestDatabase();
    const source = await saveSource(await createTemporaryFolder("lume-source-"));

    forgetSource(source.id);

    expect(getSources()).toEqual([]);
    expect(readLibrary().kind).toBe("library");
  });
});

describe("track likes", () => {
  it("persists a like and includes it in the library snapshot", async () => {
    await openTestDatabase();
    const folder = await createTemporaryFolder("lume-source-");
    await writeFile(join(folder, "song.mp3"), "");
    const source = await saveSource(folder);
    await scanWith(source.id, await scanAudioFiles(folder));
    const track = libraryTracks()[0];

    if (!track) throw new Error("Expected a scanned track");

    const [liked] = setTracksLiked({ liked: true, trackIds: [track.id] }).likes;

    expect(liked).toEqual({ likedAt: expect.any(Number), trackId: track.id });

    const likedLibrary = readLibrary();

    if (likedLibrary.kind !== "library") throw new Error("Expected a library snapshot");

    expect(likedLibrary.tracks).toMatchObject([{ id: track.id, likedAt: liked.likedAt }]);
    expect(setTracksLiked({ liked: false, trackIds: [track.id] }).likes).toEqual([
      { likedAt: null, trackId: track.id },
    ]);

    const unlikedLibrary = readLibrary();

    if (unlikedLibrary.kind !== "library") throw new Error("Expected a library snapshot");

    expect(unlikedLibrary.tracks).toMatchObject([{ id: track.id, likedAt: null }]);
  });
});

describe("track persistence", () => {
  it("persists extracted metadata and artwork", async () => {
    await openTestDatabase();
    const folder = await createTemporaryFolder("lume-source-");
    const source = await saveSource(folder);

    const artwork = {
      data: Uint8Array.from([1, 2, 3]),
      id: "artwork-id",
      mediaType: "image/png",
    };

    const metadata = {
      album: "Album",
      albumArtists: ["Album artist"],
      artists: ["Artist", "Guest"],
      bitrate: 2_304_000,
      bitsPerSample: 24,
      channelCount: 2,
      codec: "FLAC",
      discNumber: 1,
      discTotal: 2,
      duration: 180,
      format: "FLAC",
      genres: ["Electronic"],
      lossless: true,
      sampleRate: 96_000,
      trackNumber: 1,
      trackTotal: 10,
      year: 2007,
    };

    await scanWith(
      source.id,
      ["first", "second"].map((title) => ({
        ...metadata,
        artwork,
        fileSize: 1,
        kind: "changed" as const,
        modifiedAt: 1,
        path: join(folder, `${title}.flac`),
        title,
      })),
    );

    expect(libraryTracks()[0]).toMatchObject({
      ...metadata,
      artworkUrl: getArtworkUrl(artwork.id),
    });
    expect(getArtworkData(artwork.id)).toEqual({
      data: artwork.data,
      mediaType: artwork.mediaType,
    });
  });

  it("updates every scanned field when a rescan finds changed tags", async () => {
    const database = await openTestDatabase();
    const folder = await createTemporaryFolder("lume-source-");
    const source = await saveSource(folder);
    const path = join(folder, "song.flac");

    await scanWith(source.id, [
      {
        album: "Old album",
        albumArtists: ["Old album artist"],
        artists: ["Old artist"],
        artwork: { data: Uint8Array.from([1]), id: "old-artwork", mediaType: "image/png" },
        bitrate: 128_000,
        bitsPerSample: 16,
        channelCount: 1,
        codec: "MP3",
        discNumber: 1,
        discTotal: 1,
        duration: 100,
        fileSize: 10,
        format: "MP3",
        genres: ["Old genre"],
        kind: "changed",
        lossless: false,
        modifiedAt: 20,
        path,
        sampleRate: 44_100,
        title: "Old title",
        trackNumber: 1,
        trackTotal: 2,
        year: 1999,
      },
    ]);
    const [original] = libraryTracks();

    const rescanned = {
      album: "New album",
      albumArtists: ["New album artist"],
      artists: ["New artist", "Guest"],
      artwork: { data: Uint8Array.from([2]), id: "new-artwork", mediaType: "image/jpeg" },
      bitrate: 2_304_000,
      bitsPerSample: 24,
      channelCount: 2,
      codec: "FLAC",
      discNumber: 2,
      discTotal: 3,
      duration: 200,
      fileSize: 11,
      format: "FLAC",
      genres: ["New genre"],
      kind: "changed",
      lossless: true,
      modifiedAt: 21,
      path,
      sampleRate: 96_000,
      title: "New title",
      trackNumber: 4,
      trackTotal: 9,
      year: 2024,
    } satisfies ScannedTrack;

    await scanWith(source.id, [rescanned]);

    const { artwork, fileSize, kind: _kind, modifiedAt, path: _path, ...metadata } = rescanned;
    expect(libraryTracks()).toStrictEqual([
      {
        ...original,
        ...metadata,
        artworkUrl: getArtworkUrl(artwork.id),
      },
    ]);
    expect(
      database.$client
        .prepare("SELECT file_size, modified_at, metadata_version FROM tracks WHERE path = ?")
        .get(path),
    ).toEqual({
      file_size: fileSize,
      metadata_version: TRACK_METADATA_VERSION,
      modified_at: modifiedAt,
    });
  });

  it("reads where a track's file lives and finds it gone once deleted", async () => {
    await openTestDatabase();
    const folder = await createTemporaryFolder("lume-source-");
    const trackPath = join(folder, "song.mp3");
    await writeFile(trackPath, "twelve bytes");
    const source = await saveSource(folder);
    await scanWith(source.id, await scanAudioFiles(folder));
    const track = libraryTracks()[0];

    if (!track) throw new Error("Expected the scanned track to be stored");

    expect(getTrackFile(track.id, dirname(folder))).toEqual({
      displayPath: `~/${basename(folder)}/song.mp3`,
      size: 12,
    });
    expect(getTrackFile(track.id, join(folder, "elsewhere"))?.displayPath).toBe(trackPath);
    expect(getTrackFile(999_999)).toBeNull();
    await expect(getExistingTrackPath(track.id)).resolves.toBe(trackPath);

    await rm(trackPath);

    await expect(getExistingTrackPath(track.id)).resolves.toBeNull();
  });

  it("keeps the same track ID when the same path is scanned again", async () => {
    const database = await openTestDatabase();
    const folder = await createTemporaryFolder("lume-source-");
    const trackPath = join(folder, "song.mp3");
    await writeFile(trackPath, "");
    const source = await saveSource(folder);
    await scanWith(source.id, await scanAudioFiles(folder));
    const initialTrack = libraryTracks()[0];

    if (!initialTrack) throw new Error("Expected the scanned track to be stored");

    expect(getTrackPath(initialTrack.id)).toBe(trackPath);
    expect(getTrackPath(999_999)).toBeNull();

    await writeFile(trackPath, "changed");
    await scanWith(source.id, await scanAudioFiles(folder));

    expect(
      database.$client
        .prepare("SELECT id, path, file_size FROM tracks WHERE source_id = ?")
        .get(source.id),
    ).toEqual({
      file_size: 7,
      id: initialTrack.id,
      path: trackPath,
    });
    expect(database.$client.prepare("SELECT COUNT(*) AS count FROM tracks").get()).toEqual({
      count: 1,
    });
  });

  it("gives copied and differently encoded files independent IDs", async () => {
    const database = await openTestDatabase();
    const folder = await createTemporaryFolder("lume-source-");
    await Promise.all([
      writeFile(join(folder, "song.mp3"), ""),
      writeFile(join(folder, "song copy.mp3"), ""),
      writeFile(join(folder, "song.flac"), ""),
    ]);
    const source = await saveSource(folder);
    await scanWith(source.id, await scanAudioFiles(folder));

    const tracks = database.$client
      .prepare("SELECT id, path FROM tracks WHERE source_id = ? ORDER BY path")
      .all(source.id);

    expect(tracks).toHaveLength(3);
    expect(new Set(tracks.map((track) => track.id)).size).toBe(3);
  });

  it("restores a missing track and its playlist entry with the same IDs", async () => {
    const database = await openTestDatabase();
    const folder = await createTemporaryFolder("lume-source-");
    const trackPath = join(folder, "song.mp3");
    await writeFile(trackPath, "original");
    const source = await saveSource(folder);
    await scanWith(source.id, await scanAudioFiles(folder));
    const track = libraryTracks()[0];

    if (!track) throw new Error("Expected the scan to create a track");

    const playlist = createPlaylist({
      description: null,
      image: null,
      title: "Keepers",
      trackIds: [track.id],
    });

    await rm(trackPath);
    await scanWith(source.id, await scanAudioFiles(folder));
    expect(libraryTracks()).toMatchObject([
      { available: false, id: track.id, title: "song", unavailableReason: "file-missing" },
    ]);
    expect(getPlaylist(playlist.id).playlist?.tracks).toEqual(playlist.tracks);

    await writeFile(trackPath, "restored");
    await scanWith(source.id, await scanAudioFiles(folder));
    expect(database.$client.prepare("SELECT id, file_size FROM tracks").get()).toEqual({
      file_size: 8,
      id: track.id,
    });
    expect(libraryTracks()).toMatchObject([
      {
        available: true,
        duration: null,
        format: "MP3",
        id: track.id,
        title: "song",
      },
    ]);
    expect(getTrackPath(track.id)).toBe(trackPath);
    expect(getPlaylist(playlist.id).playlist?.tracks).toEqual(playlist.tracks);
  });

  it("creates a new track after a file is renamed", async () => {
    const database = await openTestDatabase();
    const folder = await createTemporaryFolder("lume-source-");
    const originalPath = join(folder, "before.mp3");
    await writeFile(originalPath, "");
    const source = await saveSource(folder);
    await scanWith(source.id, await scanAudioFiles(folder));
    const originalTrack = database.$client.prepare("SELECT id FROM tracks").get();

    if (!originalTrack) throw new Error("Expected the initial scan to store the track");

    const originalId = originalTrack.id;

    await rename(originalPath, join(folder, "after.mp3"));
    await scanWith(source.id, await scanAudioFiles(folder));

    const tracks = libraryTracks().map(({ id, title, unavailableReason }) => ({
      id,
      title,
      unavailableReason,
    }));

    expect(tracks).toEqual([
      { id: expect.any(Number), title: "after", unavailableReason: null },
      { id: originalId, title: "before", unavailableReason: "file-missing" },
    ]);
    expect(tracks[0]?.id).not.toBe(originalId);
  });
});
