import { rm } from "node:fs/promises";
import { join } from "node:path";
import type { ElectronApplication } from "playwright";
import { expect, it } from "vite-plus/test";
import { createLibraryProfile, launchLume } from "./launch";

declare global {
  var shownItems: string[] | undefined;
}

async function recordShownItems(application: ElectronApplication) {
  await application.evaluate(({ shell }) => {
    const shown: string[] = [];
    globalThis.shownItems = shown;
    shell.showItemInFolder = (path) => shown.push(path);
  });
}

function shownItems(application: ElectronApplication) {
  return application.evaluate(() => globalThis.shownItems ?? []);
}

it("shows the playing track's details and reveals its file", async () => {
  const { profile, sourceDirectory } = await createLibraryProfile("lume-track-details-", [
    "alpha",
    "bravo",
  ]);

  const application = await launchLume(profile);
  const window = await application.firstWindow();
  await recordShownItems(application);

  await window.getByRole("button", { name: "Open right sidebar" }).click();
  const sidebar = window.getByRole("complementary", { name: "Right sidebar" });
  await sidebar.getByRole("tab", { name: "Details" }).click();
  await sidebar.getByText("Nothing playing").waitFor();

  await window.getByRole("grid", { name: "Tracks" }).getByRole("row", { name: /bravo/ }).dblclick();
  await sidebar.getByRole("heading", { name: "bravo" }).waitFor();

  const values = await sidebar.getByRole("definition").allTextContents();

  const facts = Object.fromEntries(
    (await sidebar.getByRole("term").allTextContents()).map((label, index) => [
      label,
      values[index],
    ]),
  );

  expect(facts).toMatchObject({
    Bitrate: "64 kbps",
    Duration: "0:05",
    Format: "WAV · 8-bit · 8 kHz · Mono",
    Size: "40 KB",
  });
  expect(Object.keys(facts)).not.toContain("Album");
  await sidebar.getByText(/bravo\.wav$/).waitFor();

  const showInFolder = sidebar.getByRole("button", { name: /^Show in (Finder|folder)$/ });
  await showInFolder.click();
  await expect
    .poll(() => shownItems(application))
    .toEqual([expect.stringMatching(/\/music\/bravo\.wav$/)]);

  await rm(join(sourceDirectory, "bravo.wav"));
  await showInFolder.click();
  await window.getByLabel("Notifications").getByText("bravo’s file is missing").waitFor();
  expect(await shownItems(application)).toHaveLength(1);

  await sidebar.getByRole("tab", { name: "Up next" }).click();
  await sidebar.getByRole("heading", { name: "Next from Tracks" }).waitFor();
});

it("shows any track's details and reveals its file from the track menu and shortcuts", async () => {
  const { profile } = await createLibraryProfile("lume-track-menu-details-", [
    "alpha",
    "bravo",
    "charlie",
  ]);

  const application = await launchLume(profile);
  const window = await application.firstWindow();
  await recordShownItems(application);

  const grid = window.getByRole("grid", { name: "Tracks" });
  const row = (title: string) => grid.getByRole("row", { name: new RegExp(`\\b${title}\\b`) });
  const sidebar = window.getByRole("complementary", { name: "Right sidebar" });

  await row("alpha").dblclick();

  await row("bravo").click({ button: "right" });
  await window.getByRole("menuitem", { name: "Show details" }).click();
  await sidebar.getByRole("heading", { name: "bravo" }).waitFor();
  expect(await sidebar.getByRole("tab", { name: "Details" }).getAttribute("aria-selected")).toBe(
    "true",
  );

  await row("charlie").click();
  await window.keyboard.press("Meta+i");
  await sidebar.getByRole("heading", { name: "charlie" }).waitFor();

  await window.keyboard.press("Meta+Shift+r");
  await expect
    .poll(() => shownItems(application))
    .toEqual([expect.stringMatching(/\/music\/charlie\.wav$/)]);

  await window.getByRole("button", { name: "More options for alpha" }).click();
  await window.getByRole("menuitem", { name: /^Show in (Finder|folder)$/ }).click();
  await expect
    .poll(async () => (await shownItems(application)).at(-1))
    .toMatch(/\/music\/alpha\.wav$/);

  await row("alpha").click();
  await row("bravo").click({ modifiers: ["Shift"] });
  await row("bravo").click({ button: "right" });
  expect(
    await window.getByRole("menuitem", { name: "Show details" }).getAttribute("aria-disabled"),
  ).toBe("true");
  expect(
    await window
      .getByRole("menuitem", { name: /^Show in (Finder|folder)$/ })
      .getAttribute("aria-disabled"),
  ).toBe("true");
  await window.keyboard.press("Escape");
  await window.keyboard.press("Meta+Shift+r");
  await row("bravo").click();
  await window.keyboard.press("Meta+Shift+r");
  await expect
    .poll(() => shownItems(application))
    .toEqual([
      expect.stringMatching(/\/music\/charlie\.wav$/),
      expect.stringMatching(/\/music\/alpha\.wav$/),
      expect.stringMatching(/\/music\/bravo\.wav$/),
    ]);

  await row("bravo").dblclick();
  await sidebar.getByRole("heading", { name: "bravo" }).waitFor();

  await row("alpha").dblclick();
  await sidebar.getByRole("heading", { name: "alpha" }).waitFor();
});
