/** Hobbies for the edge of a window, for the night, and for sunny days. */
import { YOU, facing, nearPaw, puff } from "../expressions";
import { homeOf } from "../frame";
import type { Pet } from "../pet";
import { LEG, STEP } from "../skeleton";
import { movePet, roomOf } from "../surfaces";
import { add, clamp, during } from "../vectors";
import { holdAt } from "./indoors";
import type { Doing } from "./index";

/** How high the deck of its skateboard is over the floor, in cm. It stands that much higher (draw/pastimes). */
export const DECK = 3.6;
/** A push with a hind paw: seconds from one to the next, how long it takes, and what it gives, in cm a second squared. */
const PUSH = { every: 1.15, takes: 0.36, gives: 210 } as const;
const ROLLS_OUT = 0.42;
/** It brakes this far from the end. */
const BRAKES_AT = 26;

/** Pushes itself off, rolls, and turns round before the edge. Its paws stay where they are on the board: the board carries it. */
export const ride: Doing = (pet, action, want, prop, world) => {
  const { t } = action;
  const [from, to] = roomOf(pet, world);
  const left = prop.way > 0 ? to - pet.x : pet.x - from;
  const push = (t - 0.8) % PUSH.every;
  const isLast = t > (action.for ?? 10) - 1.4;
  const isPushing = t > 0.8 && !isLast && left > BRAKES_AT * 2 && push < PUSH.takes;
  if (isPushing) prop.v += prop.way * PUSH.gives * STEP;
  prop.v -= prop.v * ROLLS_OUT * STEP;
  if (left < BRAKES_AT || isLast) prop.v -= prop.v * 5 * STEP;
  if (left < BRAKES_AT && Math.abs(prop.v) < 9) turnRound(pet, prop);
  const by = clamp(pet.x + prop.v * STEP, from, to) - pet.x;
  movePet(pet, [by, 0, 0]);
  prop.x = pet.x;
  Object.assign(want, { pose: "crouch", dip: Math.abs(prop.v) * 0.006, ears: Math.min(0.8, Math.abs(prop.v) / 130), lean: Math.sin(t * 3.3) * 0.7, look: { x: pet.x + prop.way * 70, y: pet.floor + 14, z: pet.z + 20 }, isHappy: Math.abs(prop.v) > 60 });
  if (!isPushing) return;
  const hind = nearPaw(pet) + 2;
  want.paws = [{ leg: hind, quick: 0.05, to: add(homeOf(pet, hind), [-prop.way * during(push, 0, PUSH.takes) * 6, -DECK * Math.sin((push / PUSH.takes) * Math.PI), LEG[hind]!.side * 1.5]) }];
};

function turnRound(pet: Pet, prop: { way: 1 | -1; v: number }): void {
  prop.way = -prop.way as 1 | -1;
  prop.v = 0;
  pet.yawGoal = facing(prop.way, 0.4);
}

/** Seconds before the end that something bites, and that it has it out. */
const BITES = 5.2;
const LANDED = 3.2;
/** Its line hangs over the edge. Sometimes it is even a fish. */
export const fish: Doing = (pet, action, want, prop) => {
  const left = (action.for ?? 12) - action.t;
  want.pose = "sit";
  want.look = { x: prop.x + prop.way * 12, y: prop.floor - 20, z: prop.z + 10 };
  if (left > BITES) {
    want.eyes = action.t % 7 > 4.5 ? 0.35 : 0.9;
    return holdAt(pet, want, [7, -2 + Math.sin(action.t * 1.4) * 0.5, 0.4]);
  }
  prop.done = during(BITES - left, 0, BITES - LANDED);
  if (left > LANDED) {
    Object.assign(want, { eyes: 1.35, ears: 0.4, shake: Math.sin(action.t * 24) * 0.12, lean: Math.sin(action.t * 9) * 0.9 });
    if (!action.isDone) puff(pet, "!!");
    action.isDone = true;
    return holdAt(pet, want, [6, 1 + Math.sin(action.t * 17) * 1.2, 0.4], 0.05);
  }
  Object.assign(want, { look: { x: prop.x, y: prop.floor + 14, z: prop.z + 20 }, isHappy: true, tilt: 0.28, eyes: 1.2 });
  holdAt(pet, want, [6.5, 2.5, 0.4]);
};

/** A stick, something sweet on it, and a fire to look into. */
export const roast: Doing = (pet, action, want, prop) => {
  const { t } = action;
  const eats = (action.for ?? 13) - 2.6;
  prop.done = clamp(t / eats, 0, 1);
  want.pose = "sit";
  if (t > eats) {
    Object.assign(want, { eyes: 0, isHappy: true, mouth: Math.max(0, Math.sin(t * 13)) * 0.35 });
    holdAt(pet, want, [6, 3.4, 0.2]);
    if (!action.isDone) puff(pet, "yum");
    action.isDone = true;
    return;
  }
  Object.assign(want, { look: { x: prop.x, y: prop.floor + 6, z: prop.z + 2 }, eyes: t % 6 > 4 ? 0.2 : 0.8, isHappy: true, tilt: Math.sin(t * 0.9) * 0.14 });
  holdAt(pet, want, [7.2, -2.6 + Math.sin(t * 1.7) * 0.6, 0.4]);
};

/** One eye to the glass. There is always one that falls. */
export const gazeAtStars: Doing = (pet, action, want, prop) => {
  const { t } = action;
  const falls = 5;
  prop.done = during(t, falls, falls + 0.9);
  Object.assign(want, { pose: "sit", nod: 0.1, lean: Math.sin(t * 1.1) * 0.4, look: { x: prop.x + prop.way * 40, y: prop.floor + 60, z: prop.z + 8 } });
  if (t < falls) return;
  Object.assign(want, { eyes: 1.35, mouth: 0.25 });
  if (!action.isDone) puff(pet, "oooh");
  action.isDone = true;
  if (t > falls + 2) want.look = YOU;
};

/** On its back, belly to the sun. Do not disturb. */
export const sunbathe: Doing = (pet, action, want, prop) => {
  const left = (action.for ?? 10) - action.t;
  Object.assign(want, { eyes: 0, isHappy: true, flop: action.t > 0.6 && left > 1 ? 1 : 0, pose: "loaf" });
  prop.done = pet.flop.at;
};
