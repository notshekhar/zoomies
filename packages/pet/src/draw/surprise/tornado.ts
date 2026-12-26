import { type Tornado, middleAt } from "../../engine/surprises/tornado";
import { clamp, fraction } from "../../engine/vectors";
import { type Camera, look } from "../camera";
import { glow, lines, oval, plate, shapeOf, sticker } from "../sticker";
import type { GlassBox, Layer } from "./index";

type Ink = CanvasRenderingContext2D;

/** Half as wide as it is at a height, in cm: a thin foot, and a wide mouth under the cloud. */
const wideAt = (up: number): number => 5.5 + up * 0.075 + (up / 88) ** 2 * 6.5;
/** We look at it a little from above. */
const FLAT = 0.2;
const SLICES = 24;
const UNDERLAP = 0.4;
/** Bands of dust that wind up it like the stripes of a barber's pole. */
const BANDS: readonly { readonly ink: string; readonly wide: number }[] = [
  { ink: "72 84 112", wide: 1.7 }, { ink: "236 240 248", wide: 0.8 }, { ink: "98 112 142", wide: 2.2 },
  { ink: "72 84 112", wide: 1.1 }, { ink: "236 240 248", wide: 1.2 }, { ink: "120 134 162", wide: 1.9 },
];
const BAND_STEPS = 72;
/** How far a band goes round on its way up, and how fast it turns. */
const WINDS = 5.2;
const TURNS = 8.5;
const LEAVES = ["#7fae5a", "#c98f4e", "#a5764a", "#93b86b"] as const;
const LEAF_COUNT = 16;
/** Seconds from one lightning in its cloud to the next. */
const LIGHTNING_EVERY = 2.7;
const LIGHTNING_FOR = 0.34;

type Spot = (up: number) => readonly [x: number, y: number];
const spotOf = (tornado: Tornado, camera: Camera): Spot => (up) => {
  const [x, y] = look(camera, [middleAt(tornado, up), tornado.floor + up, 0]);
  return [x, y];
};

const CLOUD = { wide: 1.75, tall: 42 } as const;

export function tornadoBox(tornado: Tornado, camera: Camera): GlassBox {
  const spot = spotOf(tornado, camera);
  const [foot, bottom] = spot(0);
  const [mouth, top] = spot(tornado.high);
  const reach = wideAt(tornado.high) * CLOUD.wide + 14;
  return { left: Math.min(foot, mouth) - reach, right: Math.max(foot, mouth) + reach, top: top - CLOUD.tall, bottom: bottom + 9 };
}

export function drawTornado(ink: Ink, tornado: Tornado, camera: Camera, layer: Layer): void {
  const spot = spotOf(tornado, camera);
  const isBehind = layer === "behind";
  ink.lineCap = ink.lineJoin = "round";
  if (isBehind) {
    drawFunnel(ink, tornado, spot);
    drawJunk(ink, tornado, spot, true);
  }
  drawBands(ink, tornado, spot, isBehind);
  if (!isBehind) {
    drawJunk(ink, tornado, spot, false);
    drawFoot(ink, tornado, spot);
    drawCloud(ink, tornado, spot);
  }
  ink.globalAlpha = 1;
}

/** Slices of thick air, dark at both sides and lighter in the middle: that makes it round. */
function drawFunnel(ink: Ink, { high }: Tornado, spot: Spot): void {
  const edge = (way: number): (readonly [number, number])[] => Array.from({ length: SLICES }, (_, i) => {
    const up = (i / (SLICES - 1)) * high;
    const [x, y] = spot(up);
    return [x + way * wideAt(up), y] as const;
  });
  const [left, right] = [edge(-1), edge(1)];
  const [, low] = spot(0);
  const [, top] = spot(high);
  const line = ink.createLinearGradient(0, low, 0, top);
  for (const [stop, thick] of [[0, 0.95], [0.75, 0.8], [1, 0.1]] as const) line.addColorStop(stop, `rgb(243 242 236 / ${thick})`);
  ink.strokeStyle = line;
  ink.lineWidth = 2.2;
  ink.beginPath();
  shapeOf(...left, ...[...right].reverse())(ink);
  ink.stroke();
  for (let i = 0; i < SLICES - 1; i++) {
    const up = ((i + 0.5) / (SLICES - 1)) * high;
    const [x] = spot(up);
    const wide = wideAt(up);
    const air = ink.createLinearGradient(x - wide, 0, x + wide, 0);
    for (const [stop, color] of [[0, "70 82 110"], [0.3, "150 164 190"], [0.48, "190 201 220"], [0.72, "118 132 160"], [1, "58 69 96"]] as const) air.addColorStop(stop, `rgb(${color} / 0.9)`);
    ink.fillStyle = air;
    ink.beginPath();
    // Each a little under the next one, or there would be light between them. Cutting them all to one shape costs twice as much.
    const [[lx, ly], [rx, ry]] = [left[i]!, right[i]!];
    shapeOf([lx, ly + UNDERLAP], [rx, ry + UNDERLAP], right[i + 1]!, left[i + 1]!)(ink);
    ink.fill();
  }
}

