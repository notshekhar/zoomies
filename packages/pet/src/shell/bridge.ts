/** `PetBridge`, for the preload of an app with a pet. */
import { ipcRenderer } from "electron";

import type { PetBridge, PetMessage, PetSettings } from "../protocol";
import { PET_CHANNELS } from "./channels";

function listen<T>(channel: string, listener: (value: T) => void): () => void {
  const hear = (_event: unknown, value: T): void => listener(value);
  ipcRenderer.on(channel, hear);
  return () => void ipcRenderer.off(channel, hear);
}

export const petBridge = (isDevBuild: boolean): PetBridge => ({
  isDevBuild,
  settings: () => ipcRenderer.invoke(PET_CHANNELS.settings),
  save: (changes) => ipcRenderer.invoke(PET_CHANNELS.save, changes),
  onSettings: (listener) => listen<PetSettings>(PET_CHANNELS.settingsChanged, listener),
  surprise: () => ipcRenderer.invoke(PET_CHANNELS.surprise),
  ready: () => ipcRenderer.invoke(PET_CHANNELS.ready),
  onMessage: (listener) => listen<PetMessage>(PET_CHANNELS.tell, listener),
  catchMouse: (on) => ipcRenderer.invoke(PET_CHANNELS.catchMouse, on),
});
