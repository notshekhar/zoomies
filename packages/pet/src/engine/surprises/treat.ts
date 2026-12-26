/**
 * Something to eat falls from the sky, and everybody wants it. The first two pull at it from both sides
 * until one has it, that one runs off with it, the others after it, and then they have to watch it eat.
 */
import { bodyOf } from "../animals";
import { headFrame } from "../headFrame";
import { setPlan } from "../ideas";
import { type Pet, type Seeded, chance, pickBetween } from "../pet";
import { GRAVITY, HEAD, STEP } from "../skeleton";
import { type Surface, type World, roomOf } from "../surfaces";
import { type Vec, add, clamp } from "../vectors";
import { gathered, have, isDoing, meetingPlace, noseReach, standRound } from "./cast";

export const FOODS = ["fish", "drumstick", "carrot", "donut"] as const;

export interface Treat {
  readonly name: "treat";
  readonly food: (typeof FOODS)[number];
  readonly on: Surface["id"];
  part: "falls" | "race" | "tug" | "runOff" | "feast" | "gone";
  t: number;
  /** Seconds in this part. */
  since: number;
  x: number;
  y: number;
  /** The height of what it is over. */
  floor: number;
  vx: number;
  vy: number;
  turned: number;
  /** 1: all of it is there. */
  left: number;
  /** The two that pull, the one on its left first. */
  pullers: readonly [Puller, Puller] | null;
  /** Where they began to pull. */
  tugFrom: number;
  owner: Pet | null;
}

interface Puller {
  readonly pet: Pet;
  readonly power: number;
  /** It pulls in bursts. */
  readonly beat: number;
}

/** Half as high as it is, in cm. */
export const LIES = 4.6;
const BOUNCES = 0.38;
/** So far one has to pull it to its side to have it, in cm. */
const WON_AFTER = 26;
/** In cm a second squared: what a strong pull does to it, and how much the four paws on the floor hold against it. */
const PULL = 420;
const HOLDS = 5;
const LONGEST_TUG = 5;
const EATS_FOR = 3.6;
/** Nobody came for it. */
const LIES_FOR = 14;
/** So long the first one is polite, in seconds. */
const WAITS_FOR = 6;

export function newTreat(pets: readonly Pet[], world: World, by: Seeded): Treat | null {
  const place = meetingPlace(pets, world);
  const one = pets.find((pet) => !pet.loose);
  if (!place || !one) return null;
  const [from, to] = roomOf(one, { ...world, surfaces: [place] });
  const x = pickBetween(by, from + (to - from) * 0.25, to - (to - from) * 0.25);
  return { name: "treat", food: FOODS[Math.floor(chance(by) * FOODS.length)]!, on: place.id, part: "falls", t: 0, since: 0, x, y: world.top + 10, floor: place.y, vx: pickBetween(by, -20, 20), vy: 0, turned: 0, left: 1, pullers: null, tugFrom: x, owner: null };
}

function next(treat: Treat, part: Treat["part"]): void {
  treat.part = part;
  treat.since = 0;
}

/** Moves it on. True when nothing of it is left. */
export function stepTreat(treat: Treat, pets: readonly Pet[], world: World, by: Seeded): boolean {
  const place = world.surfaces.find(({ id }) => id === treat.on);
  // What it lay on is gone, and so is it.
  if (!place) return true;
  treat.t += STEP;
  treat.since += STEP;
  treat.floor = place.y;
  const here = gathered(pets, place, world);
  if (isLost(treat, here)) {
    Object.assign(treat, { pullers: null, owner: null, vx: 0, vy: 0 });
    next(treat, "falls");
  }
  PARTS[treat.part](treat, here, world, place, by);
  return treat.part === "gone";
}

/** You took one that had it in its mouth. */
const isLost = ({ owner, pullers }: Treat, here: readonly Pet[]): boolean => (owner !== null && !here.includes(owner)) || (pullers?.some(({ pet }) => !here.includes(pet)) ?? false);