interface BandSpot {
  readonly x: number;
  readonly y: number;
  readonly up: number;
  readonly isNear: boolean;
}

function strokeBand(ink: Ink, band: (typeof BANDS)[number], spots: readonly BandSpot[], high: number, isBehind: boolean): void {
  const { up } = spots[Math.floor(spots.length / 2)]!;
  ink.strokeStyle = `rgb(${band.ink} / ${(isBehind ? 0.4 : 0.66) * clamp((high - up) / (high * 0.2), 0.25, 1)})`;
  ink.lineWidth = band.wide * (0.6 + (up / high) * 1.6);
  ink.beginPath();
  spots.forEach(({ x, y }, i) => {
    const after = spots[i + 1];
    if (!i) ink.moveTo(x, y);
    else if (after) ink.quadraticCurveTo(x, y, (x + after.x) / 2, (y + after.y) / 2);
    else ink.lineTo(x, y);
  });
  ink.stroke();
}

/** Each band is one long screw. Its near half goes in front of whoever is in there. */
function drawBands(ink: Ink, { t, high, way }: Tornado, spot: Spot, isBehind: boolean): void {
  BANDS.forEach((band, i) => {
    const at = (step: number): BandSpot => {
      const up = (step / BAND_STEPS) * high;
      const turn = way * (t * TURNS - (up / high) * WINDS * Math.PI * 1.3) + (i / BANDS.length) * Math.PI * 2;
      const [x, y] = spot(up);
      const wide = wideAt(up) * (0.9 + (i % 3) * 0.03);
      return { x: x + Math.cos(turn) * wide, y: y + Math.sin(turn) * wide * FLAT, isNear: Math.sin(turn) > 0, up };
    };
    // Every half turn is one line.
    let run: BandSpot[] = [];
    for (let step = 0; step <= BAND_STEPS; step++) {
      const spotNow = at(step);
      if (spotNow.isNear !== isBehind) run.push(spotNow);
      if ((spotNow.isNear === isBehind || step === BAND_STEPS) && run.length) {
        strokeBand(ink, band, [...run, spotNow], high, isBehind);
        run = [];
      }
    }
  });
}

/** What it took along on its way here. */
const BIG_JUNK: readonly ((ink: Ink) => void)[] = [
  // A cow. There is always a cow.
  (ink) => sticker(ink, ({ fill, line, detail }) => {
    for (const x of [-3.6, -2, 2, 3.6]) line("#e8e3da", 1.3, lines([x, 2], [x * 1.1, 5]));
    fill("#fbf8f2", oval(0, 0, 5.4, 3.1));
    fill("#fbf8f2", oval(6, -1.8, 2.3, 1.9));
    fill("#f3a9b0", oval(7.6, -1.2, 1.1, 1));
    detail(() => {
      ink.fillStyle = "#33343a";
      for (const path of [oval(-2, -0.9, 1.8, 1.3), oval(1.9, 0.9, 1.3, 0.9), oval(5.9, -2.5, 0.4), oval(4.4, -3.2, 1, 0.6, -0.5)]) {
        ink.beginPath();
        path(ink);
        ink.fill();
      }
    });
  }),
  // A traffic cone.
  (ink) => sticker(ink, ({ fill, detail }) => {
    fill("#e8622c", plate(-4, 3, 8, 1.6));
    fill("#f47a3a", shapeOf([-2.8, 3], [-0.6, -5], [0.6, -5], [2.8, 3]));
    detail(() => {
      ink.fillStyle = "#fff";
      ink.beginPath();
      shapeOf([-1.95, 0], [-1.35, -2.2], [1.35, -2.2], [1.95, 0])(ink);
      ink.fill();
    });
  }),
  // Somebody's umbrella.
  (ink) => sticker(ink, ({ fill, line }) => {
    line("#6b4a34", 0.7, lines([0, -4], [0, 5], [1.6, 5]));
    fill("#e35d7a", (one) => { one.arc(0, -1, 5.4, Math.PI, 0); one.quadraticCurveTo(3.6, -2.6, 1.8, -1); one.quadraticCurveTo(0, -2.6, -1.8, -1); one.quadraticCurveTo(-3.6, -2.6, -5.4, -1); });
  }),
];

