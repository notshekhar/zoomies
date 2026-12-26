import type { Ufo } from "../../engine/surprises/ufo";
import { clamp, fraction } from "../../engine/vectors";
import { type Camera, look } from "../camera";
import { glow, oval, shade, sticker } from "../sticker";
import type { GlassBox, Layer } from "./index";

/** Half as wide as the ship, in cm. */
const WIDE = 34;
const BEAM = { top: 9, bottom: 25 } as const;
const BEAM_INK = "134 255 214";
const LAMPS = ["#ffe27a", "#8dffd9", "#ff9ec4", "#9fd0ff"] as const;
const LAMP_COUNT = 9;
const SPARKS = 14;

export function ufoBox({ x, y, floor }: Ufo, camera: Camera): GlassBox {
  const [, middle] = look(camera, [x, y, 0]);
  const [, bottom] = look(camera, [x, floor, 0]);
  return { left: x - WIDE - 14, right: x + WIDE + 14, top: middle - 36, bottom: bottom + 10 };
}

export function drawUfo(ink: CanvasRenderingContext2D, ufo: Ufo, camera: Camera, layer: Layer): void {
  const isBehind = layer === "behind";
  if (ufo.beam) drawBeam(ink, ufo, camera, isBehind);
  if (!isBehind) drawShip(ink, ufo, camera);
}

function cone(ink: CanvasRenderingContext2D, x: number, top: number, bottom: number, wide: number, strength: number): void {
  const across = ink.createLinearGradient(x - BEAM.bottom * wide, 0, x + BEAM.bottom * wide, 0);
  for (const [stop, part] of [[0, 0], [0.22, 0.65], [0.5, 1], [0.78, 0.65], [1, 0]] as const) across.addColorStop(stop, `rgb(${BEAM_INK} / ${part * strength})`);
  ink.fillStyle = across;
  ink.beginPath();
  ink.moveTo(x - BEAM.top * wide, top);
  ink.lineTo(x + BEAM.top * wide, top);
  ink.lineTo(x + BEAM.bottom * wide, bottom);
  ink.ellipse(x, bottom, BEAM.bottom * wide, 5 * wide, 0, 0, Math.PI);
  ink.closePath();
  ink.fill();
}

/** Soft light with a brighter core, a pool of it on the floor, and dust that floats up in it. */
function drawBeam(ink: CanvasRenderingContext2D, { x, y, floor, beam, t }: Ufo, camera: Camera, isBehind: boolean): void {
  const [px, top] = look(camera, [x, y - 6, 0]);
  const [, bottom] = look(camera, [x, floor, 0]);
  const flicker = 1 + Math.sin(t * 31) * 0.04;
  if (isBehind) {
    cone(ink, px, top, bottom, beam, 0.6 * flicker);
    cone(ink, px, top, bottom, beam * 0.45, 0.45 * flicker);
    ink.save();
    ink.translate(px, bottom);
    ink.scale(1, 0.22);
    glow(ink, 0, 0, BEAM.bottom * 1.35 * beam, BEAM_INK, 0.75);
    ink.restore();
  } else cone(ink, px, top, bottom, beam, 0.13);
  for (let i = 0; i < SPARKS; i++) {
    if (i % 2 === 0 !== isBehind) continue;
    const up = fraction(t * (0.22 + fraction(i * 0.37) * 0.2) + i * 0.618);
    const wide = (BEAM.bottom + (BEAM.top - BEAM.bottom) * up) * 0.8 * beam;
    ink.globalAlpha = Math.sin(up * Math.PI) * beam;
    ink.fillStyle = "#f2fffa";
    ink.beginPath();
    oval(px + Math.sin(i * 2.4 + t * 1.3) * wide, bottom + (top - bottom) * up, 0.5 + fraction(i * 0.71) * 0.6)(ink);
    ink.fill();
  }
  ink.globalAlpha = 1;
}

/** A lens of metal: sharp at the rim, high in the middle. */
const hull = (up: number, down: number, wide: number) => (ink: CanvasRenderingContext2D): void => {
  ink.moveTo(-wide, 0);
  ink.bezierCurveTo(-wide * 0.62, -up * 0.55, -wide * 0.42, -up, 0, -up);
  ink.bezierCurveTo(wide * 0.42, -up, wide * 0.62, -up * 0.55, wide, 0);
  ink.bezierCurveTo(wide * 0.62, down * 0.75, wide * 0.4, down, 0, down);
  ink.bezierCurveTo(-wide * 0.4, down, -wide * 0.62, down * 0.75, -wide, 0);
};

const DOME = { wide: 13.5, tall: 14.5, at: -7 } as const;
const dome = (ink: CanvasRenderingContext2D): void => {
  ink.ellipse(0, DOME.at, DOME.wide, DOME.tall, 0, Math.PI, 0);
  ink.closePath();
};

