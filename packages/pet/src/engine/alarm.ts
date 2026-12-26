/**
 * Something sudden: you throw the wool or one of them, a window opens or is gone, the mouse shoots past.
 * They look up, each a moment later than the one before. What flies close by makes them jump, and what was thrown they run after.
 */
import { speedOf } from "./loose";
import { setPlan } from "./ideas";
import type { ActionName, Pet, Plan } from "./pet";
import { CHEST, STEP } from "./skeleton";
import { canCome, gathered, have, isDoing, standRound, noseReach } from "./surprises/cast";
import { bodyOf } from "./animals";
import { type World, surfaceUnder } from "./surfaces";
import { type Vec, minus, size } from "./vectors";

type Thrown = { readonly what: "wool" | "pet"; readonly pet: Pet };

export interface Alarm {
  /** What flies, or null when there is only a place to look at. */
  readonly thrown: Thrown | null;
  at: Vec;
  speed: number;
  t: number;
  /** Seconds since it came to rest. */
  still: number;
  /** They have jumped out of its way already. */
  flinched: readonly Pet[];
}

/** What of whom you hold. */
export type Held = readonly Thrown[];
export const heldNow = (pets: readonly Pet[]): Held => pets.flatMap((pet) => (pet.hold ? [{ what: pet.hold.what, pet }] : []));

const flying = ({ what, pet }: Thrown): { at: Vec; speed: number } =>
  what === "wool" ? { at: [pet.wool.x, pet.wool.y, pet.wool.z], speed: Math.hypot(pet.wool.vx, pet.wool.vy) } : { at: pet.joints[CHEST]!, speed: pet.loose ? size(speedOf(pet)) : 0 };

/** In cm a second. Something set down gently is no news. */
const SUDDEN = 150;
/** The first one looks after so many seconds, and each of the others that much later. */
const LOOKS_AFTER = 0.09;
const EACH_LATER = 0.07;
/** They stand and stare for so long before they run. */
const STARES_FOR = 0.4;
/** Whatever flies past so near and so fast makes a pet jump. */
const FLINCHES = { near: 34, speed: 190 } as const;
const LOOKS_FOR = 1.3;
const LONGEST = 8;
const DONE_AFTER = 1.1;

/** What you have just thrown, if you have. */
export function thrownNow(before: Held, pets: readonly Pet[]): Alarm | null {
  const released = before.find(({ pet, what }) => pets.includes(pet) && pet.hold?.what !== what);
  if (!released) return null;
  const { at, speed } = flying(released);
  return speed < SUDDEN ? null : { thrown: released, at, speed, t: 0, still: 0, flinched: [] };
}

export const lookThere = (x: number, y: number): Alarm => ({ thrown: null, at: [x, y, 0], speed: 0, t: 0, still: 0, flinched: [] });

/** A jump, a fall or somebody's turn to be carried off is finished first. */
const BUSY: ReadonlySet<ActionName> = new Set(["jump", "land", "travel"]);

/** Moves it on. True when it is over, and everybody goes back to whatever they like. */
export function stepAlarm(alarm: Alarm, pets: readonly Pet[], world: World): boolean {
  alarm.t += STEP;
  if (alarm.thrown) {
    // You caught it again, or it is not there any more.
    if (alarm.thrown.pet.hold || !pets.includes(alarm.thrown.pet)) return finish(pets);
    Object.assign(alarm, flying(alarm.thrown));
    alarm.still = alarm.speed < 12 ? alarm.still + STEP : 0;
  }
  const watching = pets.filter((pet) => canCome(pet) && !BUSY.has(pet.plan[0]?.do ?? "rest") && !(alarm.thrown?.what === "pet" && alarm.thrown.pet === pet));
  // From then on whoever is on the way there is left alone.
  const isStaring = !alarm.thrown || alarm.t < STARES_FOR;
  watching.forEach((pet, i) => {
    pet.goal = { x: pet.x, look: alarm.at };
    if (isFlinching(alarm, pet)) flinch(alarm, pet);
    else if (isStaring && alarm.t > LOOKS_AFTER + i * EACH_LATER) have(pet, { do: "stare" });
  });
  if (!alarm.thrown) return alarm.t > LOOKS_FOR ? finish(pets) : false;
  if (alarm.t > STARES_FOR) runAfter(alarm, watching, world);
  if (alarm.t < LONGEST && alarm.still < DONE_AFTER) return false;
  return arrive(alarm, pets);
}

const isFlinching = ({ thrown, at, speed, flinched }: Alarm, pet: Pet): boolean =>
  speed > FLINCHES.speed && !flinched.includes(pet) && thrown?.pet !== pet && size(minus(at, pet.joints[CHEST]!)) < FLINCHES.near;

function flinch(alarm: Alarm, pet: Pet): void {
  alarm.flinched = [...alarm.flinched, pet];
  pet.fluff.at = 1.7;
  setPlan(pet, [{ do: "jump", high: 11 }]);
}

/** To where it is going to be: whatever is under it. */
function runAfter({ at, thrown }: Alarm, watching: readonly Pet[], world: World): void {
  const place = surfaceUnder(world.surfaces, at[0], at[1] + 4);
  if (!place) return;
  const near = Math.max(0, ...watching.map((pet) => noseReach(bodyOf(pet).reach)));
  const here = gathered(watching, place, world);
  for (const pet of standRound(here, { x: at[0], y: at[1] }, near, world)) {
    const now = pet.plan[0];
    // Right after a landing it has no plan at all.
    const hasArrived = now?.do === "goForIt" && now.t > 0.3 && Math.abs(pet.goal!.x - pet.x) < 6;
    if (now?.do !== "swat") have(pet, { do: hasArrived && thrown?.what === "wool" ? "swat" : "goForIt" });
  }
}

const OVER: ReadonlySet<ActionName> = new Set(["stare", "goForIt", "swat"]);

/** Its owner has the wool, the others wanted it too. Whoever was thrown is asked how it was. */
function arrive({ thrown }: Alarm, pets: readonly Pet[]): boolean {
  const next = (pet: Pet): Plan => (thrown?.what === "pet" ? { do: "sniff" } : pet === thrown?.pet ? { do: "play" } : { do: "wonder" });
  for (const pet of pets) if (OVER.has(pet.plan[0]?.do ?? "rest")) setPlan(pet, [next(pet)]);
  return finish(pets);
}

function finish(pets: readonly Pet[]): true {
  for (const pet of pets) {
    pet.goal = null;
    if (OVER.has(pet.plan[0]?.do ?? "rest")) pet.plan = [];
  }
  return true;
}
