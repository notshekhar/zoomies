/** Things made of several parts, with one light line round all of them together, as everything on the desktop has. */
import { OUTLINE_INK } from "./painter";

type Ink = CanvasRenderingContext2D;
type Color = string | CanvasGradient;

export interface Parts {
  /** A filled shape. */
  fill(color: Color, path: (ink: Ink) => void): void;
  /** A line, so many cm wide. */
  line(color: Color, wide: number, path: (ink: Ink) => void): void;
  /** What is only on it, and has no outline: a shine, a face. */
  detail(draw: (ink: Ink) => void): void;
}

const OUTLINE = 0.85;

/** `draw` is called twice: for the line round it, and for the thing itself. */
export function sticker(ink: Ink, draw: (parts: Parts) => void): void {
  ink.save();
  ink.lineJoin = ink.lineCap = "round";
  const trace = (path: (ink: Ink) => void): void => {
    ink.beginPath();
    path(ink);
  };
  draw({
    fill(_color, path) {
      trace(path);
      ink.strokeStyle = OUTLINE_INK;
      ink.lineWidth = OUTLINE * 2;
      ink.stroke();
    },
    line(_color, wide, path) {
      trace(path);
      ink.strokeStyle = OUTLINE_INK;
      ink.lineWidth = wide + OUTLINE * 2;
      ink.stroke();
    },
    detail() {},
  });
  draw({
    fill(color, path) {
      trace(path);
      ink.fillStyle = color;
      ink.fill();
    },
    line(color, wide, path) {
      trace(path);
      ink.strokeStyle = color;
      ink.lineWidth = wide;
      ink.stroke();
    },
    detail(only) {
      ink.save();
      only(ink);
      ink.restore();
    },
  });
  ink.restore();
}

/** From one color to the next, over a line. */
export function shade(ink: Ink, [x0, y0, x1, y1]: readonly [number, number, number, number], ...colors: readonly string[]): CanvasGradient {
  const gradient = ink.createLinearGradient(x0, y0, x1, y1);
  colors.forEach((color, i) => gradient.addColorStop(i / (colors.length - 1), color));
  return gradient;
}

/** Light that has no edge. */
export function glow(ink: Ink, x: number, y: number, wide: number, color: string, strength: number): void {
  const light = ink.createRadialGradient(x, y, 0, x, y, wide);
  light.addColorStop(0, `rgb(${color} / ${strength})`);
  light.addColorStop(1, `rgb(${color} / 0)`);
  ink.fillStyle = light;
  ink.fillRect(x - wide, y - wide, wide * 2, wide * 2);
}

export const oval = (x: number, y: number, wide: number, tall = wide, turned = 0) => (ink: Ink): void => ink.ellipse(x, y, wide, tall, turned, 0, Math.PI * 2);
export const lines = (...points: readonly (readonly [number, number])[]) => (ink: Ink): void => points.forEach(([x, y], i) => (i ? ink.lineTo(x, y) : ink.moveTo(x, y)));
export const shapeOf = (...points: readonly (readonly [number, number])[]) => (ink: Ink): void => {
  lines(...points)(ink);
  ink.closePath();
};
export const plate = (x: number, y: number, wide: number, tall: number, round = 0.5) => (ink: Ink): void => ink.roundRect(x, y, wide, tall, round);
