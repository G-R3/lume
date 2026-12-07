import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { createSolidPng } from "../tests/helpers/solid-png";
import { PLAYLIST_IMAGE_MAX_BYTES } from "./playlist-image";

type ParsedImage =
  | { id: string; mediaType: string; size: { height: number; width: number } }
  | { error: string };

const inputs = new Map([
  ["alpha png", createSolidPng([255, 0, 0, 128], { height: 20, width: 30 })],
  ["large png", createSolidPng([10, 200, 90], { height: 900, width: 1200 })],
  ["oversize", Buffer.alloc(PLAYLIST_IMAGE_MAX_BYTES + 1)],
  ["small jpeg", await readFile(join(import.meta.dirname, "../tests/fixtures/cover.jpg"))],
  ["tall png", createSolidPng([10, 200, 90], { height: 1500, width: 300 })],
  ["text", Buffer.from("not an image")],
]);

const parsed = new Map<string, ParsedImage>();

beforeAll(async () => {
  const folder = await mkdtemp(join(tmpdir(), "lume-playlist-image-"));
  afterAll(() => rm(folder, { force: true, recursive: true }));
  const inputPath = join(folder, "inputs.json");
  const outputPath = join(folder, "outputs.json");

  await writeFile(
    inputPath,
    JSON.stringify([...inputs.values()].map((bytes) => bytes.toString("base64"))),
  );

  const { ELECTRON_RUN_AS_NODE: _runAsNode, ...environment } = process.env;
  // SAFETY: outside Electron, the electron package exports the path to its binary.
  const electronPath = createRequire(import.meta.url)("electron") as string;

  await promisify(execFile)(
    electronPath,
    [
      join(import.meta.dirname, "../tests/helpers/playlist-image-runner.cjs"),
      inputPath,
      outputPath,
    ],
    { env: environment },
  );

  const results: ParsedImage[] = JSON.parse(await readFile(outputPath, "utf8"));
  [...inputs.keys()].forEach((name, index) => parsed.set(name, results[index]));
}, 30_000);

describe("parsePlaylistImage", () => {
  it("rejects bytes that are not an image", () => {
    expect(parsed.get("text")).toEqual({ error: "Choose a PNG or JPEG image." });
  });

  it("rejects images over the size cap", () => {
    expect(parsed.get("oversize")).toEqual({ error: "Choose an image smaller than 20 MB." });
  });

  it("shrinks a large image so its long edge is 600px", () => {
    expect(parsed.get("large png")).toMatchObject({
      mediaType: "image/jpeg",
      size: { height: 450, width: 600 },
    });
    expect(parsed.get("tall png")).toMatchObject({ size: { height: 600, width: 120 } });
  });

  it("keeps a small image at its size", () => {
    expect(parsed.get("small jpeg")).toMatchObject({
      mediaType: "image/jpeg",
      size: { height: 32, width: 48 },
    });
  });

  it("keeps a transparent image as PNG", () => {
    expect(parsed.get("alpha png")).toMatchObject({
      mediaType: "image/png",
      size: { height: 20, width: 30 },
    });
  });

  it("gives different images different content ids", () => {
    const ids = ["alpha png", "large png", "small jpeg"].map((name) => {
      const image = parsed.get(name);

      return image && "id" in image ? image.id : null;
    });

    expect(new Set(ids).size).toBe(3);
    expect(ids.every((id) => id !== null && /^[0-9a-f]{64}$/.test(id))).toBe(true);
  });
});
