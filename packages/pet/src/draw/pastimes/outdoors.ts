import { clamp, during, fraction, mix } from "../../engine/vectors";
import { glow, lines, oval, plate, shade, shapeOf } from "../sticker";
import type { Drawing } from "./index";

/** The deck is where its paws are, and the wheels go round as far as it has rolled. */
export const SKATEBOARD: Drawing = {
  behind({ fill, detail }, { ink, prop: { x } }) {
    for (const at of [-9, 9]) fill("#ffcf5c", oval(at, -0.6, 1.9));
    fill(shade(ink, [0, -4, 0, -1.6], "#ff7a86", "#d8425a"), (one) => { one.moveTo(-15.5, -5); one.quadraticCurveTo(-13, -3.5, -10.5, -3.5); one.lineTo(10.5, -3.5); one.quadraticCurveTo(13, -3.5, 15.5, -5); one.quadraticCurveTo(14, -1.7, 10, -1.9); one.lineTo(-10, -1.9); one.quadraticCurveTo(-14, -1.7, -15.5, -5); });
    detail(() => {
      ink.strokeStyle = "#8a6420";
      ink.lineWidth = 0.4;
      for (const at of [-9, 9]) {
        const turned = Math.abs(x) / 1.9;
        ink.beginPath();
        lines([at - Math.cos(turned) * 1.3, -0.6 - Math.sin(turned) * 1.3], [at + Math.cos(turned) * 1.3, -0.6 + Math.sin(turned) * 1.3])(ink);
        ink.stroke();
      }
    });
  },
};

type Catch = "fish" | "boot" | "star";
const catchOf = (pick: number): Catch => (pick < 0.55 ? "fish" : pick < 0.82 ? "boot" : "star");

/** A rod in its paw, and a line that hangs down over the edge. */
export const FISHING: Drawing = {
  before({ fill, line, detail }, { ink, paw, prop: { done, pick }, t }) {
    // Something bites: the rod bends. Then it is out.
    const pulls = done > 0 && done < 1 ? 1 : 0;
    const lands = during(done, 0.98, 1);
    const tip = [6 - pulls * 2.5 - lands * 7, -30 + pulls * 7 - lands * 3] as const;
    line("#9a6b3f", 0.95, (one) => { one.moveTo(paw[0] - 3.5, paw[1] + 3); one.quadraticCurveTo((paw[0] + tip[0]) / 2 - 2, (paw[1] + tip[1]) / 2 - 5, ...tip); });
    fill("#5a6072", oval(paw[0] - 0.6, paw[1] + 1.6, 1.4));
    const deep = mix(24, -14, lands);
    const end = [tip[0] + Math.sin(t * (pulls ? 13 : 1.3)) * (pulls ? 2.4 : 1.6), deep] as const;
    line("#8d93a3", 0.3, (one) => { one.moveTo(...tip); one.quadraticCurveTo(tip[0] + 1, (tip[1] + end[1]) / 2, ...end); });
    if (!lands) {
      fill("#f3f2ec", oval(end[0], end[1], 1.7));
      fill("#e4483d", (one) => { one.arc(end[0], end[1], 1.7, Math.PI, 0); one.closePath(); });
      return;
    }
    ink.save();
    ink.translate(end[0], end[1] + 4);
    ink.rotate(Math.sin(t * 9) * 0.25);
    CATCHES[catchOf(pick)]({ fill, line, detail }, ink);
    ink.restore();
  },
};

const CATCHES: Record<Catch, (parts: Parameters<NonNullable<Drawing["before"]>>[0], ink: CanvasRenderingContext2D) => void> = {
  fish({ fill, detail }, ink) {
    fill("#5fb0d8", shapeOf([-2.6, 7.4], [0, 4], [2.6, 7.4]));
    fill(shade(ink, [-3, 0, 3, 0], "#8fd3ef", "#4c9dc9"), oval(0, 0, 2.9, 5));
    detail(() => {
      ink.fillStyle = "#22303a";
      ink.beginPath();
      oval(-0.9, -2.6, 0.55)(ink);
      ink.fill();
    });
  },
  boot({ fill }) {
    fill("#8a5a3b", (one) => { one.moveTo(-2.4, -4.6); one.lineTo(1.8, -4.6); one.lineTo(1.9, 1); one.quadraticCurveTo(6, 1.4, 6, 4.4); one.lineTo(-2.6, 4.4); one.closePath(); });
    fill("#5b3a26", plate(-2.9, 4, 9.2, 1.3, 0.5));
  },
  star({ fill }) {
    fill("#ffd84d", shapeOf(...Array.from({ length: 10 }, (_, i) => {
      const [turn, far] = [(i / 10) * Math.PI * 2 - Math.PI / 2, i % 2 ? 2.3 : 5];
      return [Math.cos(turn) * far, Math.sin(turn) * far] as const;
    })));
  },
};