type Part = (treat: Treat, here: readonly Pet[], world: World, place: Surface, by: Seeded) => void;

const reachOf = (pet: Pet): number => noseReach(bodyOf(pet).reach);

/** Everybody to it, as near as there is room. */
function allRound(treat: Treat, pets: readonly Pet[], world: World, act: "goForIt" | "beg"): Pet[] {
  const near = Math.max(0, ...pets.map(reachOf));
  const order = standRound(pets, treat, near, world);
  // Whoever is not there yet first has to get there.
  for (const pet of order) have(pet, { do: act === "beg" && isNearGoal(pet) ? "beg" : "goForIt" });
  return order;
}

/** One that already sits there does not get up for every little step. */
const isNearGoal = (pet: Pet): boolean => Math.abs(pet.goal!.x - pet.x) < (isDoing(pet, "beg") ? 20 : 9);

function drop(treat: Treat, { from, to, y }: Surface): void {
  treat.vy -= GRAVITY * STEP;
  treat.x += treat.vx * STEP;
  treat.y += treat.vy * STEP;
  treat.x = clamp(treat.x, from + LIES * 3, to - LIES * 3);
  // It comes to lie flat.
  treat.turned += (treat.vx * 0.12 - (treat.vy === 0 ? Math.sin(treat.turned) * 9 : 0)) * STEP;
  if (treat.y > y + LIES) return;
  treat.y = y + LIES;
  treat.vy = treat.vy < -60 ? -treat.vy * BOUNCES : 0;
  treat.vx *= 0.7;
}

const falls: Part = (treat, here, world, place) => {
  drop(treat, place);
  allRound(treat, here, world, "goForIt");
  if (treat.vy === 0 && treat.y <= place.y + LIES + 0.01) next(treat, "race");
};

const hasCome = (pet: Pet): boolean => Math.abs(pet.goal!.x - pet.x) < 5 && Math.abs(pet.vx) < 25;

const race: Part = (treat, here, world, _place, by) => {
  const [first, second] = allRound(treat, here, world, "goForIt");
  if (!first) {
    if (treat.since > LIES_FOR) next(treat, "gone");
    return;
  }
  const isAlone = !second || treat.since > WAITS_FOR;
  const [owner] = [first, second].filter((pet) => pet && hasCome(pet));
  if (isAlone && owner) {
    treat.owner = owner;
    return next(treat, "feast");
  }
  if (!second || !hasCome(first) || !hasCome(second)) return;
  const puller = (pet: Pet): Puller => ({ pet, power: pickBetween(by, 0.8, 1.2), beat: pickBetween(by, 3, 5) });
  treat.pullers = first.x < second.x ? [puller(first), puller(second)] : [puller(second), puller(first)];
  Object.assign(treat, { vx: 0, tugFrom: treat.x });
  next(treat, "tug");
};

const pullOf = ({ power, beat }: Puller, t: number): number => power * (0.55 + 0.45 * Math.sin(t * beat + beat * 7));

const tugOfWar: Part = (treat, here, world, place) => {
  const [left, right] = treat.pullers!;
  treat.vx += ((pullOf(right, treat.since) - pullOf(left, treat.since)) * PULL - treat.vx * HOLDS) * STEP;
  const was = treat.x;
  treat.x = clamp(treat.x + treat.vx * STEP, place.from + 40, place.to - 40);
  treat.turned += (treat.x - was) * 0.02;
  for (const [{ pet }, side] of [[left, -1], [right, 1]] as const) {
    pet.goal = { x: treat.x + side * reachOf(pet), look: [treat.x, treat.y, 0] };
    have(pet, { do: "tug" });
    treat.y += (Math.max(place.y + LIES, Math.min(pet.joints[HEAD]![1] - 3, place.y + 10)) - treat.y) * 3 * STEP;
  }
  allRound(treat, here.filter((pet) => pet !== left.pet && pet !== right.pet), world, "beg");
  const pulled = treat.x - treat.tugFrom;
  if (Math.abs(pulled) < WON_AFTER && treat.since < LONGEST_TUG) return;
  const [winner, loser] = pulled < 0 ? [left.pet, right.pet] : [right.pet, left.pet];
  takeAway(treat, winner, loser, world);
};

