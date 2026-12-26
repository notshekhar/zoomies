/** The ball of wool, its thread, and its shadow. */
import type { Pet, Wool } from "../engine/pet";
import { threadStart, woolSize } from "../engine/thread";
import { type Vec, add, clamp, scaled } from "../engine/vectors";
import { type Camera, look } from "./camera";
import { OUTLINE_INK } from "./painter";
import { disc } from "./trace";

interface WoolInk {
  readonly ball: string;
  readonly strand: string;
  readonly lit: string;
}

/** Each of them has its own. One pet alone has the blue one. */
const WOOL_INKS: readonly WoolInk[] = [
  { ball: "#4f8ff7", strand: "#2b62c4", lit: "#a9c8ff" },
  { ball: "#f0627e", strand: "#b83553", lit: "#ffb9c6" },
  { ball: "#f2b03d", strand: "#b97a14", lit: "#ffe0a3" },
  { ball: "#46b98a", strand: "#1f805b", lit: "#a8ead0" },
  { ball: "#a478ee", strand: "#6f45b8", lit: "#d8c3ff" },
];

const flat = (camera: Camera, point: Vec): [number, number] => {
  const [x, y] = look(camera, point);
  return [x, y];
};

/** Strands on the ball: rings round three axes, like wool wound in three directions. */
const STRANDS: readonly (readonly Vec[])[] = [0, 1, 2].flatMap((axis) =>
  [-0.62, -0.3, 0.02, 0.34, 0.66].map((off) =>
    Array.from({ length: 25 }, (_, i): Vec => {
      const turn = (i / 24) * Math.PI * 2;
      const wide = Math.sqrt(1 - off ** 2);
      const point: Vec = [off, Math.cos(turn) * wide, Math.sin(turn) * wide];
      return [point[(3 - axis) % 3]!, point[(4 - axis) % 3]!, point[(5 - axis) % 3]!];
    }),
  ),
);

export function drawWool(ink: CanvasRenderingContext2D, { wool }: Pet, camera: Camera, number: number): void {
  const colors = WOOL_INKS[number % WOOL_INKS.length]!;
  drawShadow(ink, wool, camera);
  drawThread(ink, wool, camera, colors.ball);
  const [x, y] = flat(camera, [wool.x, wool.y, wool.z]);
  const radius = woolSize(wool);
  ink.save();
  ink.translate(x, y);
  ink.fillStyle = OUTLINE_INK;
  disc(ink, 0, 0, radius + 0.8);
  ink.fillStyle = colors.ball;
  disc(ink, 0, 0, radius);
  ink.clip();
  drawStrands(ink, wool, camera, radius, colors);
  ink.restore();
}

function drawStrands(ink: CanvasRenderingContext2D, { turned: [a, b, c] }: Wool, camera: Camera, radius: number, { strand: dark, lit }: WoolInk): void {
  const place = ([x, y, z]: Vec): Vec => look({ ...camera, x: 0 }, scaled(add(add(scaled(a, x), b, y), c, z), radius));
  ink.lineWidth = 0.4;
  STRANDS.forEach((strand, i) => {
    ink.strokeStyle = i % 5 === 2 ? lit : dark;
    ink.beginPath();
    let isDrawing = false;
    for (const [x, y, near] of strand.map(place)) {
      if (near > 0 && isDrawing) ink.lineTo(x, y);
      else if (near > 0) ink.moveTo(x, y);
      isDrawing = near > 0;
    }
    ink.stroke();
  });
}

function drawThread(ink: CanvasRenderingContext2D, wool: Wool, camera: Camera, ball: string): void {
  const points = wool.thread.map((point) => flat(camera, point));
  ink.lineCap = ink.lineJoin = "round";
  for (const [width, color] of [[2.2, OUTLINE_INK], [1.05, ball]] as const) {
    ink.lineWidth = width;
    ink.strokeStyle = color;
    ink.beginPath();
    ink.moveTo(...flat(camera, threadStart(wool, -Infinity)));
    // Curves through the middles of the links, so the chain looks like one soft thread.
    points.forEach(([x, y], i) => {
      const [nextX, nextY] = points[i + 1] ?? [x, y];
      ink.quadraticCurveTo(x, y, (x + nextX) / 2, (y + nextY) / 2);
    });
    ink.stroke();
  }
}

function drawShadow(ink: CanvasRenderingContext2D, wool: Wool, camera: Camera): void {
  const { floor } = wool;
  const [x, y] = flat(camera, [wool.x, floor, wool.z]);
  ink.fillStyle = `rgb(0 0 0 / ${0.26 * clamp(1 - (wool.y - floor) / 60, 0, 1)})`;
  disc(ink, x + 0.8, y, 4.8, 4.8 * camera.sin + 0.4);
}

/** The part of the glass the wool and its thread take up, in cm. */
export function woolBox({ wool }: Pet, camera: Camera): { left: number; top: number; right: number; bottom: number } {
  const room = woolSize(wool) + 2;
  const points = [...wool.thread, [wool.x, wool.y, wool.z] as Vec, [wool.x, wool.floor, wool.z] as Vec].map((point) => flat(camera, point));
  const [across, down] = [points.map(([x]) => x), points.map(([, y]) => y)];
  return { left: Math.min(...across) - room, top: Math.min(...down) - room, right: Math.max(...across) + room, bottom: Math.max(...down) + room };
}
