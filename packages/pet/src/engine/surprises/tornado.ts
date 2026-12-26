/** A small tornado crosses the screen. Whoever does not get away in time goes round and round, is thrown out, and lands on its feet. */
import { setPlan } from "../ideas";
import { speedOf } from "../loose";
import { type Pet, type Seeded, chance, pickBetween } from "../pet";
import { CHEST, STEP } from "../skeleton";
import { type World, lowestOf, roomOf } from "../surfaces";
import type { Vec } from "../vectors";
import { clamp } from "../vectors";
import { canCome } from "./cast";
import { HOLDS_UP, type Wind, blow, blowWool } from "./wind";

/** What it has caught, since when, and for how long it keeps it. */
interface Catch {
  readonly what: Pet | Pet["wool"];
  readonly until: number;
  /** How far up it is held, as a part of the whole. No two are in the same place. */
  readonly high: number;
}

export interface Tornado {
  readonly name: "tornado";
  t: number;
  x: number;
  readonly way: 1 | -1;
  readonly floor: number;
  readonly high: number;
  caught: readonly Catch[];
  /** They have seen it, and run. */
  warned: readonly Pet[];
}

/** In cm a second. */
const TRAVELS = 74;
const HIGHEST = 230;
/** So far outside the screen it begins and ends, in cm. */
const OUTSIDE = 70;
/** So near, in cm, it takes you along. */
const CATCHES = 24;
const SEEN_FROM = 300;
/** Seconds that it keeps something. */
const KEEPS = { least: 1.7, most: 3.4 } as const;
const HELD_AT = [0.55, 0.3, 0.8, 0.42, 0.68] as const;
/** From one to the next where they wait for it to be over, in cm. */
const HIDES_APART = 36;
/** It throws nothing against the end of the screen. */
const LETS_GO_BEFORE = 60;

export function newTornado(world: World, by: Seeded): Tornado {
  const way = chance(by) < 0.5 ? 1 : -1;
  const floor = lowestOf(world.surfaces);
  return { name: "tornado", t: 0, x: way > 0 ? world.left - OUTSIDE : world.right + OUTSIDE, way, floor, high: Math.min(HIGHEST, world.top - floor - 30), caught: [], warned: [] };
}

/** Where the middle of the funnel is at a height: it bends and sways. */
export const middleAt = ({ x, t, way }: Tornado, up: number): number => x - way * up * 0.12 + Math.sin(t * 2.3 + up * 0.018) * up * 0.09;

/** Round, a little inwards, and up: fast near the floor, and no more than it takes to stay there near the top. */
const windIn = (tornado: Tornado, high: number): Wind => ([x, y, z]: Vec): Vec => {
  const up = y - tornado.floor;
  const [dx, far] = [x - middleAt(tornado, up), Math.max(4, Math.hypot(x - middleAt(tornado, up), z))];
  const round = ROUND * clamp(far / 12, 0.3, 1);
  return [tornado.way * TRAVELS - (z / far) * round - dx * INWARDS, HOLDS_UP + (tornado.high * high - up) * 1.6, (dx / far) * round - z * INWARDS];
};
const ROUND = 170;
const INWARDS = 7;

function runAway(tornado: Tornado, pet: Pet, world: World): void {
  const inFront = tornado.warned.length * HIDES_APART;
  tornado.warned = [...tornado.warned, pet];
  const [from, to] = roomOf(pet, world);
  setPlan(pet, [{ do: "go", x: tornado.way > 0 ? Math.max(from, to - inFront) : Math.min(to, from + inFront), pace: "run" }, { do: "rest", pose: "crouch", eyes: 1.3, for: 3 }]);
}

/** Moves it on. True when it is gone. */
export function stepTornado(tornado: Tornado, pets: readonly Pet[], world: World, by: Seeded): boolean {
  tornado.t += STEP;
  tornado.x += tornado.way * TRAVELS * STEP;
  const windFor = (what: Catch["what"]): Wind => windIn(tornado, tornado.caught.find((one) => one.what === what)?.high ?? 0);
  for (const pet of pets) {
    pet.goal = { x: pet.x, look: [tornado.x, tornado.floor + 60, 0] };
    if (canCome(pet) && !tornado.warned.includes(pet) && Math.abs(tornado.x - pet.x) < SEEN_FROM) runAway(tornado, pet, world);
    if (!pet.hold && isTaken(tornado, pet, pet.joints[CHEST]!, world, by)) blow(pet, windFor(pet));
    else if (pet.loose && !pet.hold && tornado.caught.some(({ what }) => what === pet)) thrownOut(pet);
    const { wool } = pet;
    if (!pet.hold && !pet.hasWool && isTaken(tornado, wool, [wool.x, wool.y, wool.z], world, by)) blowWool(wool, windFor(wool));
  }
  return tornado.way > 0 ? tornado.x > world.right + OUTSIDE : tornado.x < world.left - OUTSIDE;
}

function isTaken(tornado: Tornado, what: Catch["what"], [x, y]: Vec, world: World, by: Seeded): boolean {
  if (tornado.x < world.left + LETS_GO_BEFORE || tornado.x > world.right - LETS_GO_BEFORE) return false;
  const had = tornado.caught.find((one) => one.what === what);
  if (had) return tornado.t < had.until;
  const up = y - tornado.floor;
  if (up > tornado.high || Math.abs(x - middleAt(tornado, up)) > CATCHES) return false;
  tornado.caught = [...tornado.caught, { what, until: tornado.t + pickBetween(by, KEEPS.least, KEEPS.most), high: HELD_AT[tornado.caught.length % HELD_AT.length]! }];
  return true;
}

/** It flies where it was going, and looks where it lands. Down there it needs a moment. */
function thrownOut(pet: Pet): void {
  if (pet.plan.length > 1) return;
  const [vx] = speedOf(pet);
  pet.yawGoal = vx > 0 ? 0.3 : Math.PI - 0.3;
  pet.plan = [{ do: "land", t: 0 }, { do: "rest", pose: "sit", for: 1.4, t: 0 }, { do: "sneeze", t: 0 }];
}
