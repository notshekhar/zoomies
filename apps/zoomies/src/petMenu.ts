/** The paw in the menu bar, or the tray. */
import { app, Menu, type MenuItemConstructorOptions, Tray } from "electron";
import { join } from "node:path";

import { isFull, kindsOf, toggled } from "@oren/pet/choosing";
import { ANIMALS } from "@oren/pet/engine/animals";
import { PET_SIZES } from "@oren/pet/protocol";
import type { SurpriseName } from "@oren/pet/engine/surprises/index";
import type { PetSettingsStore } from "@oren/pet/shell/settings";

import type { LoginItem } from "./loginItem";

export interface PetMenuDeps {
  readonly settings: PetSettingsStore;
  readonly login: LoginItem;
  readonly assets: string;
  readonly openSettings: () => void;
  readonly surprise: (name?: SurpriseName) => void;
}

const SURPRISES: readonly (readonly [SurpriseName, string])[] = [["tornado", "Tornado"], ["treat", "Something to eat"], ["dot", "Red dot"], ["ufo", "UFO"], ["ball", "Beach ball"], ["balloon", "Balloon"], ["cloud", "Rain cloud"]];

const capitalized = (word: string): string => word.charAt(0).toUpperCase() + word.slice(1);

export class PetMenu {
  readonly #deps: PetMenuDeps;
  /** Kept: a tray icon nobody holds on to disappears. */
  #tray: Tray | null = null;

  constructor(deps: PetMenuDeps) {
    this.#deps = deps;
  }

  show(): void {
    // A Mac paints a template in the menu bar's own colour.
    this.#tray = new Tray(join(this.#deps.assets, process.platform === "darwin" ? "pawTemplate.png" : "icon-small.png"));
    this.#tray.setToolTip(app.getName());
    // On a Mac every click opens the menu. On Windows that is the right button, and the left one opens the app.
    if (process.platform !== "darwin") this.#tray.on("click", this.#deps.openSettings);
    this.#deps.settings.onChange(() => this.#fill());
    this.#fill();
  }

  #fill(): void {
    this.#tray?.setContextMenu(Menu.buildFromTemplate(this.#items()));
  }

  #items(): MenuItemConstructorOptions[] {
    const { settings, login, openSettings, surprise } = this.#deps;
    const { on, followsCursor, size } = settings.current;
    return [
      { label: `Show ${app.getName()} Window`, accelerator: "CmdOrCtrl+,", click: openSettings },
      { type: "separator" },
      { label: "On the screen", type: "checkbox", checked: on, click: () => settings.save({ on: !on }) },
      { label: "Follow the mouse", type: "checkbox", checked: followsCursor, enabled: on, click: () => settings.save({ followsCursor: !followsCursor }) },
      { type: "separator" },
      // They happen by themselves too. On the large floor, where a pet follows the mouse, there are none.
      { label: "Surprise them", enabled: on && !followsCursor, submenu: [{ label: "Anything", click: () => surprise() }, { type: "separator" }, ...SURPRISES.map(([name, label]) => ({ label, click: () => surprise(name) }))] },
      { label: "Pets", submenu: this.#pets() },
      { label: "Size", submenu: PET_SIZES.map((value) => ({ label: capitalized(value), type: "radio", checked: value === size, click: () => settings.save({ size: value }) })) },
      { type: "separator" },
      ...(login.canChange ? [{ label: "Open at login", type: "checkbox", checked: login.isOn, click: () => this.#toggleLogin() } as const, { type: "separator" } as const] : []),
      { label: `Quit ${app.getName()}`, accelerator: "CmdOrCtrl+Q", click: () => app.quit() },
    ];
  }

  /** Several can be on the screen at once. */
  #pets(): MenuItemConstructorOptions[] {
    const { settings } = this.#deps;
    const { current } = settings;
    const kinds = kindsOf(current);
    return ANIMALS.map(({ id, name }) => ({ label: name, type: "checkbox", checked: kinds.includes(id), enabled: kinds.includes(id) || !isFull(current), click: () => settings.save({ ...toggled(current, id) }) }));
  }

  #toggleLogin(): void {
    const { login } = this.#deps;
    login.set(!login.isOn);
    this.#fill();
  }
}
