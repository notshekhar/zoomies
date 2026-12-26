/** Somebody from far away has a look at one of them: up it goes in the light, over the screen, and down again somewhere else. */
import { setPlan } from "../ideas";
import { type Pet, type Seeded, chance, pickBetween } from "../pet";
import { STEP } from "../skeleton";
import { type World, surfaceUnder } from "../surfaces";
import { type Vec, clamp } from "../vectors";
import { canCome, have } from "./cast";
import { HOLDS_UP, type Wind, blow } from "./wind";

export interface Ufo {
  readonly name: "ufo";
  part: "comes" | "lifts" | "carries" | "leaves";
  t: number;
  since: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** How high it stays, and where it lets go. */
  readonly high: number;
  readonly letsGoAt: number;
  readonly guest: Pet;
  /** 0: no light. 1: all of it. */
  beam: number;
  /** Where its light ends, for whoever draws it. */
  floor: number;
}

/** Over the pet's floor, in cm. */
const HOVERS = 165;
/** The pet hangs so far under it. */
const UNDER = 44;
const LIFTS_FOR = 2.6;
const LONGEST_WAY = 9;
/** Something this heavy starts and stops slowly. */
const STEERS = 2.6;

export function newUfo(pets: readonly Pet[], world: World, by: Seeded): Ufo | null {
  const able = pets.filter(canCome);
  const guest = able[Math.floor(chance(by) * able.length)];
  if (!guest) return null;
  const { left, right, top } = world;
  const from = chance(by) < 0.5 ? left - 60 : right + 60;
  const far = pickBetween(by, 160, 320) * (guest.x < (left + right) / 2 ? 1 : -1);
  return {
    name: "ufo", part: "comes", t: 0, since: 0, x: from, y: top - 20, vx: 0, vy: 0,
    high: Math.min(guest.floor + HOVERS, top - 24), letsGoAt: clamp(guest.x + far, left + 50, right - 50), guest, beam: 0, floor: guest.floor,
  };
}

function next(ufo: Ufo, part: Ufo["part"]): void {
  ufo.part = part;
  ufo.since = 0;
}

function steer(ufo: Ufo, x: number, y: number): void {
  ufo.vx += ((x - ufo.x) * STEERS ** 2 - ufo.vx * 2 * STEERS) * STEP;
  ufo.vy += ((y + Math.sin(ufo.t * 2.4) * 3 - ufo.y) * STEERS ** 2 - ufo.vy * 2 * STEERS) * STEP;
  ufo.x += ufo.vx * STEP;
  ufo.y += ufo.vy * STEP;
}

/** Straight up in the light, slower the nearer it is, and slowly round. */
const windIn = (ufo: Ufo): Wind => ([x, y, z]: Vec): Vec => {
  const dx = x - ufo.x;
  return [ufo.vx - dx * 5 - z * 1.6, HOLDS_UP + clamp((ufo.y - UNDER - y) * 1.6, -40, 70), dx * 1.6 - z * 5];
};

/** Moves it on. True when it is gone. */
export function stepUfo(ufo: Ufo, pets: readonly Pet[], world: World): boolean {
  ufo.t += STEP;
  ufo.since += STEP;
  const { guest } = ufo;
  // Its light reaches down to the one it takes, and after that to whatever is under it.
  const under = ufo.part === "carries" || ufo.part === "leaves" ? surfaceUnder(world.surfaces, clamp(ufo.x, world.left, world.right), ufo.y - 10)?.y : undefined;
  if (under !== undefined) ufo.floor += (under - ufo.floor) * 5 * STEP;
  for (const pet of pets) {
    if (pet === guest && ufo.part !== "leaves" && ufo.part !== "comes") continue;
    pet.goal = { x: pet.x, look: [ufo.x, ufo.y, 0] };
    if (canCome(pet) && ufo.y < world.top - 10) have(pet, { do: "stare" });
  }
  // You are quicker, or it is not there any more.
  const isTaken = !pets.includes(guest) || guest.hold !== null;
  if (isTaken && ufo.part !== "leaves") next(ufo, "leaves");
  PARTS[ufo.part](ufo, world);
  const isLit = ufo.part === "lifts" || ufo.part === "carries";
  ufo.beam = clamp(ufo.beam + (isLit ? 3 : -3) * STEP, 0, 1);
  if (ufo.y < world.top + 40) return false;
  for (const pet of pets) if (pet.plan[0]?.do === "stare") setPlan(pet, [{ do: "wonder" }]);
  return true;
}

const PARTS: Record<Ufo["part"], (ufo: Ufo, world: World) => void> = {
  comes(ufo) {
    const { guest } = ufo;
    steer(ufo, guest.x, ufo.high);
    if (Math.abs(ufo.x - guest.x) < 5 && Math.abs(ufo.y - ufo.high) < 6 && canCome(guest)) next(ufo, "lifts");
    else if (ufo.since > LONGEST_WAY) next(ufo, "leaves");
  },
  lifts(ufo) {
    steer(ufo, ufo.x, ufo.high);
    if (ufo.beam > 0.9) blow(ufo.guest, windIn(ufo));
    if (ufo.since > LIFTS_FOR) next(ufo, "carries");
  },
  carries(ufo) {
    steer(ufo, ufo.letsGoAt, ufo.high);
    blow(ufo.guest, windIn(ufo));
    if (Math.abs(ufo.x - ufo.letsGoAt) > 4 && ufo.since < LONGEST_WAY) return;
    ufo.guest.plan = [{ do: "land", t: 0 }];
    next(ufo, "leaves");
  },
  leaves(ufo, world) {
    // It stays for a moment to see it land.
    steer(ufo, ufo.x, ufo.since < 1.2 ? ufo.high : world.top + 90);
  },
};
