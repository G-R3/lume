import type { Locator, Page } from "playwright";
import { expect, it } from "vite-plus/test";
import { launchWithLibrary } from "./launch";

const letters = ["alpha", "bravo", "charlie", "delta"];

function row(window: Page, title: string) {
  return window
    .getByRole("grid", { name: "Tracks" })
    .getByRole("row", { name: new RegExp(`\\b${title}\\b`) });
}

function playlistLink(window: Page, title: string) {
  return window.getByRole("link", { name: title });
}

async function selectedTitles(window: Page) {
  return window
    .getByRole("grid", { name: "Tracks" })
    .locator('tr[aria-selected="true"] td:nth-child(2) p:first-child')
    .allTextContents();
}

async function playlistTitles(window: Page, playlist: string) {
  await playlistLink(window, playlist).click();

  const grid = window.getByRole("grid", { name: playlist });

  await grid.waitFor();

  return grid.locator("tr[data-entry-id] td:nth-child(2) p:first-child").allTextContents();
}

async function pointAt(locator: Locator) {
  const box = await locator.boundingBox();

  if (!box) throw new Error("Element has no box");

  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

async function startDrag(source: Locator) {
  const window = source.page();
  const start = await pointAt(source);

  await window.mouse.move(start.x, start.y);
  await window.mouse.down();
  await window.mouse.move(start.x + 8, start.y + 8, { steps: 4 });

  return start;
}

async function dragOnto(source: Locator, target: Locator) {
  const window = source.page();

  await startDrag(source);

  const end = await pointAt(target);

  await window.mouse.move(end.x, end.y, { steps: 8 });
  await window.mouse.up();
}

async function dropTargets(window: Page) {
  return window.locator("[data-drop-target]").allTextContents();
}

it("adds one unselected track and leaves the selection alone", async () => {
  const window = await launchWithLibrary("lume-electron-drag-one-", letters, {
    "Night Drive": [],
  });

  await row(window, "alpha").click();
  await dragOnto(row(window, "charlie"), playlistLink(window, "Night Drive"));

  await window.getByText("Added to Night Drive").waitFor();
  await expect.poll(() => playlistLink(window, "Night Drive").textContent()).toBe("Night Drive1");
  expect(await selectedTitles(window)).toEqual(["alpha"]);
  expect(await playlistTitles(window, "Night Drive")).toEqual(["charlie"]);
});

it("adds the whole selection in displayed order and keeps it selected", async () => {
  const window = await launchWithLibrary("lume-electron-drag-selection-", letters, {
    "Night Drive": [],
  });

  await row(window, "alpha").click();
  await row(window, "charlie").click({ modifiers: ["Shift"] });
  await window.getByRole("heading", { name: "3 tracks" }).waitFor();
  await dragOnto(row(window, "bravo"), playlistLink(window, "Night Drive"));

  await window.getByText("Added 3 tracks to Night Drive").waitFor();
  await expect.poll(() => playlistLink(window, "Night Drive").textContent()).toBe("Night Drive3");
  expect(await selectedTitles(window)).toEqual(["alpha", "bravo", "charlie"]);
  expect(await playlistTitles(window, "Night Drive")).toEqual(["alpha", "bravo", "charlie"]);
});

it("asks before adding a track that is already in the playlist", async () => {
  const window = await launchWithLibrary("lume-electron-drag-duplicates-", letters, {
    Mix: ["alpha"],
  });

  const alert = window.getByRole("alertdialog", { name: "Add to Mix?" });

  await dragOnto(row(window, "alpha"), playlistLink(window, "Mix"));
  await alert.getByText("alpha is already in Mix.").waitFor();
  await alert.getByRole("button", { name: "Cancel" }).click();
  await alert.waitFor({ state: "detached" });
  expect(await playlistLink(window, "Mix").textContent()).toBe("Mix1");

  await dragOnto(row(window, "alpha"), playlistLink(window, "Mix"));
  await alert.getByRole("button", { name: "Add anyway" }).click();
  await window.getByText("Added to Mix").waitFor();
  expect(await playlistTitles(window, "Mix")).toEqual(["alpha", "alpha"]);
});

it("adds only the new tracks when asked to skip duplicates", async () => {
  const window = await launchWithLibrary("lume-electron-drag-skip-", letters, {
    Mix: ["alpha"],
  });

  const alert = window.getByRole("alertdialog", { name: "Add to Mix?" });

  await row(window, "alpha").click();
  await row(window, "bravo").click({ modifiers: ["Shift"] });
  await window.getByRole("heading", { name: "2 tracks" }).waitFor();
  await dragOnto(row(window, "alpha"), playlistLink(window, "Mix"));
  await alert.getByText("1 of 2 tracks is already in Mix.").waitFor();
  await alert.getByRole("button", { name: "Add only new" }).click();

  await window.getByText("Added 1 track to Mix").waitFor();
  expect(await playlistTitles(window, "Mix")).toEqual(["alpha", "bravo"]);
});

it("marks only the playlist under the pointer as the drop target", async () => {
  const window = await launchWithLibrary("lume-electron-drag-hover-", letters, {
    "Night Drive": [],
    "Road Trip": [],
  });

  const source = await startDrag(row(window, "alpha"));

  expect(await window.locator("[data-slot=track-drag-preview]").textContent()).toBe("alpha");
  expect(await dropTargets(window)).toEqual([]);

  const nightDrive = await pointAt(playlistLink(window, "Night Drive"));

  await window.mouse.move(nightDrive.x, nightDrive.y, { steps: 8 });
  await expect.poll(() => dropTargets(window)).toEqual(["Night Drive0"]);

  const roadTrip = await pointAt(playlistLink(window, "Road Trip"));

  await window.mouse.move(roadTrip.x, roadTrip.y, { steps: 4 });
  await expect.poll(() => dropTargets(window)).toEqual(["Road Trip0"]);

  await window.mouse.move(source.x, source.y, { steps: 8 });
  await expect.poll(() => dropTargets(window)).toEqual([]);

  await window.mouse.move(roadTrip.x, roadTrip.y, { steps: 8 });
  await expect.poll(() => dropTargets(window)).toEqual(["Road Trip0"]);

  await window.mouse.move(source.x, source.y, { steps: 8 });
  await window.mouse.up();
  await window.locator("[data-slot=track-drag-preview]").waitFor({ state: "detached" });
  expect(await dropTargets(window)).toEqual([]);
  expect(await playlistLink(window, "Road Trip").textContent()).toBe("Road Trip0");
});

it("refuses files dragged in from outside the app", async () => {
  const window = await launchWithLibrary("lume-electron-drag-files-", letters, { Mix: [] });

  await playlistLink(window, "Mix").waitFor();

  const accepted = await window.evaluate(`(() => {
    const link = document.querySelector("a[data-playlist-id]");
    const dataTransfer = new DataTransfer();

    dataTransfer.items.add(new File(["audio"], "song.wav", { type: "audio/wav" }));

    return ["dragenter", "dragover"].map(
      (type) => !link.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer })),
    );
  })()`);

  expect(accepted).toEqual([false, false]);
  expect(await dropTargets(window)).toEqual([]);
});
