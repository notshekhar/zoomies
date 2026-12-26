/** The desktop of Microsoft Windows, as native/desktop.cpp sees it. */
import { screen } from "electron";

import type { Desktop } from "./desktop";
import type { Box } from "./surfaces";

/** In the screen's own pixels. */
export type SeenByWindows = Required<Pick<Desktop, "fullScreen" | "listen" | "unlisten">> & { windows(): NonNullable<ReturnType<Desktop["windows"]>> };

const inPoints = <T extends Box>(seen: T): T => ({ ...seen, ...screen.screenToDipRect(null, seen as Electron.Rectangle) });

export const desktopOfWindows = (seen: SeenByWindows): Desktop => ({
  // The taskbar is what the pet's window ends at, so its edge is the bottom of the screen already.
  dock: () => null,
  windows: () => seen.windows().map(inPoints),
  fullScreen: () => {
    const box = seen.fullScreen();
    return box && inPoints(box);
  },
  listen: (onMouse) => seen.listen(onMouse),
  unlisten: () => seen.unlisten(),
  // Windows has no hidden apps.
  stayShown: () => {},
});
