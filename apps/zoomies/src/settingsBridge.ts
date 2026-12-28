/** What the settings page can ask of the app, besides the pet's own (pet-engine/desktop/protocol). */
import type { PetBridge } from "pet-engine/desktop/protocol";

/** How a preload is told that the app runs from source: it cannot ask `app.isPackaged`. */
export const DEV_BUILD_FLAG = "--zoomies-dev-build";

export const APP_CHANNELS = { version: "app.version", readLogin: "login.read", setLogin: "login.set", surprise: "app.surprise", draw: "app.draw" } as const;

export interface ZoomiesBridge {
  readonly pet: PetBridge;
  readonly app: {
    version(): Promise<string>;
    /** Null where it cannot be changed. */
    opensAtLogin(): Promise<boolean | null>;
    openAtLogin(isOn: boolean): Promise<void>;
    /** Whatever there is. */
    surprise(): Promise<void>;
    /** To begin with drawing floors and boxes, or to be done with it. */
    draw(): Promise<void>;
  };
}

declare global {
  interface Window {
    readonly zoomies: ZoomiesBridge;
  }
}
