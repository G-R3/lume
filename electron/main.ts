import { join } from "node:path";
import { app, BrowserWindow, dialog, nativeTheme, protocol, session, shell } from "electron";
import { APP_SCHEME, PACKAGED_RENDERER_URL } from "@shared/app-urls";
import { applyThemePreference, loadThemePreference, windowBackgroundColor } from "./app-settings";
import { loadRenderer, registerProtocolHandler } from "./protocol";
import { closeDatabase, initializeDatabase } from "./database";
import { getLibraryDatabasePath } from "./database/location";
import { registerIpc } from "./ipc";
import { scanEnabledSources, scanInBackground } from "./library";

app.enableSandbox();

protocol.registerSchemesAsPrivileged([
  {
    scheme: APP_SCHEME,
    privileges: {
      secure: true,
      standard: true,
      stream: true,
      supportFetchAPI: true,
    },
  },
]);

const RENDERER_DIRECTORY = join(__dirname, "../renderer");

const rendererUrl =
  !app.isPackaged && process.env.ELECTRON_RENDERER_URL
    ? process.env.ELECTRON_RENDERER_URL
    : PACKAGED_RENDERER_URL;

function createWindow() {
  const window = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 960,
    minHeight: 640,
    backgroundColor: windowBackgroundColor(),
    titleBarStyle: process.platform === "darwin" ? "hiddenInset" : "default",
    trafficLightPosition: { x: 16, y: 17 },
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      preload: join(__dirname, "../preload/preload.cjs"),
      sandbox: true,
    },
  });

  loadRenderer(window, rendererUrl);

  return window;
}

void startPrimaryInstance().catch(handleStartupFailure);

async function startPrimaryInstance() {
  if (!app.requestSingleInstanceLock()) {
    app.quit();

    return;
  }

  app.on("second-instance", () => {
    const window = BrowserWindow.getAllWindows()[0];

    if (!window) return;

    if (window.isMinimized()) window.restore();
    window.focus();
  });

  await app.whenReady();
  await startApp();
}

async function startApp() {
  const userDataDirectory = app.getPath("userData");
  await initializeDatabase({
    location: getLibraryDatabasePath(userDataDirectory, app.isPackaged),
  });
  app.once("will-quit", closeDatabase);

  applyThemePreference(loadThemePreference());
  nativeTheme.on("updated", () => {
    for (const window of BrowserWindow.getAllWindows()) {
      if (!window.isDestroyed()) window.setBackgroundColor(windowBackgroundColor());
    }
  });

  registerIpc({ rendererUrl, userDataDirectory });
  scanInBackground(scanEnabledSources());

  registerProtocolHandler(RENDERER_DIRECTORY);

  session.defaultSession.setPermissionCheckHandler(() => false);
  session.defaultSession.setPermissionRequestHandler((_webContents, _permission, callback) =>
    callback(false),
  );

  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
}

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

async function handleStartupFailure(error: Error) {
  if (app.isPackaged) console.error("Lume could not start");
  else console.error("Lume could not start", error);

  const response = dialog.showMessageBoxSync({
    buttons: ["Open data folder", "Quit"],
    cancelId: 1,
    defaultId: 1,
    ...(!app.isPackaged && {
      detail: error.message,
    }),
    message: "Lume encountered a problem while starting.",
    title: "Lume could not start",
    type: "error",
  });

  if (response === 0) {
    const openError = await shell.openPath(app.getPath("userData"));

    if (openError) dialog.showErrorBox("Lume could not open its data folder", openError);
  }

  app.quit();
}