/** Logs, flames that never look the same twice, sparks, and something on a stick. */
export const CAMPFIRE: Drawing = {
  behind(_parts, { ink, t }) {
    glow(ink, 0, -7, 34 + Math.sin(t * 9) * 2, "255 160 60", 0.4);
  },
  before({ fill, line, detail }, { ink, t, paw, prop: { done } }) {
    for (const [from, to] of [[[-7, 0], [6, -3]], [[7, 0], [-6, -3]]] as const) line("#7b4b2c", 2.5, lines(from, to));
    const flame = (wide: number, tall: number, beat: number, color: string): void => {
      const [tip, side] = [-3 - tall * (1 + Math.sin(t * beat) * 0.13), Math.sin(t * beat * 0.7) * 1.7];
      fill(color, (one) => { one.moveTo(-wide, -2.5); one.bezierCurveTo(-wide * 1.3, -tall * 0.55, side - 1.5, -tall * 0.6, side, tip); one.bezierCurveTo(side + 1.5, -tall * 0.6, wide * 1.3, -tall * 0.55, wide, -2.5); one.quadraticCurveTo(0, 0.4, -wide, -2.5); });
    };
    flame(5.4, 13, 11, "#ff7a2f");
    flame(3.7, 9, 14, "#ffb03a");
    flame(2, 5.4, 17, "#fff0a8");
    // Over the fire until it is done, and then in its mouth.
    const isEaten = done >= 1;
    const tip = isEaten ? ([paw[0] + 2, paw[1] - 4] as const) : ([-6, -11.5 + Math.sin(t * 1.7) * 0.6] as const);
    line("#8a6a45", 0.75, lines([paw[0] - 2, paw[1] + 1.6], tip));
    const brown = clamp(done * 1.2, 0, 1);
    fill(`rgb(${[mix(255, 214, brown), mix(250, 150, brown), mix(242, 88, brown)].map(Math.round).join(" ")})`, oval(tip[0], tip[1], 2.4, 1.9, -0.4));
    detail(() => {
      for (let i = 0; i < 7; i++) {
        const up = fraction(t * 0.6 + i * 0.618);
        ink.fillStyle = `rgb(255 200 90 / ${1 - up})`;
        ink.beginPath();
        oval(Math.sin(i * 2.1 + t * 2) * (2 + up * 5), -9 - up * 24, 0.6 * (1 - up * 0.5))(ink);
        ink.fill();
      }
    });
  },
};

/** On three legs, and one of its stars falls. */
export const TELESCOPE: Drawing = {
  behind({ detail }, { ink, t, prop: { done } }) {
    detail(() => {
      for (let i = 0; i < 7; i++) {
        const [x, y] = [Math.sin(i * 2.7) * 24, -34 - fraction(i * 0.618) * 14];
        ink.fillStyle = `rgb(255 244 190 / ${0.5 + Math.sin(t * 3 + i * 2) * 0.45})`;
        ink.beginPath();
        shapeOf([x, y - 1.7], [x + 0.45, y - 0.45], [x + 1.7, y], [x + 0.45, y + 0.45], [x, y + 1.7], [x - 0.45, y + 0.45], [x - 1.7, y], [x - 0.45, y - 0.45])(ink);
        ink.fill();
      }
      if (done <= 0 || done >= 1) return;
      const [x, y] = [mix(-20, 22, done), mix(-49, -34, done)];
      ink.strokeStyle = shade(ink, [x - 15, y - 5.4, x, y], "rgb(255 255 255 / 0)", "#ffffff");
      ink.lineWidth = 1.5;
      ink.beginPath();
      lines([x - 15, y - 5.4], [x, y])(ink);
      ink.stroke();
      glow(ink, x, y, 5, "255 250 210", 0.9);
    });
  },
  before({ fill, line }, { ink }) {
    for (const x of [-5, 0.6, 6]) line("#6d5a4c", 0.95, lines([0, -12], [x, 0.6]));
    ink.save();
    ink.translate(0, -13);
    ink.rotate(-0.62);
    fill(shade(ink, [0, -2.4, 0, 2.4], "#7e93d8", "#3f4f93"), plate(-7, -2, 15, 4, 0.8));
    fill("#e8b84a", plate(6.6, -2.7, 3.4, 5.4, 0.7));
    fill("#2e3866", plate(-9.4, -1.2, 3, 2.4, 0.5));
    ink.restore();
  },
};

/** A towel, a sunshade, and dark glasses. */
export const SUNBATHE: Drawing = {
  behind({ fill, line, detail }, { ink }) {
    line("#d9d2c2", 1, lines([-15, 0], [-10, -31]));
    fill("#ff7f7f", (one) => { one.moveTo(-28, -23); one.quadraticCurveTo(-20, -40, -6, -35); one.quadraticCurveTo(6, -30, 7, -17.5); one.closePath(); });
    detail(() => {
      ink.fillStyle = "#fff6ea";
      for (const [a, b, c, d] of [[-21, -21.9, -16, -21.1], [-9, -20, -4, -19.2]] as const) {
        ink.beginPath();
        ink.moveTo(a, b);
        ink.quadraticCurveTo(-13, -31, -9.6, -35.6);
        ink.quadraticCurveTo(-9, -30, c, d);
        ink.fill();
      }
    });
    fill("#62c3c0", plate(-20, -1.4, 40, 2.9, 1.2));
    detail(() => {
      ink.fillStyle = "#f4fbfa";
      for (const x of [-15, -8, 6, 13]) ink.fillRect(x, -1.4, 2.4, 2.9);
    });
  },
};
