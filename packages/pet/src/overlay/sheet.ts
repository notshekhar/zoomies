/** One canvas on the page, no larger than what is on it. */

/** A canvas whose size changes grows in steps of this many points, so that it is not made anew all the time. */
const SIZE_STEP = 64;
export const grown = (points: number): number => Math.ceil(points / SIZE_STEP) * SIZE_STEP;

export class Sheet {
  readonly #canvas = document.createElement("canvas");
  readonly ink: CanvasRenderingContext2D;

  constructor(name: string, parent: HTMLElement) {
    this.#canvas.className = name;
    const ink = this.#canvas.getContext("2d");
    if (!ink) throw new Error("There is no canvas to draw a pet on");
    this.ink = ink;
    parent.append(this.#canvas);
  }

  /** Empty, at a place of the page, and as sharp as the screen. */
  prepare(x: number, y: number, width: number, height: number, density: number): void {
    const [across, down] = [Math.ceil(width * density), Math.ceil(height * density)];
    if (this.#canvas.width !== across || this.#canvas.height !== down) {
      Object.assign(this.#canvas, { width: across, height: down });
      Object.assign(this.#canvas.style, { width: `${across / density}px`, height: `${down / density}px` });
    }
    this.#canvas.style.transform = `translate(${x}px, ${y}px)`;
    this.ink.setTransform(density, 0, 0, density, 0, 0);
    this.ink.clearRect(0, 0, width, height);
  }

  remove(): void {
    this.#canvas.remove();
  }

  putBehind(isBehind: boolean): void {
    this.#canvas.style.zIndex = isBehind ? "0" : "2";
  }
}
