import { type Cloud, isRaining } from "../../engine/surprises/cloud";
import { clamp, fraction, mix } from "../../engine/vectors";
import { type Camera, look } from "../camera";
import { glow, oval, shapeOf, sticker } from "../sticker";
import type { GlassBox, Layer } from "./index";

type Ink = CanvasRenderingContext2D;

const PUFFS = [[-17, 2, 9], [-8, -4, 11], [4, -6, 12.5], [15, -1, 10], [22, 4, 7], [-22, 5, 7], [0, 4, 13]] as const;
const DROPS = 26;
const RAINBOW = ["#ff6b6b", "#ffa94d", "#ffe066", "#69db7c", "#4dabf7", "#9775fa"] as const;
const FLASH_FOR = 0.35;

export function cloudBox({ x, y, floor }: Cloud, camera: Camera): GlassBox {
  const [, middle] = look(camera, [x, y, 0]);
  const [, bottom] = look(camera, [x, floor, 0]);
  return { left: x - 52, right: x + 52, top: middle - 36, bottom: bottom + 6 };
}

export function drawCloud(ink: Ink, cloud: Cloud, camera: Camera, layer: Layer): void {
  const [x, y] = look(camera, [cloud.x, cloud.y, 0]);
  const [, floor] = look(camera, [cloud.x, cloud.floor, 0]);
  const isBehind = layer === "behind";
  if (isBehind && cloud.sun) drawRainbow(ink, x, floor, cloud.sun);
  if (isRaining(cloud)) drawRain(ink, cloud, x, y, floor, isBehind);
  if (isBehind) return;
  if (cloud.flash < FLASH_FOR) drawBolt(ink, x, y, floor, 1 - cloud.flash / FLASH_FOR);
  drawPuffs(ink, cloud, x, y);
  ink.globalAlpha = 1;
}

function drawPuffs(ink: Ink, { dark, t, flash }: Cloud, x: number, y: number): void {
  const gray = (light: number, heavy: number): string => `rgb(${[0, 6, 18].map((blue) => Math.round(mix(light, heavy, dark) + blue * dark)).join(" ")})`;
  sticker(ink, ({ fill, detail }) => {
    const place = PUFFS.map(([dx, dy, wide], i) => [x + dx + Math.sin(t * 1.1 + i * 2) * 0.8, y + dy, wide] as const);
    for (const [px, py, wide] of place) fill(gray(226, 96), oval(px, py, wide, wide * 0.8));
    detail(() => {
      for (const [px, py, wide] of place) {
        ink.fillStyle = gray(255, 132);
        ink.beginPath();
        oval(px - 0.8, py - wide * 0.22, wide * 0.8, wide * 0.52)(ink);
        ink.fill();
      }
      if (flash < FLASH_FOR) glow(ink, x, y, 30, "255 250 210", 1 - flash / FLASH_FOR);
    });
  });
}

function drawRain(ink: Ink, { t }: Cloud, x: number, y: number, floor: number, isBehind: boolean): void {
  ink.lineCap = "round";
  for (let i = 0; i < DROPS; i++) {
    if (i % 2 === 0 !== isBehind) continue;
    const across = x + (fraction(i * 0.618) - 0.5) * 44;
    // In no order, or the drops make slanted rows.
    const fallen = fraction(t * (1.8 + (i % 5) * 0.15) + Math.sin(i * 12.9898) * 437.5);
    const at = mix(y + 8, floor, fallen);
    for (const [wide, color] of [[1.5, "rgb(243 242 236 / 0.7)"], [0.8, "#4f9fe0"]] as const) {
      ink.lineWidth = wide;
      ink.strokeStyle = color;
      ink.beginPath();
      ink.moveTo(across, at);
      ink.lineTo(across, Math.min(floor, at + 5));
      ink.stroke();
    }
    // It hits the floor.
    if (fallen < 0.82) continue;
    ink.globalAlpha = (1 - fallen) / 0.18;
    ink.lineWidth = 0.6;
    ink.beginPath();
    ink.ellipse(across, floor, 1 + (fallen - 0.82) * 18, 0.8, 0, Math.PI, 0);
    ink.stroke();
    ink.globalAlpha = 1;
  }
}

function drawBolt(ink: Ink, x: number, y: number, floor: number, strength: number): void {
  ink.globalAlpha = clamp(strength * 1.6, 0, 1);
  const [a, b] = [mix(y + 6, floor, 0.42), mix(y + 6, floor, 0.5)];
  sticker(ink, ({ fill }) => fill("#ffe36b", shapeOf([x + 15, y + 6], [x + 9, b], [x + 14, b - 1], [x + 7, floor], [x + 22, a], [x + 16.5, a], [x + 21, y + 6])));
  ink.globalAlpha = 1;
}

function drawRainbow(ink: Ink, x: number, floor: number, part: number): void {
  ink.lineCap = "butt";
  ink.lineWidth = 2.4;
  RAINBOW.forEach((color, i) => {
    ink.globalAlpha = 0.72 * part;
    ink.strokeStyle = color;
    ink.beginPath();
    ink.arc(x, floor + 1, 46 - i * 2.3, Math.PI, Math.PI * (1 + part));
    ink.stroke();
  });
  ink.globalAlpha = 1;
}