/** One of them has it, and runs to where there is more room. The other one lands on its behind. */
function takeAway(treat: Treat, winner: Pet, loser: Pet, world: World): void {
  const [from, to] = roomOf(winner, world);
  // Not through the one that wants it back.
  const x = winner.x < loser.x ? Math.max(from, winner.x - RUNS_OFF) : Math.min(to, winner.x + RUNS_OFF);
  setPlan(winner, [{ do: "go", x, pace: "run" }]);
  setPlan(loser, [{ do: "rest", pose: "sit", eyes: 1.3, for: 0.8 }]);
  Object.assign(treat, { owner: winner, pullers: null });
  next(treat, "runOff");
}
const RUNS_OFF = 170;

const runOff: Part = (treat, here, world) => {
  const owner = treat.owner!;
  carry(treat, owner);
  for (const pet of here) {
    // One that has just sat down hard gets up first.
    if (pet === owner || (isDoing(pet, "rest") && treat.since < 0.8)) continue;
    const behind = Math.sign(pet.x - owner.x) || 1;
    const [from, to] = roomOf(pet, world);
    pet.goal = { x: clamp(owner.x + behind * 44, from, to), look: owner.joints[HEAD]! };
    have(pet, { do: "goForIt" });
  }
  if (treat.since > 0.5 && !isDoing(owner, "go")) next(treat, "feast");
};

/** It hangs from the mouth, and goes where the head goes. */
function carry(treat: Treat, pet: Pet): void {
  const { snout } = bodyOf(pet);
  const { ahead, up } = headFrame(pet);
  const [x, y]: Vec = add(add(pet.joints[HEAD]!, ahead, snout.to[0] + 1.5), up, snout.to[1] - 1.5);
  treat.x += (x - treat.x) * 0.2;
  treat.y += (y - treat.y) * 0.2;
}

const feast: Part = (treat, here, world, place) => {
  const owner = treat.owner!;
  const others = here.filter((pet) => pet !== owner);
  const way = Math.sign(Math.cos(owner.yawGoal)) || 1;
  if (treat.since < STEP * 1.5) owner.goal = { x: owner.x, look: [owner.x + way * reachOf(owner), place.y + LIES, 2] };
  const [x, y] = owner.goal!.look;
  treat.x += (x - treat.x) * 8 * STEP;
  treat.y += (y - treat.y) * 8 * STEP;
  have(owner, { do: "munch" });
  treat.left = clamp(1 - (treat.since - 0.5) / EATS_FOR, 0, 1);
  watchFromAfar(treat, owner, others, world);
  if (treat.left > 0) return;
  setPlan(owner, [{ do: "cheer" }, { do: "rest", pose: "loaf", for: 4 }]);
  others.forEach((pet, i) => setPlan(pet, [i ? { do: "rest", pose: "sit", for: 2 } : { do: "mope" }]));
  next(treat, "gone");
};

/** In a line on the side where the food is, or behind it when there is no room there. */
function watchFromAfar(treat: Treat, owner: Pet, others: readonly Pet[], world: World): void {
  others.forEach((pet, i) => {
    const [from, to] = roomOf(pet, world);
    const side = Math.sign(pet.x - owner.x) || 1;
    const nth = others.slice(0, i).filter((one) => (Math.sign(one.x - owner.x) || 1) === side).length;
    pet.goal = { x: clamp(owner.x + side * (46 + nth * 34), from, to), look: [treat.x, treat.y, 0] };
    have(pet, { do: isNearGoal(pet) ? "beg" : "goForIt" });
  });
}

const PARTS: Record<Treat["part"], Part> = { falls, race, tug: tugOfWar, runOff, feast, gone: () => {} };
