/**
 * What the pet can know about the desktop. On macOS and Windows an addon tells
 * (native/desktop.mm, native/desktop.cpp). Elsewhere it knows of no other
 * windows, and stands on the bottom of the screen.
 */
import { loadAddon } from "@oren/packaging/loadAddon";

import { type SeenByWindows, desktopOfWindows } from "./desktopWindows";
import type { Box, SeenWindow } from "./surfaces";

export type MouseNews = (kind: "tap" | "wheel", value: number) => void;

export interface Desktop {
  dock(): Box | null;
  /** Front to back; null where nobody can tell. */
  windows(): (SeenWindow & { readonly isOurs: boolean })[] | null;
  /** The screen that a film or a game fills, where the pet's window would be on top of it. */
  fullScreen?(): Box | null;
  /** Clicks and turns of the wheel, wherever they land. `tap` tells the button: 0 left, 1 right, 2 middle. */
  listen(onMouse: MouseNews): void;
  unlisten(): void;
  /** Keeps a window on the screen when its app is hidden. */
  stayShown(windowHandle: Buffer): void;
}

const UNKNOWN: Desktop = { dock: () => null, windows: () => null, listen: () => {}, unlisten: () => {}, stayShown: () => {} };

function load(addonPath: string): Desktop {
  if (process.platform === "darwin") return loadAddon<Desktop>(addonPath);
  if (process.platform === "win32") return desktopOfWindows(loadAddon<SeenByWindows>(addonPath));
  return UNKNOWN;
}

/** `addonPath` is where the app's build put the compiled addon (addon.ts). */
export function openDesktop(addonPath: string): Desktop {
  try {
    return load(addonPath);
  } catch (error) {
    console.error(`[pet] cannot see the desktop: ${String(error)}`);
    return UNKNOWN;
  }
}
