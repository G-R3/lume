import type { Page } from "playwright";
import { expect, it } from "vite-plus/test";
import { launchWithLibrary } from "./launch";

function trackRow(window: Page, title: string) {
  return window.getByRole("grid", { name: "Tracks" }).getByRole("row", { name: new RegExp(title) });
}

async function openFolderSettings(window: Page) {
  await window.getByRole("button", { name: "Settings" }).click();
  await window
    .getByRole("dialog", { name: "Settings" })
    .getByRole("heading", { name: "Folders" })
    .waitFor();
}

async function closeSettings(window: Page) {
  await window.keyboard.press("Escape");
  await window.getByRole("dialog", { name: "Settings" }).waitFor({ state: "detached" });
}

it("labels an off folder's tracks, plays them once it is on, and empties Tracks when it is forgotten", async () => {
  const window = await launchWithLibrary("lume-availability-", ["alpha", "bravo"]);
  await trackRow(window, "alpha").waitFor();
  const folderSwitch = window.getByRole("switch", { name: "Enable music" });

  await openFolderSettings(window);
  await folderSwitch.click();
  await expect.poll(() => folderSwitch.getAttribute("aria-checked")).toBe("false");
  await closeSettings(window);
  await trackRow(window, "alpha").getByText("Folder off").filter({ visible: true }).waitFor();
  await trackRow(window, "bravo").getByText("Folder off").filter({ visible: true }).waitFor();

  await openFolderSettings(window);
  await folderSwitch.click();
  await expect.poll(() => folderSwitch.getAttribute("aria-checked")).toBe("true");
  await closeSettings(window);
  await expect.poll(() => trackRow(window, "alpha").getByText("Folder off").count()).toBe(0);
  await trackRow(window, "alpha").dblclick();
  await window.getByRole("button", { name: "Pause" }).waitFor();
  await expect
    .poll(() => window.evaluate<number>('document.querySelector("audio").currentTime'))
    .toBeGreaterThan(0);

  await openFolderSettings(window);
  await window.getByRole("button", { name: "More options for music" }).click();
  await window.getByRole("menuitem", { name: "Forget folder" }).click();
  await window.getByRole("heading", { name: "No folders" }).waitFor();
  await closeSettings(window);
  await window.getByRole("heading", { name: "Add your music" }).waitFor();
});
