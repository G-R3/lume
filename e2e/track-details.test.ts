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
    Album: "",
    Bitrate: "64 kbps",
    Duration: "0:05",
    Format: "WAV · 8-bit · 8 kHz · Mono",
    Genre: "",
    Liked: "",
    Size: "40 KB",
  });
  await sidebar.getByText(/bravo\.wav$/).waitFor();

  const showInFolder = sidebar.getByRole("button", { name: /^Show in (Finder|folder)$/ });
  await showInFolder.click();
  await expect
    .poll(() => shownItems(application))
    .toEqual([expect.stringMatching(/\/music\/bravo\.wav$/)]);

  await rm(join(sourceDirectory, "bravo.wav"));
  await showInFolder.click();
  await window.getByLabel("Notifications").getByText("bravo is unavailable").waitFor();
  expect(await shownItems(application)).toHaveLength(1);

  await sidebar.getByRole("tab", { name: "Up next" }).click();
  await sidebar.getByRole("heading", { name: "Now playing" }).waitFor();
});
