import { type Balloon, POPS_FOR } from "../../engine/surprises/balloon";
import { type Camera, look } from "../camera";
import { oval, shapeOf, sticker } from "../sticker";
import type { GlassBox } from "./index";

const COLORS = [["#ff7d8c", "#d92f4b"], ["#7cc0ff", "#2f79d9"], ["#ffd56b", "#e09a17"], ["#b79bff", "#7146d6"]] as const;
const WIDE = 13;
const TALL = 16;

export function balloonBox({ x, y, end: [endX, endY] }: Balloon, camera: Camera): GlassBox {
  const [, middle] = look(camera, [x, y, 0]);
  const [, low] = look(camera, [endX, endY, 0]);
  return { left: Math.min(x - WIDE, endX) - 14, right: Math.max(x + WIDE, endX) + 14, top: middle - TALL - 14, bottom: Math.max(low, middle + TALL) + 6 };
}

export function drawBalloon(ink: CanvasRenderingContext2D, balloon: Balloon, camera: Camera): void {
  const { x, y, end, hue, vx, part, since, t } = balloon;
  const [px, py] = look(camera, [x, y, 0]);
  const [ex, ey] = look(camera, [end[0], end[1], 0]);
  const [light, dark] = COLORS[Math.floor(hue * COLORS.length)]!;
  if (part === "pops") return drawPop(ink, px, py, since / POPS_FOR, dark);
  const knot = py + TALL + 1;
  sticker(ink, ({ line }) => line("#6a6d78", 0.45, (one) => { one.moveTo(px, knot); one.quadraticCurveTo(px + Math.sin(t * 2.3) * 4, (knot + ey) / 2, ex, ey); }));
  ink.save();
  ink.translate(px, py);
  ink.rotate(-vx * 0.006);
  const rubber = ink.createRadialGradient(-WIDE * 0.35, -TALL * 0.4, 1, 0, 0, TALL * 1.15);
  rubber.addColorStop(0, "#ffffff");
  rubber.addColorStop(0.18, light);
  rubber.addColorStop(1, dark);
  sticker(ink, ({ fill }) => {
    fill(dark, shapeOf([-1.6, TALL + 2.4], [0, TALL - 0.8], [1.6, TALL + 2.4]));
    fill(rubber, (one) => { one.moveTo(0, TALL); one.bezierCurveTo(-WIDE * 0.8, TALL * 0.6, -WIDE * 1.25, -TALL, 0, -TALL); one.bezierCurveTo(WIDE * 1.25, -TALL, WIDE * 0.8, TALL * 0.6, 0, TALL); });
  });
  ink.restore();
}

/** Bits of rubber fly, and a ring of air. */
function drawPop(ink: CanvasRenderingContext2D, x: number, y: number, part: number, color: string): void {
  ink.globalAlpha = 1 - part;
  sticker(ink, ({ fill }) => {
    for (let i = 0; i < 10; i++) {
      const turn = (i / 10) * Math.PI * 2 + 0.3;
      const far = 8 + part * (17 + (i % 3) * 4);
      fill(color, oval(x + Math.cos(turn) * far, y + Math.sin(turn) * far + part * part * 8, 2.6 * (1 - part * 0.5), 1.3, turn + part * 5));
    }
  });
  ink.strokeStyle = "#ffffff";
  ink.lineWidth = 1.4 * (1 - part);
  ink.beginPath();
  oval(x, y, 9 + part * 18)(ink);
  ink.stroke();
  ink.globalAlpha = 1;
}
