import { clamp, during, fraction } from "../../engine/vectors";
import { lines, oval, plate, shade, shapeOf } from "../sticker";
import type { Drawing } from "./index";

/** Held across its chest, the neck up in front of it. */
export const GUITAR: Drawing = {
  before({ fill, line, detail }, { ink, paw, farPaw, chest: [cx, cy], t }) {
    const [hx, hy] = [farPaw[0] + 4, farPaw[1] - 1];
    const [bx, by] = [cx + 1.5, cy + 4.5];
    const turned = Math.atan2(hy - by, hx - bx);
    const along = (far: number, off = 0): readonly [number, number] => [bx + Math.cos(turned) * far - Math.sin(turned) * off, by + Math.sin(turned) * far + Math.cos(turned) * off];
    const end = Math.max(13, Math.hypot(hx - bx, hy - by) + 3);
    line("#7a4a2b", 1.7, lines(along(3), along(end)));
    fill("#5d3620", shapeOf(along(end, -1.3), along(end + 3.4, -1.7), along(end + 3.4, 1.7), along(end, 1.3)));
    const wood = shade(ink, [bx - 6, by - 6, bx + 6, by + 6], "#f2b765", "#d1813a");
    fill(wood, oval(...along(-3.2), 5.4, 5.2, turned));
    fill(wood, oval(...along(2.6), 3.9, 3.9, turned));
    detail(() => {
      ink.fillStyle = "#4b2b18";
      ink.beginPath();
      oval(...along(0.6), 1.6)(ink);
      ink.fill();
      ink.strokeStyle = "rgb(255 250 235 / 0.9)";
      ink.lineWidth = 0.22;
      // The strings shake where the paw has just been.
      for (const off of [-0.5, 0, 0.5]) {
        ink.beginPath();
        ink.moveTo(...along(-5, off));
        ink.quadraticCurveTo(...along(4, off + Math.sin(t * 60 + off * 9) * 0.35), ...along(end, off * 0.7));
        ink.stroke();
      }
      ink.fillStyle = "#fff";
      ink.beginPath();
      oval(paw[0] + 0.6, paw[1] + 0.6, 0.7)(ink);
      ink.fill();
    });
  },
};

const COVERS = ["#c0504d", "#3f7fbf", "#4f9a63", "#8a5bb5"] as const;
/** Open on the floor in front of it. */
export const BOOK: Drawing = {
  before({ fill, line, detail }, { ink, prop: { done, pick } }) {
    fill(COVERS[Math.floor(pick * COVERS.length)]!, shapeOf([-9.6, 0.8], [-7.8, -3.4], [7.8, -3.4], [9.6, 0.8]));
    for (const side of [-1, 1]) fill("#fffaf0", (one) => { one.moveTo(0, -3.2); one.quadraticCurveTo(side * 4, -5, side * 7, -3.4); one.lineTo(side * 8.6, 0); one.quadraticCurveTo(side * 4.6, -1.6, 0, 0); one.closePath(); });
    detail(() => {
      ink.strokeStyle = "rgb(90 90 105 / 0.55)";
      ink.lineWidth = 0.3;
      for (const side of [-1, 1]) for (const row of [0, 1, 2]) {
        ink.beginPath();
        lines([side * 1.4, -2.7 + row * 0.75], [side * (6 + row * 0.5), -2.9 + row * 0.8])(ink);
        ink.stroke();
      }
    });
    if (!done) return;
    // The page on its way over.
    const x = Math.cos(done * Math.PI) * 7.6;
    fill("#ffffff", (one) => { one.moveTo(0, -3.2); one.quadraticCurveTo(x * 0.6, -4 - Math.sin(done * Math.PI) * 7, x, -3 - Math.sin(done * Math.PI) * 6.5); one.lineTo(x * 1.08, -0.2 - Math.sin(done * Math.PI) * 6); one.quadraticCurveTo(x * 0.6, -1 - Math.sin(done * Math.PI) * 5, 0, 0); one.closePath(); });
    line("#d8d0c0", 0.25, lines([0, -3.2], [0, 0]));
  },
};

