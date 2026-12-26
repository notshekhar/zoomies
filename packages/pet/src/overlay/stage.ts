/**
 * Draws the pets and their wool, each on a small canvas that moves with it. One
 * canvas as large as the screen would be redrawn in full for every step.
 */
import type { Pet } from "../engine/pet";
import { PET_SHEET, drawPet, petCorner } from "../draw/pet";
import { type View, inWorld } from "../draw/camera";
import { PetPainter } from "../draw/painter";
import { drawWool, woolBox } from "../draw/wool";
import type { PetLife } from "./life";
import { Sheet, grown } from "./sheet";
import { SurpriseSheets } from "./surpriseSheets";

/** Seconds after which wool that lies still need not be drawn again. */
const STILL_AFTER = 0.3;

export class Stage {
  readonly #painter = new PetPainter();
  readonly #parent: HTMLElement;
  readonly #surprise: SurpriseSheets;
  #places: Place[] = [];

  constructor(parent: HTMLElement) {
    this.#parent = parent;
    this.#surprise = new SurpriseSheets(parent);
  }

  draw({ pets, view, surprise }: PetLife, density: number, showsSkeleton: boolean): void {
    this.#surprise.draw(surprise, view, density);
    while (this.#places.length < pets.length) this.#places.push(new Place(this.#parent, this.#painter, this.#places.length));
    for (const place of this.#places.splice(pets.length)) place.remove();
    pets.forEach((pet, i) => this.#places[i]!.draw(pet, view, density, showsSkeleton));
  }
}

/** Where one pet and its wool are drawn. */
class Place {
  readonly #painter: PetPainter;
  /** Which of them it is: that is the colour of its wool. */
  readonly #number: number;
  readonly #wool: Sheet;
  readonly #pet: Sheet;
  /** The wool that lies where it was last drawn. */
  #settled: Pet["wool"] | null = null;

  constructor(parent: HTMLElement, painter: PetPainter, number: number) {
    this.#number = number;
    this.#painter = painter;
    this.#wool = new Sheet("wool", parent);
    this.#pet = new Sheet("pet", parent);
  }

  remove(): void {
    this.#wool.remove();
    this.#pet.remove();
  }

  draw(pet: Pet, view: View, density: number, showsSkeleton: boolean): void {
    this.#drawWool(pet, view, density);
    const corner = petCorner(pet, view);
    const size = PET_SHEET * view.scale;
    this.#pet.prepare(corner.x, corner.y, size, size, density);
    drawPet(this.#pet.ink, pet, view, this.#painter, showsSkeleton);
  }

  #drawWool(pet: Pet, view: View, density: number): void {
    this.#wool.putBehind(!pet.hasWool && pet.wool.z < pet.z - 2);
    if (this.#settled === pet.wool && pet.wool.still > STILL_AFTER) return;
    this.#settled = pet.wool.still > STILL_AFTER ? pet.wool : null;
    const { left, top, right, bottom } = woolBox(pet, view.camera);
    const corner = { x: view.left + (left - view.camera.x) * view.scale, y: view.floor + top * view.scale };
    this.#wool.prepare(corner.x, corner.y, grown((right - left) * view.scale), grown((bottom - top) * view.scale), density);
    inWorld(this.#wool.ink, view, corner, () => drawWool(this.#wool.ink, pet, view.camera, this.#number));
  }
}
