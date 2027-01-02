/** What the pets can stand on: the page's own panels, as they lie in the window right now. */
import type { PetSurface } from "pet-engine";

/** A pet on something higher up than this would have its head out of the window, so it lets go and falls. */
const CEILING = 64;
/** Something that comes up from below counts once it is this far over the Dock. Before that the two are one step. */
const OVER_DOCK = 40;

export interface Visible {
  /** How high the window is, and where the Dock in it begins. */
  readonly height: number;
  readonly dockTop: number;
}

export const isWithinReach = (top: number, { dockTop }: Visible): boolean => top > CEILING && top < dockTop - OVER_DOCK;

const surfaceOf = (id: string, { left, right, top }: DOMRect): PetSurface => ({ id, from: left, to: right, top });

/** Everything marked `data-ledge`, with the Dock as their home and the bottom of the window as the ground. */
export class Ledges {
  readonly #dock: HTMLElement;
  readonly #marked = [...document.querySelectorAll<HTMLElement>("[data-ledge]")];

  constructor(dock: HTMLElement) {
    this.#dock = dock;
  }

  get visible(): Visible {
    return { height: window.innerHeight, dockTop: this.#dock.getBoundingClientRect().top };
  }

  /** `more`: what else there is, wherever it is. */
  surfaces(more: readonly PetSurface[] = []): readonly PetSurface[] {
    const { visible } = this;
    const panels = this.#marked.map((element) => surfaceOf(element.dataset.ledge!, element.getBoundingClientRect()));
    const ground: PetSurface = { id: "ground", from: 0, to: document.documentElement.clientWidth, top: visible.height };
    const dock = { ...surfaceOf("dock", this.#dock.getBoundingClientRect()), isHome: true };
    return [ground, dock, ...[...panels, ...more].filter(({ top }) => isWithinReach(top, visible))];
  }
}

/** The engine takes a pet along on what moves no further than this at once, in points. */
const RIDES = 24;
/** What goes further than so many of those in one frame is no scrolling but a jump, and nobody can hold on. */
const MOST_STEPS = 6;

/** The same move in steps that the pets can ride on. The last one is `after` itself. */
export function inSteps(before: readonly PetSurface[], after: readonly PetSurface[]): readonly (readonly PetSurface[])[] {
  const cameFrom = new Map(before.map((one) => [one.id, one]));
  const moved = after.map(({ id, top }) => Math.abs(top - (cameFrom.get(id)?.top ?? top)));
  const steps = Math.ceil(Math.max(0, ...moved) / RIDES);
  if (steps <= 1 || steps > MOST_STEPS) return [after];
  const at = (part: number): readonly PetSurface[] =>
    after.map((one) => {
      const from = cameFrom.get(one.id)?.top ?? one.top;
      return { ...one, top: from + (one.top - from) * part };
    });
  return [...Array.from({ length: steps - 1 }, (_, i) => at((i + 1) / steps)), after];
}
