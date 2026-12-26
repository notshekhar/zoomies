/** A balloon comes down on its string. Somebody has to take it in its mouth, and then it is on its way up. Until there is a pop. */
import { setPlan } from "../ideas";
import { hangFrom, letFall } from "../loose";
import { type Pet, type Seeded, chance, pickBetween } from "../pet";
import { HEAD, STEP } from "../skeleton";
import type { World } from "../surfaces";
import { type Vec, clamp } from "../vectors";
import { canCome, have } from "./cast";
import { HOLDS_UP, blow } from "./wind";

export interface Balloon {
  readonly name: "balloon";
  part: "comes" | "lifts" | "pops";
  t: number;
  since: number;
  x: number;
  y: number;
  vx: number;
  readonly guest: Pet;
  /** The end of its string. */
  end: readonly [x: number, y: number];
  readonly hue: number;
  readonly high: number;
}

export const STRING = 34;
/** In cm a second. */
const SINKS = 62;
const RISES = 34;
const LONGEST_WAIT = 16;
export const POPS_FOR = 0.5;

export function newBalloon(pets: readonly Pet[], world: World, by: Seeded): Balloon | null {
  const able = pets.filter(canCome);
  const guest = able[Math.floor(chance(by) * able.length)];
  if (!guest) return null;
  const x = clamp(guest.x + pickBetween(by, -90, 90), world.left + 40, world.right - 40);
  const high = Math.min(world.top - 40, guest.floor + pickBetween(by, 170, 260));
  return { name: "balloon", part: "comes", t: 0, since: 0, x, y: world.top + 20, vx: 0, guest, end: [x, world.top - STRING], hue: chance(by), high };
}

function next(balloon: Balloon, part: Balloon["part"]): void {
  balloon.part = part;
  balloon.since = 0;
}

/** Moves it on. True when it is gone. */
export function stepBalloon(balloon: Balloon, pets: readonly Pet[]): boolean {
  balloon.t += STEP;
  balloon.since += STEP;
  for (const pet of pets) {
    if (pet === balloon.guest) continue;
    pet.goal = { x: pet.x, look: [balloon.x, balloon.y, 0] };
    if (canCome(pet)) have(pet, { do: "stare" });
  }
  const { guest } = balloon;
  // You took it out of its mouth, or took the pet.
  if (balloon.part !== "pops" && (!pets.includes(guest) || guest.hold)) next(balloon, "pops");
  PARTS[balloon.part](balloon);
  if (balloon.part !== "pops" || balloon.since < POPS_FOR) return false;
  for (const pet of pets) if (pet.plan[0]?.do === "stare") setPlan(pet, [{ do: "wonder" }]);
  return true;
}

/** The string hangs down, and lags behind a little. */
const hang = (balloon: Balloon): void => { balloon.end = [balloon.x - balloon.vx * 0.1 + Math.sin(balloon.t * 1.9) * 2, balloon.y - STRING]; };

const PARTS: Record<Balloon["part"], (balloon: Balloon) => void> = {
  comes(balloon) {
    const { guest } = balloon;
    const [, headY] = guest.joints[HEAD]!;
    // It comes down until a stretched neck gets to the string.
    balloon.y += clamp((headY + STRING - 2 - balloon.y) * 1.2, -SINKS, SINKS) * STEP;
    balloon.vx = Math.sin(balloon.t * 0.9) * 9;
    balloon.x += balloon.vx * STEP;
    hang(balloon);
    guest.goal = { x: balloon.x, look: [balloon.end[0], balloon.end[1], 2] };
    if (canCome(guest)) have(guest, { do: "goForIt" });
    const isThere = Math.abs(guest.x - balloon.x) < 14 && Math.abs(balloon.end[1] - headY) < 9;
    if (isThere && canCome(guest)) next(balloon, "lifts");
    else if (balloon.since > LONGEST_WAIT) next(balloon, "pops");
  },
  lifts(balloon) {
    const { guest } = balloon;
    balloon.vx += (Math.sin(balloon.t * 0.8) * 46 - balloon.vx) * STEP;
    balloon.x += balloon.vx * STEP;
    balloon.y += RISES * clamp(balloon.since / 1.5, 0, 1) * STEP;
    const isUp = balloon.y - STRING - 8;
    blow(guest, ([x, y, z]: Vec): Vec => [balloon.vx - (x - balloon.x) * 4, HOLDS_UP + clamp((isUp - 12 - y) * 3, -60, 80), -z * 4]);
    hangFrom(guest);
    const [headX, headY] = guest.joints[HEAD]!;
    balloon.end = [headX, headY - 2];
    if (balloon.y < balloon.high) return;
    letFall(guest);
    guest.plan = [{ do: "land", t: 0 }, { do: "spook", t: 0 }];
    next(balloon, "pops");
  },
  pops() {},
};
