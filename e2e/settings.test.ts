import type { ElectronApplication, Page } from "playwright";
import { expect, it } from "vite-plus/test";
import { createLibraryProfile, launchLume } from "./launch";

function settingsDialog(window: Page) {
  return window.getByRole("dialog", { name: "Settings" });
}

// Playwright pins the page's prefers-color-scheme, so read the theme Electron applies instead.
function appliedTheme(application: ElectronApplication) {
  return application.evaluate(({ nativeTheme }) => nativeTheme.themeSource);
}

it("switches the theme from Settings and keeps it after a restart", async () => {
  const { profile } = await createLibraryProfile("lume-settings-theme-", ["alpha"]);
  const application = await launchLume(profile);
  const window = await application.firstWindow();

  await window.getByRole("button", { name: "Settings" }).click();
  await settingsDialog(window).getByRole("tab", { name: "Appearance" }).click();
  await settingsDialog(window).getByRole("radio", { name: "Dark" }).click();
  await expect.poll(() => appliedTheme(application)).toBe("dark");

  await settingsDialog(window).getByRole("radio", { name: "Light" }).click();
  await expect.poll(() => appliedTheme(application)).toBe("light");
  await application.close();

  const restarted = await launchLume(profile);
  const restartedWindow = await restarted.firstWindow();
  await restartedWindow.getByRole("heading", { exact: true, name: "Tracks" }).waitFor();
  expect(await appliedTheme(restarted)).toBe("light");

  await restartedWindow.keyboard.press("ControlOrMeta+Comma");
  await settingsDialog(restartedWindow).getByRole("tab", { name: "Appearance" }).click();
  expect(
    await settingsDialog(restartedWindow)
      .getByRole("radio", { name: "Light" })
      .getAttribute("aria-checked"),
  ).toBe("true");
});

it("opens the Folders section from the library notice", async () => {
  const { profile } = await createLibraryProfile("lume-settings-folders-", ["alpha"]);
  const window = await (await launchLume(profile)).firstWindow();
  await window.getByRole("heading", { exact: true, name: "Tracks" }).waitFor();

  await window.keyboard.press("ControlOrMeta+Comma");
  await settingsDialog(window).getByRole("switch", { name: "Enable music" }).click();
  await settingsDialog(window).getByRole("tab", { name: "Shortcuts" }).click();
  await settingsDialog(window).getByText("Play or pause").waitFor();
  await window.keyboard.press("Escape");
  await settingsDialog(window).waitFor({ state: "detached" });

  await window.getByRole("button", { name: "All folders are off" }).click();
  await settingsDialog(window).getByRole("heading", { name: "Folders" }).waitFor();
  expect(
    await settingsDialog(window)
      .getByRole("switch", { name: "Enable music" })
      .getAttribute("aria-checked"),
  ).toBe("false");
});