const PETALS = ["#ff8fab", "#ffd166", "#9b8cff", "#ff9f5a", "#7cc7ff"] as const;
/** A pot, a sprout, leaves, and at last the flower. */
export const PLANT: Drawing = {
  before({ fill, line, detail }, { ink, prop: { done, pick }, t, paw }) {
    const high = 15 * during(done, 0.05, 0.85);
    const sway = Math.sin(t * 1.5) * 0.7;
    const top = [sway, -8 - high] as const;
    if (done > 0.05) line("#4f9a4b", 1, (one) => { one.moveTo(0, -7); one.quadraticCurveTo(-1.4, -8 - high * 0.5, ...top); });
    for (const [at, side] of [[0.3, 1], [0.5, -1]] as const) {
      const grown = during(done, at, at + 0.3);
      if (grown > 0.05) fill("#69b85e", oval(side * 2.6 * grown - 0.5, -8 - high * at, 2.9 * grown, 1.2 * grown, side * -0.5));
    }
    const blooms = during(done, 0.72, 1);
    if (blooms > 0.02) {
      for (let i = 0; i < 6; i++) {
        const turn = (i / 6) * Math.PI * 2 + t * 0.1;
        fill(PETALS[Math.floor(pick * PETALS.length)]!, oval(top[0] + Math.cos(turn) * 2.7 * blooms, top[1] + Math.sin(turn) * 2.7 * blooms, 2.1 * blooms, 1.6 * blooms, turn));
      }
      fill("#ffe58a", oval(...top, 1.7 * blooms));
    }
    fill(shade(ink, [-6, 0, 6, 0], "#e08a5b", "#c4663b"), shapeOf([-5, -6.4], [5, -6.4], [3.8, 0.6], [-3.8, 0.6]));
    fill("#d67b4c", plate(-5.8, -8.2, 11.6, 2.6, 0.7));
    if (t > 5.4) return;
    // The can, and what comes out of it.
    const [px, py] = [paw[0] + 1.5, paw[1]];
    line("#5b8fb0", 0.9, (one) => one.arc(px - 2.8, py - 0.6, 2.6, 1.2, 5));
    line("#6fa9cc", 1.3, lines([px + 2.4, py + 0.6], [px + 7, py - 2]));
    fill("#7db8da", plate(px - 3, py - 3, 6, 5.4, 1));
    detail(() => {
      ink.fillStyle = "#62b4ee";
      for (let i = 0; i < 6; i++) {
        const fallen = fraction(t * 2.4 + i / 6);
        ink.beginPath();
        oval(px + 7.4 + fallen * 3 + (i % 3) * 0.5, py - 1.6 + fallen * fallen * 9, 0.45, 0.8)(ink);
        ink.fill();
      }
    });
  },
};

