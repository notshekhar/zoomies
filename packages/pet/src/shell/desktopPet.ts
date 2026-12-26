/**
 * A small animal that lives on the desktop. The page in its window simulates
 * and draws it (overlay/); this side tells it what the page cannot see: where
 * the Dock and the windows are, and where the pointer is.
 */
import { ipcMain, powerMonitor, screen } from "electron";

import type { PetMessage, PetRoom, PetSettings } from "../protocol";
import { PET_CHANNELS } from "./channels";
import type { Desktop } from "./desktop";
import type { PetSettingsStore } from "./settings";
import { type Box, surfacesOf } from "./surfaces";
import { Watch } from "./watch";
import { type PetPage, PetWindow } from "./window";

/** The app the pet belongs to. */
export interface PetOwner {
  mayBeSeen(): boolean;
  /** Where the app's own window is, for the pet to be on the same screen. Null when nobody sees one. */
  bounds(): Electron.Rectangle | null;
  isFullScreen(): boolean;
  /** For the pages that show the settings. */
  settingsChanged(settings: PetSettings): void;
  /** The pet's page has just loaded, and knows nothing yet. */
  pageReady?(): void;
}

export interface DesktopPetDeps {
  readonly settings: PetSettingsStore;
  readonly desktop: Desktop;
  readonly page: PetPage;
  readonly owner: PetOwner;
}

/** Milliseconds between two looks at the desktop, and at the pointer. */
const DESK_EVERY = 250;
const DESK_WHILE_MOVING = 33;
const POINTER_EVERY = 16;

/** Wayland lets no window follow the pointer, or let clicks through. A see-through one over everything would only be in the way. */
export const canHavePet = process.platform !== "linux" || process.env["XDG_SESSION_TYPE"] !== "wayland";

export class DesktopPet {
  readonly #deps: DesktopPetDeps;
  readonly #window: PetWindow;
  readonly #room: Watch<PetRoom | null>;
  readonly #pointer: Watch<Electron.Point>;
  #settings: PetSettings;
  #area: Box | null = null;
  #isListening = false;

  constructor(deps: DesktopPetDeps) {
    this.#deps = deps;
    this.#settings = deps.settings.current;
    this.#window = new PetWindow(deps.page, deps.desktop);
    this.#room = new Watch({ read: () => this.#look(), onChange: (room) => room && this.tell({ kind: "room", room }), every: DESK_EVERY, everyWhileMoving: DESK_WHILE_MOVING });
    this.#pointer = new Watch({ read: () => this.#pointerOnPage(), onChange: (at) => this.tell({ kind: "pointer", ...at }), every: POINTER_EVERY });
  }

  start(): void {
    this.#answerPages();
    this.#deps.settings.onChange((settings) => this.#change(settings));
    for (const [event, isResting] of [["lock-screen", true], ["suspend", true], ["unlock-screen", false], ["resume", false]] as const) {
      powerMonitor.on(event as "suspend", () => this.tell({ kind: "rest", isResting }));
    }
    this.#change(this.#settings);
  }

  stop(): void {
    this.#room.stop();
    this.#pointer.stop();
    this.#listen(false);
    this.#window.close();
  }

  tell(message: PetMessage): void {
    this.#window.send(message);
  }

  #change(settings: PetSettings): void {
    this.#settings = settings;
    this.#deps.owner.settingsChanged(settings);
    if (!settings.on || !canHavePet) return this.stop();
    // The room first: a pet that no longer follows the pointer falls onto what is in it.
    this.#room.start();
    this.#room.look();
    this.tell({ kind: "settings", settings });
    this.#pointer.start();
    this.#listen(settings.followsCursor);
  }

  #listen(on: boolean): void {
    if (on === this.#isListening) return;
    this.#isListening = on;
    if (!on) return this.#deps.desktop.unlisten();
    this.#deps.desktop.listen((kind, value) => this.tell(kind === "tap" ? { kind, button: value } : { kind, by: value }));
  }

  /** Opens and moves the window along with what it is a window on, and says what is there. */
  #look(): PetRoom | null {
    const { owner } = this.#deps;
    const area = (this.#area = this.#areaNow());
    if (!owner.mayBeSeen() || this.#isInTheWay(area)) {
      this.#window.close();
      return null;
    }
    if (this.#window.isBroken) return null;
    if (this.#window.current) this.#window.place(area);
    else this.#window.open(area);
    this.#window.showOverFullScreen(owner.isFullScreen());
    return { width: area.width, height: area.height, surfaces: this.#surfaces(area) };
  }

  /** Somebody watches a film or plays a game on that screen. */
  #isInTheWay(area: Box): boolean {
    const film = this.#deps.desktop.fullScreen?.() ?? null;
    return film !== null && area.x >= film.x && area.x < film.x + film.width && area.y >= film.y && area.y < film.y + film.height;
  }

  /** The screen its app is on, or the one the pointer is on when the pet follows it. The menu bar is not part of it. */
  #areaNow(): Box {
    const { bounds, workArea } = this.#displayNow();
    if (process.platform !== "darwin") return workArea;
    return { x: bounds.x, y: workArea.y, width: bounds.width, height: bounds.y + bounds.height - workArea.y };
  }

  #displayNow(): Electron.Display {
    if (this.#settings.followsCursor) return screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
    const app = this.#deps.owner.bounds();
    if (app) return screen.getDisplayMatching(app);
    return this.#area ? screen.getDisplayMatching(this.#area as Electron.Rectangle) : screen.getPrimaryDisplay();
  }

  #surfaces(area: Box): PetRoom["surfaces"] {
    const { desktop, owner } = this.#deps;
    return surfacesOf({
      area,
      // It goes away when a window fills the screen.
      dock: owner.isFullScreen() ? null : desktop.dock(),
      windows: desktop.windows() ?? [],
    });
  }

  #pointerOnPage(): Electron.Point {
    const { x, y } = screen.getCursorScreenPoint();
    return { x: x - (this.#area?.x ?? 0), y: y - (this.#area?.y ?? 0) };
  }

  #answerPages(): void {
    const { settings, owner } = this.#deps;
    // The pet's own page.
    ipcMain.handle(PET_CHANNELS.ready, () => {
      this.tell({ kind: "settings", settings: this.#settings });
      // Neither has told this page anything yet.
      for (const watch of [this.#room, this.#pointer]) {
        watch.stop();
        watch.start();
      }
      owner.pageReady?.();
    });
    ipcMain.handle(PET_CHANNELS.catchMouse, (_event, on: boolean) => this.#window.catchMouse(on));
    // The one that shows the settings.
    ipcMain.handle(PET_CHANNELS.settings, () => (canHavePet ? settings.current : null));
    ipcMain.handle(PET_CHANNELS.surprise, () => this.tell({ kind: "surprise" }));
    ipcMain.handle(PET_CHANNELS.save, (_event, changes: Parameters<PetSettingsStore["save"]>[0]) => settings.save(changes));
  }
}
