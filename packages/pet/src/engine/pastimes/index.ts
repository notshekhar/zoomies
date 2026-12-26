/** Hobbies: what a pet does with a thing of its own, for a while, when nothing else is going on. The thing pops up beside it, and is gone when it is done. */
import type { Act } from "../actions";
import { facing, wayOf } from "../expressions";
import { type Action, type Pet, type Plan, type Want, chance, pickBetween } from "../pet";
import { endOf, isUpHigh } from "../places";
import { STEP } from "../skeleton";
import { type World, roomOf } from "../surfaces";
import { drinkCoffee, paint, playGuitar, read, waterPlant } from "./indoors";
import { fish, gazeAtStars, ride, roast, sunbathe } from "./outdoors";

export const PASTIMES = ["skateboard", "fishing", "campfire", "telescope", "sunbathe", "guitar", "book", "plant", "painting", "coffee"] as const;
export type PastimeName = (typeof PASTIMES)[number];

/** The thing it does it with. */
export interface Prop {
  readonly kind: PastimeName;
  x: number;
  readonly z: number;
  readonly floor: number;
  /** On which side of the pet it is: 1 is the right. */
  way: 1 | -1;
  t: number;
  /** Seconds since the pet is done with it. */
  leaving: number;
  /** How far it is, from 0 to 1: the flower has grown, the picture is painted. */
  done: number;
  /** Which picture, which flower, which catch: from 0 to 1. */
  readonly pick: number;
  /** How fast it rolls. */
  v: number;
}

/** What a pet does with it in every step. The thing comes and goes by itself. */
export type Doing = (pet: Pet, action: Action, want: Want, prop: Prop, world: World) => void;

interface Pastime {
  /** How far in front of the pet its thing stands, in cm. */
  readonly ahead: number;
  readonly lasts: readonly [least: number, most: number];
  readonly doing: Doing;
  /** It is only for some hours of the day. */
  readonly isTimeFor?: (hour: number) => boolean;
  /** Only at the edge of something high. */
  readonly needsEdge?: boolean;
}

const isDark = (hour: number): boolean => hour >= 19 || hour < 6;
const isMorning = (hour: number): boolean => hour >= 6 && hour < 12;
const isSunny = (hour: number): boolean => hour >= 10 && hour < 18;

const ALL: Record<PastimeName, Pastime> = {
  skateboard: { ahead: 0, lasts: [9, 14], doing: ride },
  fishing: { ahead: 22, lasts: [11, 17], doing: fish, needsEdge: true },
  campfire: { ahead: 25, lasts: [13, 19], doing: roast, isTimeFor: isDark },
  telescope: { ahead: 17, lasts: [9, 13], doing: gazeAtStars, isTimeFor: isDark },
  sunbathe: { ahead: 0, lasts: [10, 16], doing: sunbathe, isTimeFor: isSunny },
  guitar: { ahead: 0, lasts: [9, 14], doing: playGuitar },
  book: { ahead: 17, lasts: [11, 18], doing: read },
  plant: { ahead: 21, lasts: [10, 12], doing: waterPlant },
  painting: { ahead: 22, lasts: [12, 17], doing: paint },
  coffee: { ahead: 0, lasts: [8, 12], doing: drinkCoffee, isTimeFor: isMorning },
};

/** Seconds it takes to pop up, and to be gone. */
export const PROP_COMES = 0.3;
export const PROP_LEAVES = 0.45;
/** The pet has moved on, in cm. */
const TOO_FAR = 45;
/** Room for the thing itself, in cm. */
const HALF_A_THING = 8;

export function moveProp(pet: Pet): void {
  const { prop } = pet;
  if (!prop) return;
  prop.t += STEP;
  if (pet.plan[0]?.do !== "pastime") prop.leaving += STEP;
  if (prop.leaving > PROP_LEAVES || pet.loose || Math.abs(prop.floor - pet.floor) > 1 || Math.abs(prop.x - pet.x) > TOO_FAR) pet.prop = null;
}

/** On the side it looks to, or the other one when there is no room. Over an edge there is always room. */
function sideFor(pet: Pet, world: World, { ahead, needsEdge }: Pastime): 1 | -1 | null {
  const [from, to] = roomOf(pet, world);
  if (needsEdge) return pet.x > (from + to) / 2 ? 1 : -1;
  const hasRoom = (way: number): boolean => pet.x + way * (ahead + HALF_A_THING) > from && pet.x + way * (ahead + HALF_A_THING) < to;
  const way = wayOf(pet);
  return hasRoom(way) ? way : hasRoom(-way) ? (-way as 1 | -1) : null;
}

/** `action.with` says which one. */
export const pastime: Act = (pet, action, want, world) => {
  const kind = action.with!;
  const one = ALL[kind];
  if (action.t === 0) {
    const way = sideFor(pet, world, one);
    if (!way) return true;
    pet.yawGoal = facing(way, 0.4);
    pet.prop = { kind, x: pet.x + way * one.ahead, z: pet.z, floor: pet.floor, way, t: 0, leaving: 0, done: 0, pick: chance(pet), v: 0 };
  }
  const { prop } = pet;
  if (!prop || prop.kind !== kind) return true;
  one.doing(pet, action, want, prop, world);
  return action.t > (action.for ?? one.lasts[0]);
};

const planOf = (pet: Pet, world: World, kind: PastimeName): readonly Plan[] => {
  const { lasts: [least, most], needsEdge } = ALL[kind];
  const doIt: Plan = { do: "pastime", with: kind, for: pickBetween(pet, least, most) };
  return needsEdge ? [{ do: "go", x: endOf(pet, world) }, doIt] : [doIt];
};

/** How likely each is, against everything else that pets do. */
const LIKELY = 1.1;

/** The ones there is a time and a place for right now. None while the last thing is still being put away. */
export const pastimeIdeas = (pet: Pet, world: World): [name: PastimeName, weight: number, plan: () => readonly Plan[]][] =>
  PASTIMES.filter((kind) => !pet.prop && (ALL[kind].isTimeFor?.(pet.hour) ?? true) && (!ALL[kind].needsEdge || isUpHigh(pet, world))).map((kind) => [kind, LIKELY, () => planOf(pet, world, kind)]);