/** What it paints, bit by bit. The canvas is 16 wide and 13 high. */
const PICTURES: readonly ((ink: CanvasRenderingContext2D) => void)[] = [
  // The sea in the evening.
  (ink) => {
    ink.fillStyle = shade(ink, [0, -13, 0, -4], "#ff9a76", "#ffd59a");
    ink.fillRect(-8, -13, 16, 9);
    ink.fillStyle = "#fff1b8";
    ink.beginPath();
    oval(2, -5, 2.6)(ink);
    ink.fill();
    ink.fillStyle = "#3f7fae";
    ink.fillRect(-8, -4.6, 16, 5);
    ink.fillStyle = "#cfeaf5";
    for (const [x, y] of [[-5, -3], [1, -2], [4, -3.4], [-2, -1]] as const) ink.fillRect(x, y, 2.6, 0.45);
  },
  // Itself, more or less.
  (ink) => {
    ink.fillStyle = "#bfe3c9";
    ink.fillRect(-8, -13, 16, 13);
    ink.fillStyle = "#3a3a44";
    ink.beginPath();
    oval(0, -5, 4.6, 4)(ink);
    shapeOf([-4.4, -6.4], [-4, -11], [-1.2, -8.4])(ink);
    shapeOf([4.4, -6.4], [4, -11], [1.2, -8.4])(ink);
    ink.fill();
    ink.fillStyle = "#ffe27a";
    for (const x of [-1.8, 1.8]) {
      ink.beginPath();
      oval(x, -5.4, 0.9)(ink);
      ink.fill();
    }
  },
  // Modern art.
  (ink) => {
    ink.fillStyle = "#fff4dc";
    ink.fillRect(-8, -13, 16, 13);
    for (const [x, y, wide, color] of [[-4, -9, 3, "#e4572e"], [2.5, -8, 3.6, "#17bebb"], [-1, -3.6, 2.8, "#ffc914"], [5, -3, 1.8, "#2e282a"]] as const) {
      ink.fillStyle = color;
      ink.beginPath();
      oval(x, y, wide)(ink);
      ink.fill();
    }
  },
];

export const PAINTING: Drawing = {
  before({ fill, line, detail }, { ink, prop: { done, pick, t }, paw }) {
    for (const [x, foot] of [[-5, -7.5], [5, 7.5]] as const) line("#a87343", 1.1, lines([x * 0.5, -23], [foot, 0.6]));
    line("#a87343", 1.1, lines([-8, -7], [8, -7]));
    fill("#fffdf6", plate(-8.6, -21.4, 17.2, 14, 0.4));
    detail(() => {
      ink.translate(0, -7.9);
      // Only where the brush has been.
      ink.beginPath();
      const rows = 5;
      for (let row = 0; row < rows; row++) {
        const part = clamp(done * rows - row, 0, 1);
        if (part) ink.rect(-8, -13 + (row * 13) / rows, 16 * part, 13 / rows + 0.1);
      }
      ink.clip();
      PICTURES[Math.floor(pick * PICTURES.length)]!(ink);
    });
    if (done >= 1) return;
    line("#8a5a33", 0.7, lines([paw[0] - 1.5, paw[1] + 1.4], [paw[0] + 4, paw[1] - 1.8]));
    fill(["#e4572e", "#17bebb", "#ffc914"][Math.floor(t * 0.7) % 3]!, oval(paw[0] + 4.7, paw[1] - 2.2, 1.2, 0.8, -0.5));
  },
};

/** A mug as large as its face. */
export const COFFEE: Drawing = {
  before({ fill, line, detail }, { ink, paw, prop: { done }, t }) {
    const [x, y] = [paw[0] + 2.6, paw[1] - 1.4];
    ink.save();
    ink.translate(x, y);
    ink.rotate(-done * 0.7);
    line("#f08a6c", 1, (one) => one.arc(3.6, 0, 1.9, -1.3, 1.3));
    fill("#f7a58a", plate(-3.4, -3, 6.8, 6.4, 1.1));
    fill("#5a3521", oval(0, -2.9, 3, 0.9));
    ink.restore();
    detail(() => {
      ink.lineCap = "round";
      ink.lineWidth = 0.8;
      for (let i = 0; i < 3; i++) {
        const up = fraction(t * 0.42 + i / 3);
        ink.strokeStyle = `rgb(255 255 255 / ${Math.sin(up * Math.PI) * 0.75 * (1 - done)})`;
        ink.beginPath();
        ink.moveTo(x + (i - 1) * 1.6, y - 5 - up * 7);
        ink.quadraticCurveTo(x + (i - 1) * 1.6 + Math.sin(t * 3 + i) * 1.5, y - 7 - up * 7, x + (i - 1) * 1.6, y - 9 - up * 7);
        ink.stroke();
      }
    });
  },
};
