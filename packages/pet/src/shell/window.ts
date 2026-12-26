/**
 * The window the pet lives in: see-through, as large as the screen, above
 * everything, and not there for the mouse. Only while the pointer is on the
 * pet does it take clicks. It never takes the keyboard, so whatever the person
 * types goes on going where it went.
 */
import { BrowserWindow } from "electron";

import type { PetMessage } from "../protocol";
import { PET_CHANNELS } from "./channels";
import type { Desktop } from "./desktop";
import type { Box } from "./surfaces";

/** The page that starts overlay/, as the app serves it. */
export interface PetPage {
  readonly url: string;
  /** Has to give it a `PetBridge` (bridge.ts). */
  readonly preloadPath: string;
  /** For the preload, on its command line. */
  readonly preloadArguments?: string[];
}

const isMac = process.platform === "darwin";

export class PetWindow {
  readonly #page: PetPage;
  #window: BrowserWindow | null = null;
  readonly #desktop: Pick<Desktop, "stayShown">;
  #isOverFullScreen = false;
  /** Its page crashed. Opened again it would most likely do so again, for ever: it stays away until it is closed on purpose. */
  #isBroken = false;

  constructor(page: PetPage, desktop: Pick<Desktop, "stayShown">) {
    this.#page = page;
    this.#desktop = desktop;
  }

  get isBroken(): boolean {
    return this.#isBroken;
  }

  get current(): BrowserWindow | null {
    return this.#window && !this.#window.isDestroyed() ? this.#window : null;
  }

  open(area: Box): void {
    const { url, preloadPath, preloadArguments = [] } = this.#page;
    const window = new BrowserWindow({
      ...area,
      show: false,
      transparent: true,
      frame: false,
      hasShadow: false,
      resizable: false,
      movable: false,
      minimizable: false,
      fullscreenable: false,
      focusable: false,
      skipTaskbar: true,
      // The first click on it is already one for the pet, though its app is behind.
      acceptFirstMouse: true,
      // A panel takes clicks without bringing the app forward.
      ...(isMac ? { type: "panel" } : {}),
      webPreferences: {
        preload: preloadPath,
        additionalArguments: preloadArguments,
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: false,
        // It is never in front, and still has to move.
        backgroundThrottling: false,
      },
    });
    this.#window = window;
    // Above the Dock, which it walks in front of.
    window.setAlwaysOnTop(true, "status");
    this.#showOnAllSpaces();
    this.#desktop.stayShown(window.getNativeWindowHandle());
    window.setIgnoreMouseEvents(true);
    window.once("ready-to-show", () => window.showInactive());
    window.on("closed", () => {
      if (this.#window === window) this.#window = null;
    });
    window.webContents.on("render-process-gone", () => {
      this.#isBroken = true;
      window.destroy();
    });
    window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    window.webContents.on("will-navigate", (event) => event.preventDefault());
    void window.loadURL(url);
  }

  place(area: Box): void {
    const window = this.current;
    if (!window) return;
    const now = window.getBounds();
    if (now.x !== area.x || now.y !== area.y || now.width !== area.width || now.height !== area.height) window.setBounds(area);
  }

  /** Over its own full-screen app it belongs there; over somebody's full-screen film it does not. */
  showOverFullScreen(on: boolean): void {
    if (on === this.#isOverFullScreen) return;
    this.#isOverFullScreen = on;
    this.#showOnAllSpaces();
  }

  #showOnAllSpaces(): void {
    this.current?.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: this.#isOverFullScreen, skipTransformProcessType: true });
  }

  catchMouse(on: boolean): void {
    this.current?.setIgnoreMouseEvents(!on);
  }

  send(message: PetMessage): void {
    this.current?.webContents.send(PET_CHANNELS.tell, message);
  }

  close(): void {
    this.#isBroken = false;
    this.current?.destroy();
  }
}