function drawJunk(ink: Ink, tornado: Tornado, spot: Spot, isBehind: boolean): void {
  const { t, high } = tornado;
  const round = (up: number, speed: number, begin: number, out: number, draw: (turn: number) => void): void => {
    const turn = tornado.way * t * speed + begin;
    if (Math.sin(turn) < 0 !== isBehind) return;
    const [x, y] = spot(up);
    const far = wideAt(up) * out;
    ink.save();
    ink.globalAlpha = 1;
    ink.translate(x + Math.cos(turn) * far, y + Math.sin(turn) * far * FLAT);
    draw(turn);
    ink.restore();
  };
  for (let i = 0; i < LEAF_COUNT; i++) {
    const up = fraction(i * 0.618 + t * 0.09) * high * 0.86;
    round(up, 6.5 / (1 + up / 120), i * 2.4, 1.15 + fraction(i * 0.77) * 0.45, (turn) => {
      ink.rotate(turn * 1.7 + i);
      ink.fillStyle = "#f3f2ec";
      ink.beginPath();
      oval(0, 0, 2.5, 1.6)(ink);
      ink.fill();
      ink.fillStyle = LEAVES[i % LEAVES.length]!;
      ink.beginPath();
      oval(0, 0, 1.9, 1)(ink);
      ink.fill();
    });
  }
  BIG_JUNK.forEach((draw, i) => {
    const up = high * (0.42 + i * 0.19) + Math.sin(t * 1.4 + i * 2) * 9;
    round(up, 2.9 - i * 0.35, i * 2.3, 1.18, (turn) => {
      ink.rotate(Math.sin(turn * 0.8 + i) * 0.9 + t * (i - 1) * 0.8);
      ink.scale(1.25, 1.25);
      draw(ink);
    });
  });
}

/** Dust it throws out where it touches the floor. */
function drawFoot(ink: Ink, { t }: Tornado, spot: Spot): void {
  const [x, y] = spot(0);
  for (let i = 0; i < 14; i++) {
    const age = fraction(t * 1.25 + i * 0.618);
    const side = i % 2 ? 1 : -1;
    const wide = 2.4 + age * 5.5;
    ink.globalAlpha = 0.62 * (1 - age);
    ink.fillStyle = i % 3 ? "#b9a88c" : "#d8cbb2";
    ink.beginPath();
    oval(x + side * (3 + age * (24 + (i % 4) * 5)), y - age * (6 + (i % 3) * 4) - 1, wide, wide * 0.8)(ink);
    ink.fill();
  }
}

/** The dark cloud it hangs from, with lightning in it. */
function drawCloud(ink: Ink, { t, high }: Tornado, spot: Spot): void {
  const [x, y] = spot(high);
  const wide = wideAt(high) * CLOUD.wide;
  const since = t % LIGHTNING_EVERY;
  const flash = since < LIGHTNING_FOR ? Math.abs(Math.sin((since / LIGHTNING_FOR) * Math.PI * 2)) : 0;
  const puffs = Array.from({ length: 9 }, (_, i) => {
    const across = (i / 8 - 0.5) * 2;
    return { x: x + across * wide * 0.82 + Math.sin(t * 0.9 + i * 1.7) * 1.6, y: y - 3 - (1 - across ** 2) * 6 + Math.sin(i * 2.6) * 1.8, wide: wide * (0.2 + (1 - Math.abs(across)) * 0.1) };
  });
  ink.globalAlpha = 0.96;
  sticker(ink, ({ fill, detail }) => {
    for (const puff of puffs) fill("#59657f", oval(puff.x, puff.y, puff.wide, puff.wide * 0.62));
    detail(() => {
      for (const puff of puffs) {
        ink.fillStyle = "#7d8aa6";
        ink.beginPath();
        oval(puff.x - 0.6, puff.y - puff.wide * 0.2, puff.wide * 0.74, puff.wide * 0.36)(ink);
        ink.fill();
      }
      if (!flash) return;
      ink.globalCompositeOperation = "source-atop";
      glow(ink, x + Math.sin(Math.floor(t / LIGHTNING_EVERY) * 2.2) * wide * 0.5, y - 5, wide * 0.8, "255 246 190", flash);
    });
  });
  if (!flash) return;
  const bolt = x + Math.sin(Math.floor(t / LIGHTNING_EVERY) * 2.2) * wide * 0.5;
  ink.globalAlpha = flash;
  sticker(ink, ({ fill }) => fill("#ffe36b", shapeOf([bolt, y], [bolt - 4.4, y + 13], [bolt - 0.6, y + 12], [bolt - 3.4, y + 25], [bolt + 4.6, y + 9.5], [bolt + 1, y + 10], [bolt + 4, y])));
}
