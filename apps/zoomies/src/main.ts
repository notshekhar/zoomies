/** Zoomies: a small animal that lives on your screen. The animal is pet-engine; this app gives it a menu and a settings window. */
import { app, Menu } from "electron";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

import type { SurpriseName } from "pet-engine";
import { PET_CHANNELS } from "pet-engine/desktop/channels";
import { openDesktop } from "pet-engine/desktop/desktop";
import { DesktopPet } from "pet-engine/desktop/desktopPet";
import { openEars } from "pet-engine/desktop/ears";
import { PetSettingsStore } from "pet-engine/desktop/settings";

import { LoginItem } from "./loginItem";
import { DEV_BUILD_FLAG } from "./settingsBridge";
import { AT_FIRST, SettingsFile } from "./settingsFile";
import { SettingsWindow } from "./settingsWindow";
import { PetMenu } from "./petMenu";

// For tests and trying things out: a life of its own, apart from the installed app's.
const home = process.env["ZOOMIES_HOME"];
if (home) app.setPath("userData", home);

// Without a graphics driver Chromium refuses WebGL there, and no animal could be drawn. What makes
// drawing by the processor "unsafe" is strangers' pages, and only the app's own run here.
if (process.platform === "linux") app.commandLine.appendSwitch("enable-unsafe-swiftshader");

const dist = join(app.getAppPath(), "dist");
const pageUrl = (name: string): string => pathToFileURL(join(dist, "pages", name)).href;
const preload = { preloadPath: join(dist, "preload", "index.cjs"), preloadArguments: app.isPackaged ? [] : [DEV_BUILD_FLAG] };

function start(): void {
  const file = new SettingsFile(join(app.getPath("userData"), "settings.json"));
  const settings = new PetSettingsStore(file, { isDevBuild: !app.isPackaged, atFirst: AT_FIRST });
  const login = new LoginItem();
  const ears = openEars(join(dist, "native", "ears.node"));
  const surprise = (name?: SurpriseName): void => pet.tell({ kind: "surprise", ...(name && { name }) });
  const draw = (): void => pet.tell({ kind: "draw" });
  const settingsWindow = new SettingsWindow({ url: pageUrl("settings.html"), ...preload }, { login, surprise: () => surprise(), draw });
  const pet = new DesktopPet({
    settings,
    desktop: openDesktop(join(dist, "native", "desktop.node")),
    ears,
    page: { url: pageUrl("pet.html"), ...preload },
    owner: {
      mayBeSeen: () => true,
      bounds: () => null,
      isFullScreen: () => false,
      settingsChanged: (changed) => settingsWindow.send(PET_CHANNELS.settingsChanged, changed),
    },
  });
  const menu = new PetMenu({
    settings,
    canHear: ears.canHear(),
    login,
    assets: join(dist, "assets"),
    openSettings: () => settingsWindow.open(),
    surprise,
    drawSurfaces: draw,
  });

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
