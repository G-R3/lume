import type { Page } from "playwright";
import { expect, it } from "vite-plus/test";
import { launchWithLibrary } from "./launch";

const letters = ["alpha", "bravo", "charlie", "delta", "echo"];

function row(window: Page, grid: string, title: string) {
  return window
    .getByRole("grid", { name: grid })
    .getByRole("row", { name: new RegExp(`\\b${title}\\b`) });
}

function commandMenu(window: Page) {
  const dialog = window.getByRole("dialog", { name: "Command menu" });

  return { dialog, options: () => dialog.getByRole("option").allTextContents() };
}

async function selectRange(window: Page, grid: string, from: string, to: string) {
  await row(window, grid, from).click();
  await row(window, grid, to).click({ modifiers: ["Shift"] });
}

async function startPlayback(window: Page) {
  await row(window, "Tracks", "echo").dblclick();
  await window.getByRole("button", { name: "Pause" }).waitFor();
}

async function queuedTitles(window: Page) {
  const sidebar = window.getByRole("complementary", { name: "Right sidebar" });
  const heading = sidebar.getByRole("heading", { name: "Next in queue" });

  if (!(await heading.isVisible())) {
    await window.getByRole("button", { name: "Open right sidebar" }).click();
  }

  const buttons = await heading
    .locator("xpath=following::ul[1]")
    .getByRole("button", { name: /^Play .* now$/ })
    .all();

  return Promise.all(buttons.map((button) => button.getAttribute("aria-label")));
}

it("opens the command menu with mod+k and runs a filtered action with Enter", async () => {
  const window = await launchWithLibrary("lume-electron-command-menu-", letters);
  const { dialog, options } = commandMenu(window);
  await startPlayback(window);

  await selectRange(window, "Tracks", "bravo", "delta");
  await window.keyboard.press("Meta+k");
  await dialog.waitFor();
  await dialog.getByText("3 tracks").waitFor();
  expect(await options()).toEqual([
    expect.stringContaining("Play next"),
    expect.stringContaining("Add to queue"),
    expect.stringContaining("Add to playlist…"),
    expect.stringContaining("New playlist from selection…"),
    expect.stringContaining("Like"),
  ]);

  await window.keyboard.type("queue");
  await expect.poll(options).toEqual([expect.stringContaining("Add to queue")]);
  await window.keyboard.press("Enter");
  await dialog.waitFor({ state: "detached" });

  expect(await queuedTitles(window)).toEqual([
    "Play bravo now",
    "Play charlie now",
    "Play delta now",
  ]);
});

it("runs an action's shortcut while the command menu is open", async () => {
  const window = await launchWithLibrary("lume-electron-command-menu-chord-", letters);
  const { dialog } = commandMenu(window);
  await startPlayback(window);

  await selectRange(window, "Tracks", "alpha", "charlie");
  await window.keyboard.press("Meta+k");
  await dialog.waitFor();
  await window.keyboard.press("Alt+Enter");
  await dialog.waitFor({ state: "detached" });

  expect(await queuedTitles(window)).toEqual([
    "Play alpha now",
    "Play bravo now",
    "Play charlie now",
  ]);
});

it("turns the page header into a selection header while several tracks are selected", async () => {
  const window = await launchWithLibrary("lume-electron-selection-header-", letters);
  const selectionTitle = window.getByRole("heading", { name: /^\d+ tracks$/ });
  const selectAll = window.getByRole("button", { name: /^Select all/ });
  await row(window, "Tracks", "echo").waitFor();

  await selectRange(window, "Tracks", "alpha", "charlie");
  expect(await selectionTitle.textContent()).toBe("3 tracks");
  await window.getByText(/^1 min/).waitFor();
  expect(await window.getByPlaceholder("Filter tracks").count()).toBe(0);

  await selectAll.click();
  await expect.poll(() => selectionTitle.textContent()).toBe("5 tracks");
  await selectAll.waitFor({ state: "detached" });

  await window.getByRole("button", { name: "Done" }).click();
  await window.getByRole("heading", { exact: true, name: "Tracks" }).waitFor();
  await window.getByPlaceholder("Filter tracks").waitFor();
  await window.getByRole("button", { name: /^Sort:/ }).waitFor();

  await selectRange(window, "Tracks", "bravo", "delta");
  await selectionTitle.waitFor();
  await window.keyboard.press("Escape");
  await window.getByRole("heading", { exact: true, name: "Tracks" }).waitFor();
});

it("adds the selection to a playlist from the header's Add to playlist", async () => {
  const window = await launchWithLibrary("lume-electron-command-menu-playlists-", letters, {
    Mix: [],
    "Road Trip": [],
  });

  const { dialog, options } = commandMenu(window);
  const creation = window.getByRole("dialog", { name: /^New playlist/ });
  await row(window, "Tracks", "echo").waitFor();

  await selectRange(window, "Tracks", "alpha", "charlie");
  await window.getByRole("button", { name: "Add to playlist" }).click();
  await dialog.getByRole("combobox", { name: "Add to playlist" }).waitFor();
  expect(await options()).toEqual([
    expect.stringContaining("Mix"),
    expect.stringContaining("Road Trip"),
    expect.stringContaining("New playlist…"),
  ]);

  await window.keyboard.type("road");
  await expect
    .poll(options)
    .toEqual([
      expect.stringContaining("Road Trip"),
      expect.stringContaining("New playlist “road”…"),
    ]);
  await window.keyboard.press("Meta+1");
  await window.getByText("Added 3 tracks to Road Trip").waitFor();
  await dialog.waitFor({ state: "detached" });

  await window.getByRole("button", { name: "Add to playlist" }).click();
  await window.keyboard.type("Summer");
  await dialog.getByRole("option", { name: "New playlist “Summer”…" }).click();
  expect(await creation.getByLabel("Title").inputValue()).toBe("Summer");
});

it("replaces a playlist's header and removes the selection from its menu", async () => {
  const window = await launchWithLibrary("lume-electron-selection-header-playlist-", letters, {
    Mix: letters,
  });

  await window.getByRole("link", { name: /^Mix/ }).click();
  await row(window, "Mix", "echo").waitFor();

  await selectRange(window, "Mix", "alpha", "charlie");
  await window.getByRole("heading", { name: "3 tracks" }).waitFor();
  expect(await window.getByRole("heading", { exact: true, name: "Mix" }).count()).toBe(0);
  await window.getByRole("textbox", { name: "Filter Mix" }).waitFor();

  await window.getByRole("button", { name: "More actions for the selection" }).click();
  await window.getByRole("menuitem", { name: "Remove from Mix" }).click();
  await window.getByText("Removed 3 tracks from Mix").waitFor();
  await row(window, "Mix", "alpha").waitFor({ state: "detached" });
  expect(await window.getByRole("grid", { name: "Mix" }).locator("tr[data-entry-id]").count()).toBe(
    2,
  );
  await window.getByRole("heading", { exact: true, name: "Mix" }).waitFor();
});
