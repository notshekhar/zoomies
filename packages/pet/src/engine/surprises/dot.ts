/** A little red light. It darts about, is never where the paw comes down, and then it is gone. Nobody ever finds out what it was. */
import { bodyOf } from "../animals";
import { setPlan } from "../ideas";
import { type Pet, type Seeded, chance, pickBetween } from "../pet";
import { STEP } from "../skeleton";
import { type Surface, type World } from "../surfaces";
import { clamp } from "../vectors";
import { gathered, have, isDoing, meetingPlace, noseReach, standRound } from "./cast";

export interface Dot {
  readonly name: "dot";
  readonly on: Surface["id"];
  t: number;
  x: number;
  y: number;
  vx: number;
  goal: number;
  /** When it goes somewhere else. */
  dartsAt: number;
}

const LASTS = 17;
const FROM_ENDS = 24;
/** Seconds that it stays where it is. */
const STAYS = { least: 0.7, most: 1.9 } as const;
/** It is not a second longer under a paw than this. */
const ESCAPES_IN = 0.12;

export function newDot(pets: readonly Pet[], world: World, by: Seeded): Dot | null {
  const place = meetingPlace(pets, world);
  if (!place) return null;
  const x = pickBetween(by, place.from + FROM_ENDS, place.to - FROM_ENDS);
  return { name: "dot", on: place.id, t: 0, x, y: place.y, vx: 0, goal: x, dartsAt: 1.6 };
}

function dart(dot: Dot, { from, to }: Surface, by: Seeded): void {
  const far = pickBetween(by, 45, 170) * (chance(by) < 0.5 ? -1 : 1);
  const [least, most] = [from + FROM_ENDS, to - FROM_ENDS];
  const x = dot.x + far;
  dot.goal = clamp(x < least || x > most ? dot.x - far : x, least, most);
  dot.dartsAt = dot.t + pickBetween(by, STAYS.least, STAYS.most);
}

/** Moves it on. True when it is gone. */
export function stepDot(dot: Dot, pets: readonly Pet[], world: World, by: Seeded): boolean {
  const place = world.surfaces.find(({ id }) => id === dot.on);
  if (!place) return true;
  dot.t += STEP;
  dot.y = place.y;
  const here = gathered(pets, place, world);
  if (dot.t > dot.dartsAt) dart(dot, place, by);
  dot.vx += ((dot.goal - dot.x) * 14 ** 2 - dot.vx * 2 * 14) * STEP;
  dot.x += dot.vx * STEP;
  if (dot.t > LASTS) {
    here.forEach((pet, i) => setPlan(pet, [i % 2 ? { do: "sniff" } : { do: "lookOut" }, { do: "wonder" }]));
    return true;
  }
  hunt(dot, here, world);
  return false;
}

function hunt(dot: Dot, here: readonly Pet[], world: World): void {
  const near = Math.max(0, ...here.map((pet) => noseReach(bodyOf(pet).reach)));
  for (const pet of standRound(here, dot, near, world)) {
    if (isDoing(pet, "swat")) {
      // The paw is on its way.
      if (pet.plan[0]!.t > 0.25) dot.dartsAt = Math.min(dot.dartsAt, dot.t + ESCAPES_IN);
      continue;
    }
    const canReach = Math.abs(pet.x - dot.x) < near + 6 && Math.abs(pet.vx) < 30;
    have(pet, { do: canReach && isDoing(pet, "goForIt") && pet.plan[0]!.t > 0.5 ? "swat" : "goForIt" });
  }
}
