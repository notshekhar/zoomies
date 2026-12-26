/**
 * The pointer and the pet. The shell says where the pointer is, wherever it
 * is; the page itself only hears of buttons, and only while it has asked for
 * the mouse. It asks while the pointer is on something of the pet's, so every
 * other click goes where it always went.
 */
import type { PetBridge } from "../protocol";
import type { Pet } from "../engine/pet";
import type { PetLife, Touched } from "./life";
import { spotAt } from "./room";

/** What the first one says is no part of a pet, but can be clicked too. */
type Over = Touched | { readonly what: "bubble"; readonly pet: null };

type At = readonly [x: number, y: number];

export interface TouchDeps {
  readonly life: () => PetLife | null;
  readonly shell: Pick<PetBridge, "catchMouse">;
  /** Whether a point is on what the pet says. */
  readonly isOnBubble: (at: At) => boolean;
  /** A pet was clicked, or what the first one says: then it is null. */
  readonly onClick: (pet: Pet | null) => void;
}

/** A press that has moved less than this many points is a click, not a grab. */
const GRAB_AFTER = 4;
/** Which paws a button moves: left, right, middle. */
const BUTTON_PAWS: readonly (readonly number[])[] = [[0], [1], [0, 1]];
/** This many points of wheel turn a rolled-up pet by one. */
const WHEEL_POINTS = 30;
const FASTEST_WHEEL = 2;
/** Between two looks at the pointer, in points, and in points a second. */
const FLICK = { far: 90, speed: 5200 } as const;

export class Touch {
  readonly #deps: TouchDeps;
  #at: At = [-1, -1];
  #movedAt = 0;
  #over: Over | null = null;
  #press: { readonly over: Over; readonly from: At; isHolding: boolean } | null = null;
  #hasMouse = false;

  constructor(deps: TouchDeps) {
    this.#deps = deps;
  }

  get isOverPet(): boolean {
    return this.#over !== null && this.#over.what !== "wool";
  }

  #follows(life: PetLife): boolean {
    return life.world.depth > 0;
  }

  /** Says once more where the pointer is, to a pet that only now cares. */
  moveAgain(): void {
    this.move(this.#at);
  }

  /** The pointer moved, or the pet did under it. */
  move(at: At): void {
    const life = this.#deps.life();
    if (!life) return;
    const [x, y] = at;
    const far = Math.hypot(x - this.#at[0], y - this.#at[1]);
    this.#at = at;
    this.look();
    if (this.#isSudden(far)) life.startle(x, y);
    const spot = spotAt(life.view, x, y);
    if (this.#follows(life)) life.tell({ kind: "point", x: spot.x, z: spot.z });
    else if (this.#press) this.#drag(life, spot);
    else if (this.#over?.what === "pet") life.tell({ kind: "stroke", far: far / life.view.scale }, this.#over.pet);
  }

  /** A flick across the screen, and nothing that a hand does all day long. */
  #isSudden(far: number): boolean {
    const now = performance.now();
    const seconds = (now - this.#movedAt) / 1000;
    this.#movedAt = now;
    return !this.#press && far > FLICK.far && far / seconds > FLICK.speed;
  }

  #drag(life: PetLife, { x, y }: { readonly x: number; readonly y: number }): void {
    const press = this.#press;
    if (!press || press.over.what === "bubble") return;
    const { what, pet } = press.over;
    if (press.isHolding) return life.tell({ kind: "move", x, y }, pet);
    if (Math.hypot(this.#at[0] - press.from[0], this.#at[1] - press.from[1]) < GRAB_AFTER) return;
    press.isHolding = true;
    life.tell({ kind: "grab", what, x, y }, pet);
  }

  /** Finds what the pointer is on, and has the mouse sent here or past us. */
  look(): void {
    const life = this.#deps.life();
    this.#over = life ? this.#overIn(life) : null;
    const wantsMouse = this.#over !== null || this.#press !== null;
    document.documentElement.style.cursor = this.#press?.isHolding ? "grabbing" : this.#over?.what === "bubble" ? "pointer" : this.#over ? "grab" : "";
    if (wantsMouse === this.#hasMouse) return;
    this.#hasMouse = wantsMouse;
    void this.#deps.shell.catchMouse(wantsMouse);
  }

  #overIn(life: PetLife): Over | null {
    if (this.#deps.isOnBubble(this.#at)) return { what: "bubble", pet: null };
    const touched = life.touchedAt(...this.#at);
    // A pet that follows the pointer is always under it. Clicks have to go through it.
    return this.#follows(life) && touched?.what === "pet" ? null : touched;
  }

  down(): void {
    const life = this.#deps.life();
    this.look();
    if (!life || !this.#over) return;
    this.#press = { over: this.#over, from: this.#at, isHolding: false };
    if (this.#follows(life) && this.#over.what === "wool") life.tell({ kind: "pull", isOn: true }, this.#over.pet);
  }

  up(): void {
    const press = this.#press;
    const life = this.#deps.life();
    this.#press = null;
    if (press && life) {
      const { what, pet } = press.over;
      if (this.#follows(life) && what === "wool") life.tell({ kind: "pull", isOn: false }, pet);
      else if (press.isHolding && pet) life.tell({ kind: "drop" }, pet);
      else if (what !== "wool") this.#deps.onClick(pet);
    }
    this.look();
  }

  /** A click anywhere on the screen: a pet that follows the pointer pats the place. */
  tap(button: number): void {
    const life = this.#deps.life();
    const legs = BUTTON_PAWS[button];
    if (life && legs && this.#follows(life) && !this.#over && !this.#press) life.tell({ kind: "tap", legs });
  }

  wheel(by: number): void {
    const life = this.#deps.life();
    if (!life || !this.#follows(life)) return;
    const turns = Math.max(-FASTEST_WHEEL, Math.min(FASTEST_WHEEL, by / WHEEL_POINTS));
    for (const pet of life.pets) life.tell({ kind: "wheel", by: turns }, pet);
  }
}
