/** For an app's build: what the pet sees of the desktop. `openDesktop` loads what comes of it. */
import { join } from "node:path";

import type { NodeAddon } from "@oren/packaging/nodeAddon";

export const DESKTOP_ADDON: NodeAddon = { name: "desktop", folder: join(import.meta.dir, "..", "..", "native"), frameworks: ["Cocoa"], libraries: ["user32", "dwmapi"] };
