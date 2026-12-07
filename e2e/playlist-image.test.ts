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
import { launchLume, openDatabase } from "./launch";

const trackArtwork = createSolidPng([240, 128, 112]);

const trackArtworkUrl = `lume://app/artwork/${createHash("sha256").update(trackArtwork).digest("hex")}`;

async function createProfile(playlistImage: Buffer | null) {
  const profile = await createTemporaryFolder("lume-electron-playlist-image-");
  const music = join(profile, "music");
  await mkdir(music);
  await writeFile(
    join(music, "coral.mp3"),
    createId3Tag([createTextFrame("TIT2", "coral"), createPictureFrame(trackArtwork)]),
  );

  await openDatabase(profile);
  await scanSource((await saveSource(music)).id);

  if (playlistImage) {
    createPlaylist({
      description: "Old notes",
      image: {
        data: playlistImage,
        id: createHash("sha256").update(playlistImage).digest("hex"),
        mediaType: "image/png",
      },
      title: "Mix",
      trackIds: [1],
    });
  }

  closeDatabase();

  return profile;
}

async function chooseImage(
  window: Page,
  opener: Locator,
  file: Parameters<Locator["setInputFiles"]>[0],
) {
  const fileChooser = window.waitForEvent("filechooser");
  await opener.click();
  await (await fileChooser).setFiles(file);
}

async function shownCover(surface: Locator) {
  await surface.locator("[data-slot=playlist-cover]").waitFor();

  return surface
    .locator("img[data-slot=playlist-cover], [data-slot=playlist-cover] img")
    .evaluateAll((images: { complete: boolean; naturalWidth: number; src: string }[]) =>
      images.map(({ complete, naturalWidth, src }) =>
        complete && naturalWidth > 0 ? src : `not loaded: ${src}`,
      ),
    );
}

function header(window: Page) {
  return window.getByRole("main").locator("header");
}

it("creates a playlist with its own image and keeps it after a relaunch", async () => {
  const profile = await createProfile(null);
  const application = await launchLume(profile);
  const window = await application.firstWindow();
  const creation = window.getByRole("dialog", { name: "New playlist" });

  await window.getByRole("button", { name: "Create playlist" }).click();
  await chooseImage(window, creation.getByRole("button", { name: "Add image" }), {
    buffer: createSolidPng([20, 90, 200], { height: 800, width: 1000 }),
    mimeType: "image/png",
    name: "cover.png",
  });
  await expect.poll(() => shownCover(creation)).toEqual([expect.stringMatching(/^blob:/)]);

  await creation.getByRole("textbox", { name: "Title" }).fill("Road trip");
  await window.keyboard.press("Enter");
  await window.getByRole("heading", { exact: true, name: "Road trip" }).waitFor();
  await expect
    .poll(() => shownCover(header(window)))
    .toEqual([expect.stringMatching(/^lume:\/\/app\/artwork\/[0-9a-f]{64}$/)]);
  const [imageUrl] = await shownCover(header(window));

  await application.close();
  const relaunched = await (await launchLume(profile)).firstWindow();
  await relaunched.getByRole("link", { name: "Road trip" }).click();
  await relaunched.getByRole("heading", { exact: true, name: "Road trip" }).waitFor();
  await expect.poll(() => shownCover(header(relaunched))).toEqual([imageUrl]);
});

it("shows main's error and keeps the dialog open when the chosen file is not an image", async () => {
  const window = await (await launchLume(await createProfile(null))).firstWindow();
  const creation = window.getByRole("dialog", { name: "New playlist" });

  await window.getByRole("button", { name: "Create playlist" }).click();
  await chooseImage(window, creation.getByRole("button", { name: "Add image" }), {
    buffer: Buffer.from("not an image"),
    mimeType: "image/png",
    name: "cover.png",
  });
  await creation.getByRole("textbox", { name: "Title" }).fill("Broken");
  await window.keyboard.press("Enter");

  await creation.getByText(/Choose a PNG or JPEG image\./).waitFor();
  expect(await window.getByRole("link", { name: "Broken" }).count()).toBe(0);
});

it("edits a playlist's title and removes its image, going back to the track mosaic", async () => {
  const image = createSolidPng([20, 90, 200], { height: 40, width: 40 });
  const imageUrl = `lume://app/artwork/${createHash("sha256").update(image).digest("hex")}`;
  const window = await (await launchLume(await createProfile(image))).firstWindow();
  const editing = window.getByRole("dialog", { name: "Edit playlist" });

  await window.getByRole("link", { name: "Mix" }).click();
  await expect.poll(() => shownCover(header(window))).toEqual([imageUrl]);
  await window.getByRole("grid", { name: "Mix" }).getByRole("row", { name: /coral/ }).dblclick();
  await window.getByRole("button", { name: "Open right sidebar" }).click();
  const queue = window.locator("#right-sidebar");
  await queue.getByText("Next from Mix", { exact: true }).waitFor();

  await header(window).getByRole("button", { name: "More options for Mix" }).click();
  await window.getByRole("menuitem", { name: "Edit details…" }).click();
  expect(await editing.getByRole("textbox", { name: "Title" }).inputValue()).toBe("Mix");
  expect(await editing.getByRole("textbox", { name: "Description" }).inputValue()).toBe(
    "Old notes",
  );
  await expect.poll(() => shownCover(editing)).toEqual([imageUrl]);

  await editing.getByRole("button", { name: "Change image" }).click();
  await window.getByRole("menuitem", { name: "Remove image" }).click();
  await expect.poll(() => shownCover(editing)).toEqual([trackArtworkUrl]);

  await editing.getByRole("textbox", { name: "Title" }).fill("Night mix");
  await editing.getByRole("button", { name: "Save" }).click();
  await editing.waitFor({ state: "detached" });

  await window.getByRole("heading", { exact: true, name: "Night mix" }).waitFor();
  await expect.poll(() => shownCover(header(window))).toEqual([trackArtworkUrl]);
  await window.getByRole("link", { name: "Night mix" }).waitFor();
  await queue.getByText("Next from Night mix", { exact: true }).waitFor();
  await header(window)
    .getByRole("button", { name: "More options for Night mix" })
    .and(window.locator(":focus"))
    .waitFor();
});

it("creates one playlist when Enter is pressed twice with an image chosen", async () => {
  const window = await (await launchLume(await createProfile(null))).firstWindow();
  const creation = window.getByRole("dialog", { name: "New playlist" });

  await window.getByRole("button", { name: "Create playlist" }).click();
  await chooseImage(window, creation.getByRole("button", { name: "Add image" }), {
    buffer: createSolidPng([20, 90, 200], { height: 3000, width: 3000 }),
    mimeType: "image/png",
    name: "cover.png",
  });
  await creation.getByRole("textbox", { name: "Title" }).fill("Twice");
  await window.keyboard.press("Enter");
  await window.keyboard.press("Enter");

  await window.getByRole("heading", { exact: true, name: "Twice" }).waitFor();
  await window.waitForTimeout(1000);
  expect(await window.getByRole("link", { name: "Twice" }).count()).toBe(1);
});
