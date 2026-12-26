import type { Treat } from "../../engine/surprises/treat";
import { clamp } from "../../engine/vectors";
import { type Camera, look } from "../camera";
import { OUTLINE_INK } from "../painter";
import { disc } from "../trace";
import type { GlassBox } from "./index";

/** So far round its middle it can be seen, in cm. */
const REACH = 14;
/** They are drawn small, and shown this much larger. */
const LARGER = 1.3;

export function treatBox({ x, y, floor }: Treat, camera: Camera): GlassBox {
  const [, middle] = look(camera, [x, y, 0]);
  const [, bottom] = look(camera, [x, Math.max(floor, y - 80), 0]);
  return { left: x - REACH, right: x + REACH, top: middle - REACH, bottom: Math.max(bottom, middle) + REACH };
}

type Ink = CanvasRenderingContext2D;

function shape(ink: Ink, color: string, draw: () => void): void {
  ink.beginPath();
  draw();
  ink.fillStyle = color;
  ink.fill();
}

const fish = (ink: Ink, color = "#6fa8d6", belly = "#d9ecf7"): void => {
  shape(ink, color, () => { ink.moveTo(3.6, 0); ink.lineTo(8, -3.4); ink.quadraticCurveTo(6.6, 0, 8, 3.4); ink.closePath(); });
  shape(ink, color, () => ink.ellipse(-1, 0, 6.2, 3.1, 0, 0, Math.PI * 2));
  shape(ink, belly, () => ink.ellipse(-1.2, 0.9, 5, 1.9, 0, 0, Math.PI));
};
const drumstick = (ink: Ink, meat = "#b8703a", bone = "#f7efdf"): void => {
  shape(ink, bone, () => ink.roundRect(1.5, -0.9, 5.6, 1.8, 0.9));
  shape(ink, bone, () => { ink.arc(7.2, -1, 1.25, 0, Math.PI * 2); ink.moveTo(8.4, 1); ink.arc(7.2, 1, 1.25, 0, Math.PI * 2); });
  shape(ink, meat, () => { ink.moveTo(4, 0); ink.bezierCurveTo(2, -4.6, -8, -4.8, -7.4, 0.2); ink.bezierCurveTo(-7, 4.8, 1.6, 4, 4, 0); });
};
const carrot = (ink: Ink, root = "#ee8a35", green = "#6da84c"): void => {
  for (const turn of [-0.5, 0, 0.5]) shape(ink, green, () => ink.ellipse(6.4, turn * 3.2, 2.8, 0.85, turn, 0, Math.PI * 2));
  shape(ink, root, () => { ink.moveTo(-8, 0.4); ink.quadraticCurveTo(2, -4.6, 4.6, -2); ink.quadraticCurveTo(5.6, 0, 4.6, 2); ink.quadraticCurveTo(2, 4, -8, 0.4); });
};
const donut = (ink: Ink, dough = "#d9a05f", icing = "#f08bb0"): void => {
  const ring = (wide: number, hole: number): void => { ink.arc(0, 0, wide, 0, Math.PI * 2); ink.arc(0, 0, hole, 0, Math.PI * 2, true); };
  shape(ink, dough, () => ring(5.2, 1.5));
  shape(ink, icing, () => ring(4.4, 2));
};

/** What makes it more than a shape. */
const DETAILS: Record<Treat["food"], (ink: Ink) => void> = {
  fish(ink) {
    ink.fillStyle = "#fff";
    disc(ink, -4.6, -0.8, 1);
    ink.fillStyle = "#23262d";
    disc(ink, -4.7, -0.8, 0.55);
    ink.strokeStyle = "#4a7fab";
    ink.lineWidth = 0.4;
    for (const x of [-2, 0, 2]) {
      ink.beginPath();
      ink.arc(x - 1, 0, 1.6, -0.9, 0.9);
      ink.stroke();
    }
  },
  drumstick(ink) {
    ink.fillStyle = "rgb(255 214 160 / 0.5)";
    ink.beginPath();
    ink.ellipse(-3.6, -1.7, 2.3, 0.8, -0.25, 0, Math.PI * 2);
    ink.fill();
  },
  carrot(ink) {
    ink.strokeStyle = "#c96a1e";
    ink.lineWidth = 0.45;
    for (const [x, y] of [[1.8, -2.2], [-1, 1.2], [-3.4, -1]] as const) {
      ink.beginPath();
      ink.moveTo(x, y);
      ink.lineTo(x + 0.3, y + 1.3);
      ink.stroke();
    }
  },
  donut(ink) {
    const colors = ["#fff", "#ffd84d", "#6fc3f0", "#8bd17c"];
    ink.lineWidth = 0.6;
    ink.lineCap = "round";
    for (let i = 0; i < 9; i++) {
      const turn = i * 2.4;
      const far = 2.7 + (i % 3) * 0.5;
      const [x, y] = [Math.cos(turn) * far, Math.sin(turn) * far];
      ink.strokeStyle = colors[i % colors.length]!;
      ink.beginPath();
      ink.moveTo(x, y);
      ink.lineTo(x + Math.cos(i) * 0.8, y + Math.sin(i) * 0.8);
      ink.stroke();
    }
  },
};
const SHAPES: Record<Treat["food"], (ink: Ink, ...colors: string[]) => void> = { fish, drumstick, carrot, donut };

/** The light line round it that everything on the desktop has. */
function drawOutline(ink: Ink, food: Treat["food"]): void {
  for (let i = 0; i < 12; i++) {
    const turn = (i / 12) * Math.PI * 2;
    ink.save();
    ink.translate(Math.cos(turn) * 0.8, Math.sin(turn) * 0.8);
    SHAPES[food](ink, OUTLINE_INK, OUTLINE_INK);
    ink.restore();
  }
}

/** Half as long as the longest of them, as they are drawn. */
const HALF = 10;

/** What is left of it, with the marks of teeth where the rest was. */
function clipToLeft(ink: Ink, left: number): void {
  if (left >= 1) return;
  const edge = -HALF + HALF * 2 * left;
  ink.beginPath();
  ink.moveTo(-HALF, -HALF);
  ink.lineTo(edge, -HALF);
  for (let y = -HALF; y < HALF; y += 2.2) ink.quadraticCurveTo(edge - 1.8, y + 1.1, edge, y + 2.2);
  ink.lineTo(-HALF, HALF);
  ink.closePath();
  ink.clip();
}

export function drawTreat(ink: Ink, { food, x, y, floor, turned, left }: Treat, camera: Camera): void {
  const near = clamp(1 - (y - floor) / 80, 0, 1);
  const [sx, sy] = look(camera, [x, floor, 0]);
  ink.fillStyle = `rgb(0 0 0 / ${0.24 * near * left})`;
  disc(ink, sx, sy, 6.5, 1.5);
  const [px, py] = look(camera, [x, y, 0]);
  ink.save();
  ink.translate(px, py);
  ink.rotate(turned);
  ink.scale(LARGER, LARGER);
  clipToLeft(ink, left);
  drawOutline(ink, food);
  SHAPES[food](ink);
  DETAILS[food](ink);
  ink.restore();
}
