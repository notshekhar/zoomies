/** Now and then a pet does a whole little story: several things that belong together, with an end. All others come before one comes again. */
import { bodyOf } from "./animals";
import { type IdeaName, natureOf } from "./nature";
import { type Pet, type Plan, chance, pickBetween } from "./pet";
import { endOf, isUpHigh, isWoolHere, otherSurfaces, somewhere } from "./places";
import { type World, homeIn, roomOf } from "./surfaces";
import { isNight, timeOf } from "./variety";

interface Story {
  readonly name: string;
  /** What it does in it. An animal that does not enjoy one of these does not tell it. */
  readonly has: readonly IdeaName[];
  readonly isPossible?: (pet: Pet, world: World) => boolean;
  /** One for the night. The others are for the day. */
  readonly isSleepy?: boolean;
  readonly plan: (pet: Pet, world: World) => readonly Plan[];
}

const sit = (seconds: number): Plan => ({ do: "rest", pose: "sit", for: seconds });
const loaf = (seconds: number): Plan => ({ do: "rest", pose: "loaf", for: seconds });
const sleep = (seconds: number): Plan => ({ do: "rest", pose: "sleep", eyes: 0, for: seconds });
const crouch = (seconds: number): Plan => ({ do: "rest", pose: "crouch", for: seconds });

/** Room for a race, in cm. */
const TRACK = 200;
const hasTrack = (pet: Pet, world: World): boolean => {
  const [from, to] = roomOf(pet, world);
  return to - from > TRACK;
};

/** Up to so many places it looks at on its round. */
const LONGEST_ROUND = 3;

const STORIES: readonly Story[] = [
  { name: "workout", has: ["pushUps", "jump"], plan: () => [{ do: "stretch" }, { do: "pushUps" }, { do: "jump", high: 10 }, { do: "jump", high: 16 }, { do: "pushUps" }, sit(1.6), { do: "yawn" }, loaf(5)] },
  { name: "show", has: ["dance", "rollOver"], plan: () => [{ do: "hello" }, { do: "dance" }, { do: "rollOver", for: 3.5 }, { do: "jump", high: 20 }, { do: "cheer" }, { do: "bow" }] },
  { name: "treasure", has: ["dig", "sniff"], plan: (pet, world) => [{ do: "sniff", x: somewhere(pet, world, 40, 90) }, { do: "dig", for: 2.4 }, { do: "sniff", x: somewhere(pet, world, 40, 120) }, { do: "dig", for: 4 }, { do: "sneeze" }, { do: "cheer" }] },
  {
    name: "sprint", has: ["run"], isPossible: hasTrack,
    plan: (pet, world) => {
      const [from, to] = roomOf(pet, world);
      const [here, there] = endOf(pet, world) === to ? [to, from] : [from, to];
      return [{ do: "stretch" }, { do: "go", x: here }, crouch(1.1), { do: "go", x: there, pace: "run" }, { do: "go", x: here, pace: "run" }, { do: "cheer" }, sit(2), loaf(4)];
    },
  },
  { name: "bigHunt", has: ["hunt", "lookOut"], plan: (pet, world) => [{ do: "lookOut" }, crouch(1.4), { do: "go", x: somewhere(pet, world, 30, 70) }, crouch(0.9), { do: "hunt" }, { do: "groom", for: 3 }] },
  { name: "bubbleParty", has: ["bubbles", "dance"], plan: () => [{ do: "bubbles" }, { do: "dance" }, { do: "bubbles" }, { do: "sneeze" }] },
  { name: "circus", has: ["juggle"], isPossible: isWoolHere, plan: () => [{ do: "hello" }, { do: "take" }, { do: "juggle", for: 5.5 }, { do: "jump", high: 18 }, { do: "bow" }] },
  { name: "houseOfBox", has: ["box"], plan: () => [{ do: "sniff" }, { do: "box" }, { do: "lookOut" }, { do: "box" }, loaf(3)] },
  {
    // Has a look at everything it can get to, and tells that all is well.
    name: "round", has: ["lookOut"], isPossible: (pet, world) => otherSurfaces(pet, world).length > 0,
    plan: (pet, world) => {
      const home = homeIn(world.surfaces);
      const stops = otherSurfaces(pet, world).filter((surface) => surface !== home).slice(0, LONGEST_ROUND);
      return [{ do: "lookOut" }, ...stops.flatMap(({ id }): Plan[] => [{ do: "travel", to: id }, { do: "sniff" }, { do: "lookOut" }]), ...(home ? [{ do: "travel", to: home.id } as const] : []), sit(2)];
    },
  },
  { name: "view", has: ["peek"], isPossible: isUpHigh, plan: (pet, world) => [{ do: "go", x: endOf(pet, world) }, { do: "peek" }, sit(5), { do: "yawn" }, loaf(9)] },
  { name: "badDream", has: ["sleep"], isSleepy: true, plan: () => [{ do: "yawn" }, loaf(2), sleep(14), { do: "spook" }, { do: "lookOut" }, { do: "yawn" }, sleep(24), { do: "stretch" }] },
  { name: "bedtime", has: ["groom"], isSleepy: true, plan: () => [{ do: "groom", for: 4 }, { do: "yawn" }, { do: "stretch" }, loaf(5), sleep(40), { do: "stretch" }] },
];

/** Seconds from one story to the next. */
const LEAST_BETWEEN = 200;
const MOST_BETWEEN = 420;

/** Likes it at least this much, or it is no story of its own: a persian runs no races. */
const ENJOYS = 0.5;

const isFor = (pet: Pet, world: World) => ({ has, isPossible, isSleepy = false }: Story): boolean =>
  isSleepy === isNight(pet) && (isPossible?.(pet, world) ?? true) && has.every((idea) => !bodyOf(pet).never.includes(idea) && (natureOf(pet).likes[idea] ?? 1) >= ENJOYS);

/** What it does in its next story, when it is time for one. */
export function nextStory(pet: Pet, world: World): readonly Plan[] | null {
  pet.storyAt ??= timeOf(pet) + pickBetween(pet, LEAST_BETWEEN, MOST_BETWEEN) / 2;
  if (timeOf(pet) < pet.storyAt || pet.mood !== "idle") return null;
  const possible = STORIES.filter(isFor(pet, world));
  if (!possible.length) return null;
  const untold = possible.filter(({ name }) => !pet.told.includes(name));
  // It has told them all, and begins again. The last one is not the first one then.
  if (!untold.length) pet.told = pet.told.slice(0, 1);
  const from = untold.length ? untold : possible.filter(({ name }) => possible.length === 1 || !pet.told.includes(name));
  const story = from[Math.floor(chance(pet) * from.length)]!;
  pet.told = [story.name, ...pet.told];
  pet.storyAt = timeOf(pet) + pickBetween(pet, LEAST_BETWEEN, MOST_BETWEEN);
  return story.plan(pet, world);
}
