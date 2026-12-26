import { type Ball, RADIUS } from "../../engine/surprises/ball";
import { clamp } from "../../engine/vectors";
import { type Camera, look } from "../camera";
import { oval, sticker } from "../sticker";
import type { GlassBox } from "./index";

const PANELS = ["#ff5f6d", "#fff6e6", "#36b5e8", "#fff6e6", "#ffc93c", "#fff6e6"] as const;

export function ballBox({ x, y, floor }: Ball, camera: Camera): GlassBox {
  const [, middle] = look(camera, [x, y, 0]);
  const [, bottom] = look(camera, [x, Math.max(floor, y - 120), 0]);
  return { left: x - RADIUS - 6, right: x + RADIUS + 6, top: middle - RADIUS - 6, bottom: Math.max(middle + RADIUS, bottom) + 6 };
}

export function drawBall(ink: CanvasRenderingContext2D, { x, y, turned, air, floor }: Ball, camera: Camera): void {
  const near = clamp(1 - (y - floor) / 130, 0, 1);
  const [sx, sy] = look(camera, [x, floor, 0]);
  ink.fillStyle = `rgb(0 0 0 / ${0.24 * near})`;
  ink.beginPath();
  oval(sx, sy, 11 * (1.3 - near * 0.3), 2.4)(ink);
  ink.fill();
  const [px, py] = look(camera, [x, y, 0]);
  const size = RADIUS * (0.25 + air * 0.75);
  ink.save();
  ink.translate(px, py);
  // Without its air it is a wrinkled thing.
  ink.scale(1, 0.55 + air * 0.45);
  sticker(ink, ({ fill, detail }) => {
    fill(PANELS[0], oval(0, 0, size));
    detail(() => {
      ink.beginPath();
      oval(0, 0, size)(ink);
      ink.clip();
      ink.save();
      ink.rotate(turned);
      PANELS.forEach((color, i) => {
        const [from, to] = [(i / PANELS.length) * Math.PI * 2, ((i + 1) / PANELS.length) * Math.PI * 2];
        ink.fillStyle = color;
        ink.beginPath();
        ink.moveTo(-size * 0.2, -size * 0.15);
        ink.quadraticCurveTo(Math.cos(from + 0.35) * size * 0.6, Math.sin(from + 0.35) * size * 0.6, Math.cos(from) * size * 1.2, Math.sin(from) * size * 1.2);
        ink.lineTo(Math.cos((from + to) / 2) * size * 1.5, Math.sin((from + to) / 2) * size * 1.5);
        ink.lineTo(Math.cos(to) * size * 1.2, Math.sin(to) * size * 1.2);
        ink.quadraticCurveTo(Math.cos(to + 0.35) * size * 0.6, Math.sin(to + 0.35) * size * 0.6, -size * 0.2, -size * 0.15);
        ink.fill();
      });
      ink.fillStyle = "#fff6e6";
      ink.beginPath();
      oval(-size * 0.2, -size * 0.15, size * 0.16)(ink);
      ink.fill();
      ink.restore();
      const light = ink.createRadialGradient(-size * 0.35, -size * 0.45, size * 0.1, 0, 0, size * 1.05);
      light.addColorStop(0, "rgb(255 255 255 / 0.5)");
      light.addColorStop(0.45, "rgb(255 255 255 / 0)");
      light.addColorStop(1, "rgb(30 40 80 / 0.32)");
      ink.fillStyle = light;
      ink.fillRect(-size, -size, size * 2, size * 2);
    });
  });
  ink.restore();
}
