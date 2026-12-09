import type { Locator, Page } from "playwright";
import { expect, it } from "vite-plus/test";
import { launchWithLibrary } from "./launch";

const letters = ["alpha", "bravo", "charlie"];

function picker(window: Page) {
  const search = window.getByRole("searchbox", { name: "Find a playlist" });

  const highlighted = async () => {
    const id = await search.getAttribute("aria-activedescendant");

    return id === null ? null : window.locator(`[id="${id}"]`).textContent();
  };

  const items = async () => {
    const rows = await window.getByRole("menu", { name: "Playlists" }).getByRole("menuitem").all();

    const placed = await Promise.all(
      rows.map(async (row) => ({ text: await row.textContent(), y: (await row.boundingBox())?.y })),
    );

    return placed.sort((a, b) => (a.y ?? 0) - (b.y ?? 0)).map((row) => row.text);
  };

  return { highlighted, items, search };
}

async function isFocused(locator: Locator) {
  return (await locator.and(locator.page().locator(":focus")).count()) === 1;
}

function rowIn(window: Page, grid: string, title: string) {
  return window
    .getByRole("grid", { name: grid })
    .getByRole("row", { name: new RegExp(`\\b${title}\\b`) });
}

async function playlistTitles(window: Page, playlist: string) {
  await window.getByRole("link", { name: playlist }).click();

  const grid = window.getByRole("grid", { name: playlist });

  await grid.waitFor();

  return grid.locator("tr[data-entry-id] td:nth-child(2) p:first-child").allTextContents();
}

it("adds a track from its menu by searching for a playlist and pressing Enter", async () => {
  const window = await launchWithLibrary("lume-electron-submenu-add-", letters, {
    "Night Drive": [],
    "Road Trip": [],
    "Sunday Morning": [],
  });

  const { highlighted, items, search } = picker(window);

  await rowIn(window, "Tracks", "bravo").click({ button: "right" });
  await window.getByRole("menuitem", { name: /^Add to playlist/ }).click();
  await expect.poll(() => isFocused(search)).toBe(true);
  expect(await items()).toEqual(["New playlist…", "Night Drive0", "Road Trip0", "Sunday Morning0"]);
  expect(await highlighted()).toBeNull();

  await window.keyboard.type("zz");
  expect(await items()).toEqual(["New playlist…"]);
  expect(await highlighted()).toBe("New playlist…");

  await search.fill("");
  await window.keyboard.type("RIV");
  expect(await items()).toEqual(["New playlist…", "Night Drive0"]);
  expect(await highlighted()).toBe("Night Drive0");

  await search.fill("");
  await window.keyboard.type("r");
  expect(await items()).toEqual(["New playlist…", "Road Trip0", "Night Drive0", "Sunday Morning0"]);
  expect(await highlighted()).toBe("Road Trip0");
  await window.keyboard.press("ArrowUp");
  expect(await highlighted()).toBe("New playlist…");
  await window.keyboard.press("ArrowDown");
  await window.keyboard.press("ArrowDown");
  expect(await highlighted()).toBe("Night Drive0");
  await window.keyboard.press("ArrowUp");
  expect(await highlighted()).toBe("Road Trip0");
  await window.keyboard.press("Enter");

  await window.getByText("Added to Road Trip").waitFor();
  await window.getByRole("menu").waitFor({ state: "detached" });
  expect(await playlistTitles(window, "Road Trip")).toEqual(["bravo"]);
});

it("closes only the playlist submenu on Escape", async () => {
  const window = await launchWithLibrary("lume-electron-submenu-escape-", letters, { Mix: [] });
  const { items, search } = picker(window);
  const addToPlaylist = window.getByRole("menuitem", { name: /^Add to playlist/ });

  await rowIn(window, "Tracks", "bravo").click({ button: "right" });
  await addToPlaylist.click();
  await search.waitFor();
  await window.keyboard.type("zz");
  await window.keyboard.press("Escape");

  await search.waitFor({ state: "detached" });
  expect(await addToPlaylist.isVisible()).toBe(true);

  await addToPlaylist.click();
  await search.waitFor();
  expect(await search.inputValue()).toBe("");
  expect(await items()).toEqual(["New playlist…", "Mix0"]);
});

it("opens the playlist submenu when Add to playlist is clicked without moving the pointer", async () => {
  const window = await launchWithLibrary("lume-electron-submenu-still-", letters, { Mix: [] });
  const { search } = picker(window);
  const moreOptions = window.getByRole("button", { name: "More options for bravo" });
  const addToPlaylist = window.getByRole("menuitem", { name: /^Add to playlist/ });

  await moreOptions.click();
  const box = await addToPlaylist.boundingBox();
  await window.keyboard.press("Escape");
  await addToPlaylist.waitFor({ state: "detached" });

  if (!box) throw new Error("Add to playlist has no box");

  await window.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await moreOptions.focus();
  await window.keyboard.press("Enter");
  await addToPlaylist.waitFor();
  await window.mouse.down();
  await window.mouse.up();

  await search.waitFor({ timeout: 2_000 });
});

it("adds the selection from the command menu opened with ⇧⌘P", async () => {
  const window = await launchWithLibrary("lume-electron-selection-add-", letters, {
    Mix: [],
    Road: [],
  });

  const search = window.getByRole("combobox", { name: "Add to playlist" });

  await rowIn(window, "Tracks", "alpha").click();
  await rowIn(window, "Tracks", "charlie").click({ modifiers: ["Shift"] });
  await window.getByRole("heading", { name: "3 tracks" }).waitFor();
  await window.keyboard.press("Meta+Shift+p");
  await expect.poll(() => isFocused(search)).toBe(true);
  await window.keyboard.type("mix");
  await window.keyboard.press("Enter");

  await window.getByText("Added 3 tracks to Mix").waitFor();
  expect(await playlistTitles(window, "Mix")).toEqual(["alpha", "bravo", "charlie"]);
});

it("asks about tracks already in the picked playlist", async () => {
  const window = await launchWithLibrary("lume-electron-selection-duplicates-", letters, {
    Mix: ["alpha"],
  });

  const alert = window.getByRole("alertdialog", { name: "Add to Mix?" });

  await rowIn(window, "Tracks", "alpha").click();
  await rowIn(window, "Tracks", "bravo").click({ modifiers: ["Shift"] });
  await window.keyboard.press("Meta+Shift+p");
  await window.keyboard.type("mix");
  await window.keyboard.press("Enter");

  await alert.getByText("1 of 2 tracks is already in Mix.").waitFor();
  await alert.getByRole("button", { name: "Add only new" }).click();
  await window.getByText("Added 1 track to Mix").waitFor();
  expect(await playlistTitles(window, "Mix")).toEqual(["alpha", "bravo"]);
});

it("starts a new playlist with the track from the submenu", async () => {
  const window = await launchWithLibrary("lume-electron-submenu-create-", letters, { Mix: [] });
  const creation = window.getByRole("dialog", { name: /^New playlist/ });
  const { highlighted, items, search } = picker(window);

  await rowIn(window, "Tracks", "bravo").click({ button: "right" });
  await window.getByRole("menuitem", { name: /^Add to playlist/ }).click();
  await expect.poll(() => isFocused(search)).toBe(true);
  await window.keyboard.type("Road");
  expect(await items()).toEqual(["New playlist…"]);
  expect(await highlighted()).toBe("New playlist…");
  await window.keyboard.press("Enter");
  await creation.getByLabel("Title").fill("Road");
  await window.keyboard.press("Enter");

  await creation.waitFor({ state: "detached" });
  expect(await playlistTitles(window, "Road")).toEqual(["bravo"]);
});
