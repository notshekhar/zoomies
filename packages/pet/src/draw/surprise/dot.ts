import type { Dot } from "../../engine/surprises/dot";
import { type Camera, look } from "../camera";
import { disc } from "../trace";
import type { GlassBox } from "./index";

const GLOW = 12;

export function dotBox({ x, y }: Dot, camera: Camera): GlassBox {
  const [, floor] = look(camera, [x, y, 0]);
  return { left: x - GLOW, right: x + GLOW, top: floor - GLOW, bottom: floor + GLOW };
}

export function drawDot(ink: CanvasRenderingContext2D, { x, y }: Dot, camera: Camera): void {
  const [px, py] = look(camera, [x, y + 2.4, 0]);
  const glow = ink.createRadialGradient(px, py, 0, px, py, GLOW);
  glow.addColorStop(0, "rgb(255 40 40 / 0.65)");
  glow.addColorStop(1, "rgb(255 40 40 / 0)");
  ink.fillStyle = glow;
  ink.fillRect(px - GLOW, py - GLOW, GLOW * 2, GLOW * 2);
  ink.fillStyle = "#ff2d2d";
  disc(ink, px, py, 2.9, 2.2);
  ink.fillStyle = "#ffd9d4";
  disc(ink, px, py, 1.3, 0.95);
}
