/**
 * What keeps a pet from being the same all day. A trick it has just done is no fun for a while. Every
 * few minutes it is in the mood for something else. And it knows what time it is: at night it is slow and sleepy.
 */
import type { IdeaName } from "./nature";
import { type Pet, chance, pickBetween } from "./pet";
import { STEP } from "./skeleton";

/** What it feels like for now. */
export interface Whim {
  readonly name: string;
  readonly until: number;
}

interface Taste {
  readonly name: string;
  readonly loves: readonly string[];
}

const TASTES: readonly Taste[] = [
  { name: "hunter", loves: ["stalk", "hunt", "peek", "lookOut", "sniff", "chatter", "mousing", "spook", "fishing", "telescope"] },
  { name: "athlete", loves: ["run", "hops", "jump", "zoomies", "pushUps", "tumble", "binky", "skateboard"] },
  { name: "clown", loves: ["dance", "bubbles", "chaseTail", "rollOver", "tumble", "hello", "shimmy", "armsUp", "bow", "cackle", "guitar"] },
  { name: "cosy", loves: ["loaf", "sit", "groom", "knead", "stretch", "yawn", "washFace", "rub", "sploot", "sulk", "book", "coffee", "sunbathe", "campfire"] },
  { name: "explorer", loves: ["travel", "trot", "sniff", "dig", "peek", "lookOut", "burrow", "guard", "wonder", "box", "plant", "painting", "fishing"] },
  { name: "player", loves: ["play", "juggle", "fetch", "stalk", "visitWool", "playBow", "box", "bubbles"] },
];

/** Getting about, resting and working are never too much. */
const EVERYDAY: ReadonlySet<string> = new Set<IdeaName>(["walk", "trot", "look", "sit", "loaf", "sleep", "goHome", "travel", "visitWool", "work"]);

/** Seconds until a trick is as much fun as ever, and how much of the fun is left right after it. */
const FRESH_AFTER = 300;
const STALE = 0.08;
/** What it is in the mood for counts for so much more, and its other tricks for so much less. */
const LOVED = 3;
const UNLOVED = 0.45;
/** Seconds that a whim lasts. */
const SHORTEST_WHIM = 240;
const LONGEST_WHIM = 540;

const NIGHT_BEGINS = 22;
const MORNING_BEGINS = 6;
const DAY_BEGINS = 9;
const WAKING_UP: ReadonlySet<string> = new Set(["stretch", "yawn", "groom", "washFace", "lookOut"]);
const LIVELY: ReadonlySet<string> = new Set(["trot", "run", "hops", "jump", "zoomies", "pushUps", "dance", "tumble", "chaseTail", "bubbles", "box", "binky", "shimmy", "scream"]);
const QUIET: ReadonlySet<string> = new Set(["loaf", "sit", "look", "groom", "yawn", "sleep", "knead"]);

export const timeOf = ({ step }: Pet): number => step * STEP;

export const isNight = ({ hour }: Pet): boolean => hour >= NIGHT_BEGINS || hour < MORNING_BEGINS;

/** What it is in the mood for now: always something else than before. */
function tasteOf(pet: Pet): Taste {
  if (!pet.whim || timeOf(pet) >= pet.whim.until) {
    const others = TASTES.filter(({ name }) => name !== pet.whim?.name);
    const next = others[Math.floor(chance(pet) * others.length)]!;
    pet.whim = { name: next.name, until: timeOf(pet) + pickBetween(pet, SHORTEST_WHIM, LONGEST_WHIM) };
  }
  return TASTES.find(({ name }) => name === pet.whim!.name)!;
}

function freshness(pet: Pet, idea: string): number {
  const last = pet.lastDid[idea];
  if (last === undefined || EVERYDAY.has(idea)) return 1;
  return STALE + (1 - STALE) * Math.min(1, (timeOf(pet) - last) / FRESH_AFTER);
}

function byTheHour(pet: Pet, idea: string): number {
  if (isNight(pet)) return LIVELY.has(idea) ? 0.25 : QUIET.has(idea) ? 2 : 1;
  return pet.hour < DAY_BEGINS && WAKING_UP.has(idea) ? 2.5 : 1;
}

/** How much more, or less, a pet feels like each idea right now than it usually does. */
export function appetiteOf(pet: Pet): (idea: string) => number {
  const { loves } = tasteOf(pet);
  return (idea) => freshness(pet, idea) * byTheHour(pet, idea) * (loves.includes(idea) ? LOVED : EVERYDAY.has(idea) ? 1 : UNLOVED);
}

export function remember(pet: Pet, idea: string): void {
  pet.lastDid = { ...pet.lastDid, [idea]: timeOf(pet) };
}
