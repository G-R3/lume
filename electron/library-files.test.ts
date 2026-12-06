import { mkdir, writeFile } from "node:fs/promises";
import { createTemporaryFolder } from "../tests/helpers/temp-folder";
import { basename, join } from "node:path";
import { describe, expect, it } from "vite-plus/test";
import { createId3Tag, createPictureFrame, createTextFrame } from "../tests/helpers/id3-tag";
import { createWaveAudio } from "../tests/helpers/wave-audio";
import { classifyFolderReadError, scanAudioFiles } from "./library-files";

describe("scanAudioFiles", () => {
  it("recursively finds supported audio files", async () => {
    const folder = await createTemporaryFolder("lume-library-");
    await mkdir(join(folder, "album"));
    await Promise.all([
      writeFile(join(folder, "song-one.MP3"), ""),
      writeFile(join(folder, "notes.txt"), ""),
      writeFile(join(folder, "album", "song-two.flac"), ""),
      writeFile(join(folder, "album", "cover.jpg"), ""),
    ]);

    await expect(scanAudioFiles(folder)).resolves.toMatchObject([
      {
        album: null,
        albumArtists: [],
        artists: [],
        duration: null,
        fileSize: 0,
        format: "FLAC",
        modifiedAt: expect.any(Number),
        title: "song-two",
        path: join(folder, "album", "song-two.flac"),
      },
      {
        album: null,
        albumArtists: [],
        artists: [],
        duration: null,
        fileSize: 0,
        format: "MP3",
        modifiedAt: expect.any(Number),
        title: "song-one",
        path: join(folder, "song-one.MP3"),
      },
    ]);
  });

  it("finds every supported audio extension", async () => {
    const supported = ["a.aac", "b.flac", "c.m4a", "d.mp3", "e.oga", "f.ogg", "g.opus", "h.wav"];
    const folder = await createTemporaryFolder("lume-library-");

    await Promise.all([...supported, "i.wma"].map((name) => writeFile(join(folder, name), "")));

    const tracks = await scanAudioFiles(folder);

    expect(tracks.map((track) => basename(track.path)).sort()).toEqual(supported);
  });

  it("reads track duration from audio metadata", async () => {
    const folder = await createTemporaryFolder("lume-library-");
    const path = join(folder, "one-second.wav");
    await writeFile(path, createWaveAudio());

    await expect(scanAudioFiles(folder)).resolves.toMatchObject([
      {
        bitrate: 64_000,
        bitsPerSample: 8,
        channelCount: 1,
        codec: "PCM",
        duration: 1,
        fileSize: 8_044,
        format: "WAV",
        modifiedAt: expect.any(Number),
        title: "one-second",
        path,
        sampleRate: 8_000,
      },
    ]);
  });

  it("extracts identity, release, artwork, and position tags", async () => {
    const folder = await createTemporaryFolder("lume-library-");
    const path = join(folder, "fallback-name.mp3");
    await writeFile(
      path,
      createId3Tag([
        createTextFrame("TIT2", "Tagged title"),
        createTextFrame("TPE1", "First artist/Second artist"),
        createTextFrame("TPE2", "Album artist"),
        createTextFrame("TALB", "Tagged album"),
        createTextFrame("TDRC", "2007"),
        createTextFrame("TRCK", "4/11"),
        createTextFrame("TPOS", "2/3"),
        createTextFrame("TCON", "Electronic"),
        createPictureFrame(Uint8Array.from([1, 2, 3, 4])),
      ]),
    );

    await expect(scanAudioFiles(folder)).resolves.toMatchObject([
      {
        album: "Tagged album",
        albumArtists: ["Album artist"],
        artists: ["First artist", "Second artist"],
        artwork: {
          data: Uint8Array.from([1, 2, 3, 4]),
          id: expect.stringMatching(/^[\da-f]{64}$/u),
          mediaType: "image/png",
        },
        discNumber: 2,
        discTotal: 3,
        genres: ["Electronic"],
        title: "Tagged title",
        trackNumber: 4,
        trackTotal: 11,
        year: 2007,
      },
    ]);
  });
});

describe("classifyFolderReadError", () => {
  it("classifies the errors a missing or unreadable folder throws", async () => {
    const folder = await createTemporaryFolder("lume-library-");
    const file = join(folder, "song.mp3");
    await writeFile(file, "");

    const readError = (path: string) =>
      scanAudioFiles(path).then(
        () => new Error(`Expected reading ${path} to fail`),
        (error: Error) => error,
      );

    expect(classifyFolderReadError(await readError(join(folder, "gone")))).toEqual({
      errorMessage: expect.any(String),
      kind: "missing",
    });
    expect(classifyFolderReadError(await readError(file))).toMatchObject({ kind: "missing" });
  });

  it.each([
    { code: "ENOENT", kind: "missing" },
    { code: "ENOTDIR", kind: "missing" },
    { code: "EACCES", kind: "permission" },
    { code: "EPERM", kind: "permission" },
    { code: "EIO", kind: "failed" },
    { code: undefined, kind: "failed" },
  ])("reads $code as $kind", ({ code, kind }) => {
    expect(classifyFolderReadError(Object.assign(new Error("read failed"), { code }))).toEqual({
      errorMessage: "read failed",
      kind,
    });
  });

  it("decides by the error code, not the message", () => {
    expect(classifyFolderReadError(new Error("ENOENT: no such file or directory"))).toEqual({
      errorMessage: "ENOENT: no such file or directory",
      kind: "failed",
    });
  });
});
