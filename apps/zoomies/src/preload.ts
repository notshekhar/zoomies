import { contextBridge, ipcRenderer } from "electron";

import { petBridge } from "pet-engine/desktop/bridge";

import { APP_CHANNELS, DEV_BUILD_FLAG, type ZoomiesBridge } from "./settingsBridge";

const bridge: ZoomiesBridge = {
  pet: petBridge(process.argv.includes(DEV_BUILD_FLAG)),
  app: {
    version: () => ipcRenderer.invoke(APP_CHANNELS.version),
    opensAtLogin: () => ipcRenderer.invoke(APP_CHANNELS.readLogin),
    openAtLogin: (isOn) => ipcRenderer.invoke(APP_CHANNELS.setLogin, isOn),
    surprise: () => ipcRenderer.invoke(APP_CHANNELS.surprise),
    draw: () => ipcRenderer.invoke(APP_CHANNELS.draw),
  },
};
contextBridge.exposeInMainWorld("zoomies", bridge);
