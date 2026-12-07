import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import {
  _electron as electron,
  type ElectronApplication,
  type Locator,
  type Page,
} from "playwright";
import { afterEach } from "vite-plus/test";
import { closeDatabase, initializeDatabase } from "../electron/database";
import { getLibraryDatabasePath } from "../electron/database/location";
import { saveSource, scanSource } from "../electron/library";
import { createPlaylist } from "../electron/playlists";
import { libraryTracks } from "../tests/helpers/library";
import { createTemporaryFolder } from "../tests/helpers/temp-folder";
import { createWaveAudio } from "../tests/helpers/wave-audio";

const launchedApplications: ElectronApplication[] = [];

export const electronEnvironment = Object.fromEntries(
  Object.entries(process.env).flatMap((entry) =>
    entry[0] === "ELECTRON_RUN_AS_NODE" || entry[1] === undefined
      ? []
      : [[entry[0], entry[1]] as const],
  ),
);

afterEach(async () => {
  closeDatabase();
  await Promise.all(
    launchedApplications.splice(0).map((application) => application.close().catch(() => {})),
  );
});

export async function launchLume(profile: string) {
  const application = await electron.launch({
    args: [".", `--user-data-dir=${profile}`],
    cwd: process.cwd(),
    env: electronEnvironment,
  });

  launchedApplications.push(application);

  return application;
}

export async function openDatabase(profile: string) {
  await initializeDatabase({
    location: getLibraryDatabasePath(profile, false),
    migrationsFolder: join(process.cwd(), "drizzle"),
  });
}

export async function createLibraryProfile(
  prefix: string,
  titles: readonly string[],
  playlists: Readonly<Record<string, readonly string[]>> = {},
) {
  const profile = await createTemporaryFolder(prefix);
  const sourceDirectory = join(profile, "music");
  await mkdir(sourceDirectory);
  await Promise.all(
    titles.map((title) => writeFile(join(sourceDirectory, `${title}.wav`), createWaveAudio(5))),
  );

  await openDatabase(profile);
  await scanSource((await saveSource(sourceDirectory)).id);
  const idByTitle = new Map(libraryTracks().map((track) => [track.title, track.id]));

  for (const [title, trackTitles] of Object.entries(playlists)) {
    createPlaylist({
      description: null,
      image: null,
      title,
      trackIds: trackTitles.map((trackTitle) => idByTitle.get(trackTitle) ?? -1),
    });
  }

  closeDatabase();

  return { profile, sourceDirectory };
}

export async function launchWithLibrary(
  prefix: string,
  titles: readonly string[],
  playlists: Readonly<Record<string, readonly string[]>> = {},
) {
  const { profile } = await createLibraryProfile(prefix, titles, playlists);
  const application = await launchLume(profile);

  return application.firstWindow();
}

export async function holdReplies(window: Page, channel: string) {
  const application = launchedApplications.find((candidate) =>
    candidate.windows().includes(window),
  );

  if (!application) throw new Error("No launched application owns this window");

  await application.evaluate(({ ipcMain }, heldChannel) => {
    ipcMain.removeHandler(heldChannel);
    ipcMain.handle(heldChannel, () => new Promise(() => {}));
  }, channel);
}

export async function waitForFocusWithin(locator: Locator) {
  await locator.and(locator.page().locator(":focus-within")).waitFor();
}
