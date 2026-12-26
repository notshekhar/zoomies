/** Where a surprise is drawn: one part behind the pets, and one in front of them, so that they are in the middle of it. */
import { type View, inWorld } from "../draw/camera";
import { type Layer, drawSurprise, surpriseBox } from "../draw/surprise";
import type { Surprise } from "../engine/surprises";
import { Sheet, grown } from "./sheet";

const LAYERS: readonly Layer[] = ["behind", "before"];

export class SurpriseSheets {
  readonly #parent: HTMLElement;
  #sheets: readonly { readonly layer: Layer; readonly sheet: Sheet }[] = [];

  constructor(parent: HTMLElement) {
    this.#parent = parent;
  }

  draw(surprise: Surprise | null, view: View, density: number): void {
    if (!surprise) return this.#clear();
    if (!this.#sheets.length) this.#sheets = LAYERS.map((layer) => ({ layer, sheet: new Sheet(layer, this.#parent) }));
    const { camera, scale } = view;
    const { left, top, right, bottom } = surpriseBox(surprise, camera);
    const corner = { x: view.left + (left - camera.x) * scale, y: view.floor + top * scale };
    for (const { layer, sheet } of this.#sheets) {
      sheet.prepare(corner.x, corner.y, grown((right - left) * scale), grown((bottom - top) * scale), density);
      inWorld(sheet.ink, view, corner, () => drawSurprise(sheet.ink, surprise, camera, layer));
    }
  }

  #clear(): void {
    for (const { sheet } of this.#sheets) sheet.remove();
    this.#sheets = [];
  }
}
