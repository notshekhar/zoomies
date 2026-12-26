/** A beach ball. They keep it in the air with their heads, for as long as it has air in it. */
import { bodyOf } from "../animals";
import { type Pet, type Seeded, chance, pickBetween } from "../pet";
import { setPlan } from "../ideas";
import { CHEST, GRAVITY, HEAD, HIP, STEP } from "../skeleton";
import { type Surface, type World, surfaceUnder } from "../surfaces";
import { type Vec, clamp } from "../vectors";
import { gathered, have, isDoing, meetingPlace } from "./cast";

export interface Ball {
  readonly name: "ball";
  t: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  turned: number;
  /** 1: full of air. */
  air: number;
  floor: number;
  /** When each of them last had it. */
  lastHit: number;
}

export const RADIUS = 14;
/** It is mostly air: it falls slowly, and nothing keeps it going. */
const FALLS = GRAVITY * 0.36;
const AIR_STOPS = 0.35;
const BOUNCES = 0.78;
const LASTS = 22;
/** In cm a second: a header sends it up, and to one side. */
const HEADER = { up: 300, along: 85 } as const;
/** It jumps when the ball is so high over its head, in cm, and coming down. */
const JUMPS_AT = 46;
const DEFLATES_IN = 1.7;

export function newBall(pets: readonly Pet[], world: World, by: Seeded): Ball | null {
  const place = meetingPlace(pets, world);
  if (!place) return null;
  const x = pickBetween(by, place.from + 40, place.to - 40);
  return { name: "ball", t: 0, x, y: world.top + RADIUS, vx: pickBetween(by, -30, 30), vy: 0, turned: 0, air: 1, floor: place.y, lastHit: 0 };
}

/** Moves it on. True when it is gone. */
export function stepBall(ball: Ball, pets: readonly Pet[], world: World, by: Seeded): boolean {
  ball.t += STEP;
  if (ball.t > LASTS) return flyOff(ball, pets, world, by);
  const place = fly(ball, world);
  for (const pet of pets) if (!pet.hold) bounceOff(ball, pet, by);
  if (place) play(ball, gathered(pets, place, world), world);
  return false;
}

function fly(ball: Ball, world: World): Surface | null {
  ball.vy -= FALLS * STEP;
  ball.vx -= ball.vx * AIR_STOPS * STEP;
  ball.vy -= ball.vy * AIR_STOPS * STEP;
  move(ball, world);
  const under = surfaceUnder(world.surfaces, clamp(ball.x, world.left, world.right), ball.y);
  ball.floor = under?.y ?? 0;
  if (ball.y < ball.floor + RADIUS && ball.vy < 0) {
    ball.y = ball.floor + RADIUS;
    ball.vy = ball.vy < -25 ? -ball.vy * BOUNCES : 0;
  }
  return under;
}

function move(ball: Ball, { left, right }: World): void {
  ball.x += ball.vx * STEP;
  ball.y += ball.vy * STEP;
  ball.turned += (ball.vx / RADIUS) * STEP;
  if ((ball.x < left + RADIUS && ball.vx < 0) || (ball.x > right - RADIUS && ball.vx > 0)) ball.vx *= -0.8;
}

/** Its head, its chest and its hips are in the way of the ball. With its head it hits back. */
function bounceOff(ball: Ball, pet: Pet, by: Seeded): void {
  for (const joint of [HEAD, CHEST, HIP]) {
    const [x, y]: Vec = pet.joints[joint]!;
    const [dx, dy] = [ball.x - x, ball.y - y];
    const far = Math.hypot(dx, dy) || 1;
    const overlap = RADIUS + bodyOf(pet).skull * 0.9 - far;
    if (overlap <= 0) continue;
    const [nx, ny] = [dx / far, dy / far];
    ball.x += nx * overlap * 0.3;
    ball.y += ny * overlap * 0.3;
    const into = (ball.vx - pet.vx) * nx + ball.vy * ny;
    if (into >= 0 || ball.t - ball.lastHit < 0.25) return;
    ball.lastHit = ball.t;
    ball.vx -= into * 1.7 * nx;
    ball.vy -= into * 1.7 * ny;
    if (joint !== HEAD) return;
    ball.vy = Math.max(ball.vy, HEADER.up * pickBetween(by, 0.8, 1.15));
    ball.vx += HEADER.along * (chance(by) < 0.5 ? -1 : 1) * pickBetween(by, 0.4, 1);
    return;
  }
}

/** Where it comes down again, when nobody touches it. */
function landsAt({ x, y, vx, vy, floor }: Ball): number {
  const height = Math.max(0, y - floor - 34);
  return x + vx * ((vy + Math.sqrt(vy ** 2 + 2 * FALLS * height)) / FALLS);
}

/** The nearest goes under it. The others keep their distance, and are ready. */
function play(ball: Ball, here: readonly Pet[], world: World): void {
  const lands = clamp(landsAt(ball), world.left + 20, world.right - 20);
  const order = [...here].sort((one, other) => Math.abs(one.x - lands) - Math.abs(other.x - lands));
  order.forEach((pet, i) => {
    const side = i % 2 ? 1 : -1;
    pet.goal = { x: i ? clamp(lands + side * (30 + i * 22), world.left + 20, world.right - 20) : lands, look: [ball.x, ball.y, 4] };
    if (isDoing(pet, "jump") || isDoing(pet, "land")) return;
    const isOver = Math.abs(ball.x - pet.x) < 15 && ball.vy < 0 && ball.y - pet.joints[HEAD]![1] < JUMPS_AT + RADIUS && ball.y - pet.floor > 40;
    if (!i && isOver) setPlan(pet, [{ do: "jump", high: 14 }]);
    else have(pet, { do: "goForIt" });
  });
}

/** The air is out: it whizzes all over the place, smaller and smaller. */
function flyOff(ball: Ball, pets: readonly Pet[], world: World, by: Seeded): boolean {
  if (ball.air === 1) for (const pet of pets) if (pet.plan[0]?.do === "goForIt") setPlan(pet, [{ do: "stare" }]);
  const turn = ball.t * 11 + Math.sin(ball.t * 23) * 2;
  ball.vx += Math.cos(turn) * 3600 * STEP;
  ball.vy += (Math.sin(turn) * 3000 + 700) * STEP;
  move(ball, world);
  ball.y = clamp(ball.y, ball.floor + 8, world.top - 8);
  ball.air = clamp(1 - (ball.t - LASTS) / DEFLATES_IN, 0, 1);
  for (const pet of pets) pet.goal = { x: pet.x, look: [ball.x, ball.y, 4] };
  if (ball.air > 0) return false;
  pets.forEach((pet) => { if (pet.plan[0]?.do === "stare") setPlan(pet, [{ do: chance(by) < 0.5 ? "wonder" : "lookOut" }]); });
  return true;
}
