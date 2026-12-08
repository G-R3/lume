import type { Page } from "playwright";
import { expect, it } from "vite-plus/test";
import { launchWithLibrary } from "./launch";

function sortButton(window: Page) {
  return window.getByRole("button", { name: /^Sort: / });
}

async function titles(window: Page) {
  return window
    .getByRole("grid", { name: "Tracks" })
    .locator("tbody tr td:nth-child(2) p:first-child")
    .allTextContents();
}

async function pick(window: Page, name: string) {
  await sortButton(window).click();
  await window.getByRole("menuitemradio", { exact: true, name }).click();
}

it("sorts by a field and a direction picked separately from the sort menu", async () => {
  const window = await launchWithLibrary("lume-electron-sort-menu-", ["bravo", "alpha", "charlie"]);
  await window.getByRole("grid", { name: "Tracks" }).getByRole("row", { name: /alpha/ }).waitFor();

  expect(await sortButton(window).getAttribute("aria-label")).toBe(
    "Sort: Date added, oldest first",
  );
  await sortButton(window).click();
  expect(await window.getByRole("menuitemradio").allTextContents()).toEqual([
    "Date added",
    "Title",
    "Artist",
    "Album",
    "Duration",
    "Oldest first",
    "Newest first",
  ]);
  expect(await window.getByRole("menuitemradio", { checked: true }).allTextContents()).toEqual([
    "Date added",
    "Oldest first",
  ]);
  await window.keyboard.press("Escape");

  await pick(window, "Title");
  expect(await sortButton(window).getAttribute("aria-label")).toBe("Sort: Title, a to z");
  expect(await titles(window)).toEqual(["alpha", "bravo", "charlie"]);

  await pick(window, "Z to A");
  expect(await sortButton(window).getAttribute("aria-label")).toBe("Sort: Title, z to a");
  expect(await titles(window)).toEqual(["charlie", "bravo", "alpha"]);

  await pick(window, "Title");
  expect(await sortButton(window).getAttribute("aria-label")).toBe("Sort: Title, z to a");

  await pick(window, "Duration");
  expect(await sortButton(window).getAttribute("aria-label")).toBe(
    "Sort: Duration, shortest first",
  );
});

it("drops the column headers when the filter matches nothing", async () => {
  const window = await launchWithLibrary("lume-electron-sort-menu-empty-", ["alpha", "bravo"]);
  const grid = window.getByRole("grid", { name: "Tracks" });
  await grid.getByRole("row", { name: /alpha/ }).waitFor();

  await window.getByPlaceholder("Filter tracks").fill("zzz");
  await window.getByRole("status").getByText("No tracks match “zzz”").waitFor();
  expect(await window.getByRole("columnheader").count()).toBe(0);

  await window.keyboard.press("Escape");
  await grid.getByRole("columnheader", { name: /Title/ }).waitFor();
});