function drawShip(ink: CanvasRenderingContext2D, { x, y, vx, t, beam }: Ufo, camera: Camera): void {
  const [px, py] = look(camera, [x, y, 0]);
  ink.save();
  ink.translate(px, py);
  // It leans into the way it goes, and never hangs quite still.
  ink.rotate(clamp(vx * 0.0017, -0.32, 0.32) + Math.sin(t * 1.9) * 0.035);
  glow(ink, 0, 8, WIDE * 0.95, "150 220 255", 0.35 + beam * 0.25);
  sticker(ink, ({ fill, detail }) => {
    fill(shade(ink, [0, -21, 0, -6], "#d8f6ff", "#8fd4ec"), dome);
    detail(() => {
      ink.beginPath();
      dome(ink);
      ink.clip();
      drawPilot(ink, t, beam);
    });
    fill(shade(ink, [0, -9, 0, 9], "#f3f6ff", "#b9c2de", "#6f7aa3", "#3d4568"), hull(9.5, 9, WIDE));
    detail(() => {
      ink.fillStyle = "rgb(255 255 255 / 0.38)";
      ink.beginPath();
      oval(-4.6, -16, 2.6, 4.6, 0.45)(ink);
      ink.fill();
      drawHull(ink, t, beam);
    });
  });
  ink.restore();
}

function drawHull(ink: CanvasRenderingContext2D, t: number, beam: number): void {
  // The collar the glass sits in, the seam all round, and a shine along the top.
  ink.fillStyle = shade(ink, [-14, 0, 14, 0], "#565f88", "#aab3d4", "#565f88");
  ink.beginPath();
  oval(0, -7.4, 14.6, 2.5)(ink);
  ink.fill();
  ink.strokeStyle = "rgb(45 52 84 / 0.55)";
  ink.lineWidth = 0.7;
  ink.beginPath();
  ink.ellipse(0, -0.6, WIDE - 2.5, 3.4, 0, 0.06, Math.PI - 0.06);
  ink.stroke();
  ink.strokeStyle = "rgb(255 255 255 / 0.75)";
  ink.lineWidth = 0.9;
  ink.beginPath();
  ink.ellipse(-3, -0.5, WIDE - 8, 6.6, 0, Math.PI * 1.1, Math.PI * 1.42);
  ink.stroke();
  // Where the light comes from.
  ink.fillStyle = "#2c3354";
  ink.beginPath();
  oval(0, 7.2, 11, 2.3)(ink);
  ink.fill();
  ink.fillStyle = `rgb(${BEAM_INK} / ${0.35 + beam * 0.65})`;
  ink.beginPath();
  oval(0, 7.4, 8.4, 1.5)(ink);
  ink.fill();
  for (let i = 0; i < LAMP_COUNT; i++) {
    const turn = (i / (LAMP_COUNT - 1) - 0.5) * 2.7;
    const [lx, ly] = [Math.sin(turn) * (WIDE - 6), 0.6 + Math.cos(turn) * 3.6];
    // One light after the other, round and round.
    const isLit = clamp(1.2 - Math.abs(fraction(t * 0.9 - i / LAMP_COUNT) - 0.5) * 4, 0, 1);
    ink.fillStyle = "#2f365a";
    ink.beginPath();
    oval(lx, ly, 1.75, 1.45)(ink);
    ink.fill();
    ink.globalAlpha = 0.45 + isLit * 0.55;
    ink.fillStyle = LAMPS[i % LAMPS.length]!;
    ink.beginPath();
    oval(lx, ly, 1.3, 1.05)(ink);
    ink.fill();
    ink.globalAlpha = 1;
    if (isLit > 0.1) glow(ink, lx, ly, 4.5, "255 244 200", isLit * 0.6);
  }
}

/** Somebody small and green with large eyes, who looks down at what comes up. */
function drawPilot(ink: CanvasRenderingContext2D, t: number, beam: number): void {
  const [bob, down] = [Math.sin(t * 2.6) * 0.5, beam * 0.9];
  const paint = (color: string | CanvasGradient, path: (ink: CanvasRenderingContext2D) => void): void => {
    ink.fillStyle = color;
    ink.beginPath();
    path(ink);
    ink.fill();
  };
  ink.strokeStyle = "#5fae5a";
  ink.lineWidth = 0.6;
  for (const side of [-1, 1]) {
    const tip = [side * (4.4 + Math.sin(t * 3 + side) * 0.5), -20.4 + bob] as const;
    ink.beginPath();
    ink.moveTo(side * 1.8, -15 + bob);
    ink.quadraticCurveTo(side * 2, -18.6 + bob, ...tip);
    ink.stroke();
    paint("#ffe27a", oval(...tip, 0.95));
  }
  paint("#6fbf67", oval(0, -6.4, 5, 3.6));
  paint(shade(ink, [0, -17, 0, -7], "#a8ec8f", "#6cc067"), (one) => {
    one.moveTo(0, -7.4 + bob);
    one.bezierCurveTo(-4.6, -9 + bob, -8.2, -16.6 + bob, 0, -16.8 + bob);
    one.bezierCurveTo(8.2, -16.6 + bob, 4.6, -9 + bob, 0, -7.4 + bob);
  });
  const isShut = t % 3.4 > 3.25;
  for (const side of [-1, 1]) {
    paint("#1c2433", oval(side * 2.5, -12.2 + bob + down * 0.4, 1.75, isShut ? 0.25 : 2.35, side * -0.42));
    if (!isShut) paint("#ffffff", oval(side * 2.5 - 0.5, -13.2 + bob + down, 0.55));
  }
}
