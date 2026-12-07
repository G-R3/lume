import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Locator, Page } from "playwright";
import { expect, it } from "vite-plus/test";
import { closeDatabase } from "../electron/database";
import { saveSource, scanSource } from "../electron/library";
import { createPlaylist } from "../electron/playlists";
import { createId3Tag, createPictureFrame, createTextFrame } from "../tests/helpers/id3-tag";
import { createSolidPng } from "../tests/helpers/solid-png";
import { createTemporaryFolder } from "../tests/helpers/temp-folder";
import { createWaveAudio } from "../tests/helpers/wave-audio";
import { launchLume, openDatabase } from "./launch";

const colors = {
  coral: [240, 128, 112],
  lime: [176, 208, 96],
  plum: [160, 112, 192],
  sand: [224, 200, 152],
  sky: [128, 184, 240],
} as const;

const pngs = Object.fromEntries(
  Object.entries(colors).map(([title, color]) => [title, createSolidPng(color)]),
);

function artworkUrl(title: string) {
  return `lume://app/artwork/${createHash("sha256").update(pngs[title]).digest("hex")}`;
}

async function launchWithArtwork() {
  const profile = await createTemporaryFolder("lume-electron-cover-");
  const music = join(profile, "music");
  await mkdir(music);
  await Promise.all([
    ...Object.entries(pngs).map(([title, png]) =>
      writeFile(
        join(music, `${title}.mp3`),
        createId3Tag([createTextFrame("TIT2", title), createPictureFrame(png)]),
      ),
    ),
    writeFile(join(music, "plain.wav"), createWaveAudio(5)),
  ]);

  await openDatabase(profile);
  await scanSource((await saveSource(music)).id);
  createPlaylist({ description: null, image: null, title: "Mix", trackIds: [] });
  closeDatabase();

  return (await launchLume(profile)).firstWindow();
}

function rowIn(window: Page, grid: string, title: string) {
  return window
    .getByRole("grid", { name: grid })
    .getByRole("row", { name: new RegExp(`\\b${title}\\b`) });
}

async function shownArtwork(surface: Locator) {
  const cover = surface.locator("[data-slot=playlist-cover]");
  await cover.waitFor();

  return cover
    .locator("img")
    .evaluateAll((images: { complete: boolean; naturalWidth: number; src: string }[]) =>
      images.map(({ complete, naturalWidth, src }) =>
        complete && naturalWidth > 0 ? src : `not loaded: ${src}`,
      ),
    );
}

async function addToMix(window: Page, title: string) {
  await window.getByRole("link", { name: /^Tracks/ }).click();
  await rowIn(window, "Tracks", title).click();
  await window.keyboard.press("Meta+Shift+p");
  await window.getByRole("searchbox", { name: "Find a playlist" }).fill("Mix");
  await window.keyboard.press("Enter");
  await window.getByRole("menu", { name: "Add to playlist" }).waitFor({ state: "detached" });
}

async function openMix(window: Page) {
  await window.getByRole("link", { name: "Mix" }).click();
  await window.getByRole("heading", { exact: true, name: "Mix" }).waitFor();
}

it("builds the playlist cover from the artwork of its tracks as they come and go", async () => {
  const window = await launchWithArtwork();
  const cover = window.getByRole("main");

  await openMix(window);
  expect(await shownArtwork(cover)).toEqual([]);

  await addToMix(window, "coral");
  await addToMix(window, "plain");
  await openMix(window);
  await expect.poll(() => shownArtwork(cover)).toEqual([artworkUrl("coral")]);

  await addToMix(window, "sky");
  await openMix(window);
  await expect.poll(() => shownArtwork(cover)).toEqual([artworkUrl("coral"), artworkUrl("sky")]);

  for (const title of ["lime", "plum", "sand"]) await addToMix(window, title);
  await openMix(window);
  await expect
    .poll(() => shownArtwork(cover))
    .toEqual(["coral", "sky", "lime", "plum"].map(artworkUrl));

  await rowIn(window, "Mix", "coral").click({ button: "right" });
  await window.getByRole("menuitem", { name: "Remove from Mix" }).click();
  await expect
    .poll(() => shownArtwork(cover))
    .toEqual(["sky", "lime", "plum", "sand"].map(artworkUrl));
});

it("shows the selected tracks' artwork on the new playlist dialog", async () => {
  const window = await launchWithArtwork();
  const creation = window.getByRole("dialog", { name: /^New playlist/ });

  await window.getByRole("button", { name: "Create playlist" }).click();
  await creation.waitFor();
  expect(await shownArtwork(creation)).toEqual([]);
  await window.keyboard.press("Escape");
  await creation.waitFor({ state: "detached" });

  await rowIn(window, "Tracks", "coral").click();
  await rowIn(window, "Tracks", "plain").click({ modifiers: ["Meta"] });
  await rowIn(window, "Tracks", "sky").click({ modifiers: ["Meta"] });
  await rowIn(window, "Tracks", "lime").click({ modifiers: ["Meta"] });
  await window.keyboard.press("Meta+Shift+p");
  await window.getByRole("option", { name: "New playlist…" }).click();
  await creation.getByText("New playlist from 4 tracks").waitFor();
  await expect
    .poll(async () => (await shownArtwork(creation)).toSorted())
    .toEqual(["coral", "sky", "lime"].map(artworkUrl).toSorted());
});
