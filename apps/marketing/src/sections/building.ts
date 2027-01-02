/** The plot: a piece of the page with the app's own floors, stairs and clouds on it, and the app's own bar to draw more. */
import { Drawing, type PetRoom, type PetSurface } from "pet-engine";
import { find, press } from "../find";

type Painted = Drawing["things"][number];
type At = readonly [x: number, y: number];

/** The bar of the engine is a little narrower than this, as in sections.css. */
const ROOM_FOR_BAR = 680;
/** The engine's own name for what somebody has drawn. */
const KEPT_AS = "pet-engine.drawn";

/** What stands there before anybody draws. `x` and `wide` are parts of the plot's width; the rest is in points. */
const FURNITURE = [
  { kind: "tower", look: "wood", x: 0.07, y: 150, wide: 0.2, high: 210 },
  { kind: "floor", look: "cloud", x: 0.2, y: 84, wide: 0.24, high: 0 },
  { kind: "stairs", look: "grass", x: 0.37, y: 168, wide: 0.34, high: 176 },
  { kind: "box", look: "candy", x: 0.78, y: 270, wide: 0.15, high: 96 },
] as const;
const FURNITURE_ON_A_PHONE = [
  { kind: "tower", look: "wood", x: 0.06, y: 150, wide: 0.42, high: 210 },
  { kind: "floor", look: "cloud", x: 0.52, y: 96, wide: 0.4, high: 0 },
  { kind: "box", look: "candy", x: 0.56, y: 274, wide: 0.37, high: 86 },
] as const;

/** Nothing of it is kept for the next visit: then the furniture is back. */
function furnishedShelf(width: number): Pick<Storage, "getItem" | "setItem"> {
  const furniture = width < ROOM_FOR_BAR ? FURNITURE_ON_A_PHONE : FURNITURE;
  const things = furniture.map((one, id) => ({ ...one, id, x: one.x * width, wide: one.wide * width }));
  const kept = new Map([[KEPT_AS, JSON.stringify(things)]]);
  return { getItem: (name) => kept.get(name) ?? null, setItem: (name, value) => void kept.set(name, value) };
}

/** One canvas over the whole plot, drawn again when something on it is not as it was. */
class Easel {
  readonly #canvas = document.createElement("canvas");
  #shown = "";

  constructor(plot: HTMLElement) {
    plot.append(this.#canvas);
  }

  show(all: readonly Painted[], width: number, height: number): void {
    const density = devicePixelRatio;
    const now = JSON.stringify([all, width, height, density]);
    if (now === this.#shown) return;
    this.#shown = now;
    Object.assign(this.#canvas, { width: width * density, height: height * density });
    const ink = this.#canvas.getContext("2d")!;
    for (const { x, y, draw } of all) {
      ink.setTransform(density, 0, 0, density, x * density, y * density);
      draw(ink);
    }
  }
}

export class Building {
  readonly #plot = find("#plot");
  readonly #button = find("#draw");
  readonly #easel = new Easel(this.#plot);
  #drawing = this.#newDrawing();

  constructor() {
    this.#button.addEventListener("click", () => this.#drawing.toggle());
    this.#plot.addEventListener("pointerdown", (event) => this.#down(event));
    window.addEventListener("pointermove", (event) => this.#drag((at) => this.#drawing.move(at, this.#room), event));
    window.addEventListener("pointerup", (event) => this.#drag((at) => this.#drawing.up(at, this.#room), event));
    window.addEventListener("keydown", ({ key }) => key === "Escape" && this.#drawing.isDrawing && this.#drawing.toggle());
    new ResizeObserver(() => this.#refurnish()).observe(this.#plot);
    this.#show();
  }

  /** What there is to stand on, in points from the window's top left. */
  get surfaces(): readonly PetSurface[] {
    const { top } = this.#plot.getBoundingClientRect();
    return this.#drawing.with(this.#room).surfaces.map((one) => ({ ...one, top: one.top + top }));
  }

  get #room(): PetRoom {
    const { clientWidth: width, clientHeight: height } = this.#plot;
    return { width, height, surfaces: [] };
  }

  #newDrawing(): Drawing {
    const { clientWidth } = this.#plot;
    return new Drawing({ shelf: furnishedShelf(clientWidth), changed: () => this.#show(), toggled: () => this.#show() });
  }

  /** In a window of another width, nothing that was drawn would be where it was. */
  #refurnish(): void {
    const isOpen = this.#drawing.isDrawing;
    this.#drawing = this.#newDrawing();
    if (isOpen && this.#plot.clientWidth >= ROOM_FOR_BAR) this.#drawing.toggle();
    this.#show();
  }

  #at({ clientX, clientY }: PointerEvent): At {
    const { left, top } = this.#plot.getBoundingClientRect();
    return [clientX - left, clientY - top];
  }

  #down(event: PointerEvent): void {
    if (!this.#drawing.isDrawing || event.button !== 0) return;
    event.preventDefault();
    this.#drawing.down(this.#at(event), this.#plot.clientWidth);
    this.#show();
  }

  #drag(go: (at: At) => void, event: PointerEvent): void {
    if (!this.#drawing.isDrawing) return;
    go(this.#at(event));
    this.#show();
  }

  #show(): void {
    const drawing = this.#drawing;
    const { clientWidth: width, clientHeight: height } = this.#plot;
    this.#plot.classList.toggle("is-drawing", drawing.isDrawing);
    press(this.#button, drawing.isDrawing);
    this.#button.textContent = drawing.isDrawing ? "Done drawing" : "Draw something";
    this.#easel.show([...drawing.things, ...drawing.grips, ...drawing.bar(width)], width, height);
  }
}
