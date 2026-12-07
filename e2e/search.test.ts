import type { Page } from "playwright";
import { expect, it } from "vite-plus/test";
import { launchWithLibrary } from "./launch";

const letters = ["alpha", "bravo", "charlie", "delta", "echo"];

const playlists = { "Alpha picks": ["alpha", "bravo"] };

function row(window: Page, grid: string, title: string) {
  return window
    .getByRole("grid", { name: grid })
    .getByRole("row", { name: new RegExp(`\\b${title}\\b`) });
}

function heading(window: Page, name: string) {
  return window.getByRole("heading", { exact: true, level: 1, name });
}

function searchPanel(window: Page) {
  const dialog = window.getByRole("dialog", { name: "Search" });

  return {
    dialog,
    field: dialog.getByRole("combobox", { name: "Search tracks, playlists and commands" }),
    group: (name: string) => dialog.getByRole("group", { name }).getByRole("option"),
  };
}

async function queueSnapshot(window: Page) {
  const sidebar = window.getByRole("complementary", { name: "Right sidebar" });

  const upcoming = await sidebar
    .getByRole("heading", { name: /^Next from / })
    .locator("xpath=following::ul[1]")
    .getByRole("button", { name: /^Play .* now$/ })
    .all();

  return {
    source: await sidebar.getByRole("heading", { name: /^Next from / }).textContent(),
    upcoming: await Promise.all(upcoming.map((button) => button.getAttribute("aria-label"))),
  };
}

it("plays a search result now and leaves the queue as it was", async () => {
  const window = await launchWithLibrary("lume-electron-search-play-", letters, playlists);
  const search = searchPanel(window);
  await row(window, "Tracks", "bravo").dblclick();
  await window.getByRole("button", { name: "Pause" }).waitFor();
  await window.getByRole("button", { name: "Open right sidebar" }).click();
  await window.keyboard.press("Escape");
  const queueBefore = await queueSnapshot(window);

  await window.keyboard.press("Meta+k");
  await search.field.waitFor();
  await window.keyboard.type("alpha");

  await expect
    .poll(() => search.group("Play").allTextContents())
    .toEqual([expect.stringContaining("alpha")]);
  expect(await search.group("Go to").allTextContents()).toEqual(["Alpha picksPlaylist"]);

  await window.keyboard.press("Enter");
  await search.dialog.waitFor({ state: "detached" });

  await expect
    .poll(() => window.locator("[data-slot=queue-current]").textContent())
    .toContain("alpha");
  expect(await queueSnapshot(window)).toEqual(queueBefore);
  expect(queueBefore).toEqual({
    source: "Next from All tracks",
    upcoming: ["Play charlie now", "Play delta now", "Play echo now"],
  });
});

it("offers destinations and commands before anything is typed", async () => {
  const window = await launchWithLibrary("lume-electron-search-defaults-", letters, playlists);
  const search = searchPanel(window);
  await heading(window, "Tracks").waitFor();

  await window.keyboard.press("Meta+k");
  await search.field.waitFor();

  expect(await search.group("Go to").allTextContents()).toEqual([
    "Tracks",
    "Liked",
    "Alpha picksPlaylist",
  ]);
  expect(await search.group("Commands").allTextContents()).toEqual([
    expect.stringMatching(/^New playlist/),
    expect.stringMatching(/^Show or hide library/),
    expect.stringMatching(/^Show or hide queue/),
    expect.stringMatching(/^Settings/),
  ]);
  expect(await search.field.getAttribute("aria-activedescendant")).toBe(
    await search.group("Go to").first().getAttribute("id"),
  );

  await window.keyboard.press("ArrowDown");
  await window.keyboard.press("Enter");
  await heading(window, "Liked").waitFor();
  await search.dialog.waitFor({ state: "detached" });

  await window.keyboard.press("Meta+k");
  await search
    .group("Commands")
    .filter({ hasText: /^Settings/ })
    .click();
  const settings = window.getByRole("dialog", { name: "Settings" });
  await settings.waitFor();
  await window.keyboard.press("Escape");
  await settings.waitFor({ state: "detached" });

  await window.keyboard.press("Meta+k");
  await search.field.fill("queue");
  await expect
    .poll(() => search.group("Commands").allTextContents())
    .toEqual([expect.stringMatching(/^Show or hide queue/)]);
  expect(await search.dialog.getByRole("group").count()).toBe(1);
});

it("opens a playlist from search, and Back returns", async () => {
  const window = await launchWithLibrary("lume-electron-search-go-to-", letters, playlists);
  const search = searchPanel(window);
  await heading(window, "Tracks").waitFor();

  await window.keyboard.press("Meta+k");
  await search.field.fill("picks");
  await search.group("Go to").first().waitFor();
  await window.keyboard.press("Enter");

  await heading(window, "Alpha picks").waitFor();
  await window.getByRole("button", { exact: true, name: "Back" }).click();
  await heading(window, "Tracks").waitFor();
});

it("keeps mod+k for the selection's command menu while tracks are selected", async () => {
  const window = await launchWithLibrary("lume-electron-search-selection-", letters);
  await row(window, "Tracks", "alpha").click();
  await row(window, "Tracks", "bravo").click({ modifiers: ["Shift"] });

  await window.keyboard.press("Meta+k");

  await window.getByRole("dialog", { name: "Command menu" }).waitFor();
  expect(await searchPanel(window).dialog.count()).toBe(0);
});

it("searches all tracks from a playlist filter that finds nothing", async () => {
  const window = await launchWithLibrary("lume-electron-search-filter-", letters, playlists);
  const search = searchPanel(window);
  await window.getByRole("link", { name: /^Alpha picks/ }).click();
  await heading(window, "Alpha picks").waitFor();

  await window.getByRole("textbox", { name: "Filter Alpha picks" }).fill("charlie");
  await window.getByText("No tracks in Alpha picks match “charlie”").waitFor();
  await window.getByRole("button", { name: "Search all tracks" }).click();

  await search.dialog.waitFor();
  expect(await search.field.inputValue()).toBe("charlie");
  expect(await search.group("Play").allTextContents()).toEqual([
    expect.stringContaining("charlie"),
  ]);
});

it("lists Search and the selection's actions under mod+k in Shortcuts", async () => {
  const window = await launchWithLibrary("lume-electron-search-shortcuts-", letters);
  await heading(window, "Tracks").waitFor();
  await window.keyboard.press("ControlOrMeta+Comma");
  const settings = window.getByRole("dialog", { name: "Settings" });
  await settings.getByRole("tab", { name: "Shortcuts" }).click();

  const chordOf = (label: string) =>
    settings
      .getByRole("term")
      .filter({ hasText: new RegExp(`^${label}$`) })
      .locator("xpath=following-sibling::dd")
      .textContent();

  expect(await chordOf("Search")).toContain("Meta+K");
  expect(await chordOf("Actions for selected tracks")).toContain("Meta+K");
});
