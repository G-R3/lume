import type { ElectronApplication, Page } from "playwright";
import { expect, it } from "vite-plus/test";
import { createLibraryProfile, launchLume } from "./launch";

async function resizeWindow(application: ElectronApplication, width: number, height: number) {
  await application.evaluate(
    ({ BrowserWindow }, size) => BrowserWindow.getAllWindows()[0]?.setSize(size.width, size.height),
    { height, width },
  );
}

async function windowSize(application: ElectronApplication) {
  return application.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]?.getSize());
}

async function waitForSidebars(window: Page, library: boolean, queue: boolean) {
  await window.getByRole("button", { name: library ? "Hide sidebar" : "Show sidebar" }).waitFor();
  await window
    .getByRole("button", { name: queue ? "Close right sidebar" : "Open right sidebar" })
    .waitFor();
}

it("fits the sidebars and columns to the window width and keeps the minimum size", async () => {
  const { profile } = await createLibraryProfile("lume-window-size-", ["alpha", "bravo"]);
  const application = await launchLume(profile);
  const window = await application.firstWindow();
  const albumColumn = window.getByRole("columnheader", { name: /Album/ });
  await window.getByRole("heading", { exact: true, name: "Tracks" }).waitFor();

  await resizeWindow(application, 1280, 800);
  await window.getByRole("button", { name: "Open right sidebar" }).click();
  await waitForSidebars(window, true, true);

  await resizeWindow(application, 800, 600);
  await waitForSidebars(window, true, false);
  expect(await albumColumn.isVisible()).toBe(true);
  expect(await window.getByRole("button", { name: /^Sort:/ }).innerText()).toBe("");

  await resizeWindow(application, 1280, 800);
  await waitForSidebars(window, true, true);

  await resizeWindow(application, 800, 600);
  await waitForSidebars(window, true, false);
  await window.getByRole("button", { name: "Hide sidebar" }).click();
  await waitForSidebars(window, false, true);
  await resizeWindow(application, 1280, 800);
  await waitForSidebars(window, false, true);
  await window.getByRole("button", { name: "Show sidebar" }).click();
  await waitForSidebars(window, true, true);

  await resizeWindow(application, 800, 600);
  await window.getByRole("button", { name: "Open right sidebar" }).click();
  await waitForSidebars(window, false, true);
  await albumColumn.waitFor({ state: "hidden" });

  await resizeWindow(application, 1280, 800);
  await waitForSidebars(window, false, true);
  await albumColumn.waitFor();

  await resizeWindow(application, 600, 400);
  expect(await windowSize(application)).toEqual([800, 600]);

  await application.close();
  const relaunched = await launchLume(profile);
  const relaunchedWindow = await relaunched.firstWindow();
  await relaunchedWindow.getByRole("heading", { exact: true, name: "Tracks" }).waitFor();
  await waitForSidebars(relaunchedWindow, false, true);
});
