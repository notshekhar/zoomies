/** Zoomies: a small animal that lives on your screen. The animal is @oren/pet; this app gives it a menu and a settings window. */
import { app, Menu } from "electron";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

import { PET_CHANNELS } from "@oren/pet/shell/channels";
import { openDesktop } from "@oren/pet/shell/desktop";
import { DesktopPet } from "@oren/pet/shell/desktopPet";
import { PetSettingsStore } from "@oren/pet/shell/settings";

import { LoginItem } from "./loginItem";
import { DEV_BUILD_FLAG } from "./settingsBridge";
import { SettingsFile } from "./settingsFile";
import { SettingsWindow } from "./settingsWindow";
import { PetMenu } from "./petMenu";

// For tests and trying things out: a life of its own, apart from the installed app's.
const home = process.env["ZOOMIES_HOME"];
if (home) app.setPath("userData", home);

const dist = join(app.getAppPath(), "dist");
const pageUrl = (name: string): string => pathToFileURL(join(dist, "pages", name)).href;
const preload = { preloadPath: join(dist, "preload", "index.cjs"), preloadArguments: app.isPackaged ? [] : [DEV_BUILD_FLAG] };

function start(): void {
  const file = new SettingsFile(join(app.getPath("userData"), "settings.json"));
  const settings = new PetSettingsStore(file, { isDevBuild: !app.isPackaged, isOnAtFirst: true });
  const login = new LoginItem();
  const settingsWindow = new SettingsWindow({ url: pageUrl("settings.html"), ...preload }, login);
  const pet = new DesktopPet({
    settings,
    desktop: openDesktop(join(dist, "native", "desktop.node")),
    page: { url: pageUrl("pet.html"), ...preload },
    owner: {
      mayBeSeen: () => true,
      bounds: () => null,
      isFullScreen: () => false,
      settingsChanged: (changed) => settingsWindow.send(PET_CHANNELS.settingsChanged, changed),
    },
  });
  const menu = new PetMenu({ settings, login, assets: join(dist, "assets"), openSettings: () => settingsWindow.open(), surprise: (name) => pet.tell({ kind: "surprise", ...(name && { name }) }) });

  // Its window has a frame there, and the menu in it would be Electron's own.
  if (process.platform !== "darwin") Menu.setApplicationMenu(null);
  pet.start();
  menu.show();
  // Nobody has met their pet yet, or knows where its menu is.
  if (file.isNew) settingsWindow.open();
  // Opened again while it runs, it has nothing else to show.
  app.on("activate", () => settingsWindow.open());
  app.on("second-instance", () => settingsWindow.open());
  app.on("before-quit", () => pet.stop());
}

// Closing the settings leaves the pet where it is.
app.on("window-all-closed", () => {});

if (app.requestSingleInstanceLock()) {
  // A packaged one never has a Dock icon (package.ts).
  app.dock?.hide();
  void app.whenReady().then(start);
} else app.quit();
