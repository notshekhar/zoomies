/** The little scenes pets play together. Who plays which, and when, is company.ts. */
import type { PetKind } from "./animals";
import { natureOf } from "./nature";
import type { Pet, Plan } from "./pet";
import { apart } from "./together";
import { clamp } from "./vectors";

/** What each of the cast does in one part of a scene. It is over when all are done. `null`: does not know yet that it is in one. */
export type Part = readonly (readonly Plan[] | null)[];

/** The part of the surface both are on that a pet may walk on. */
export interface Stage {
  readonly from: number;
  readonly to: number;
}

export type Cast = readonly Pet[];

export interface Scene {
  readonly name: string;
  /** Each is only asked for when the one before is over, so it knows where they are by then. */
  readonly parts: readonly ((cast: Cast, stage: Stage) => Part)[];
}

/** One for two. */
export interface PairScene extends Scene {
  /** How likely it is between these two, against the others. `one` is the one that begins. */
  readonly weight: (one: Pet, other: Pet) => number;
  /** This much room it takes behind the other one, in cm. */
  readonly beyond?: number;
}

/** One for all who are there. */
export interface GroupScene extends Scene {
  /** The room each of them takes, in cm. */
  readonly each: number;
}

type Family = "cat" | "dog" | "wild";
const DOGS: readonly PetKind[] = ["shiba", "corgi", "dachshund"];
const WILD: readonly PetKind[] = ["rabbit", "fox", "red-panda"];
const familyOf = ({ kind }: Pet): Family => (DOGS.includes(kind) ? "dog" : WILD.includes(kind) ? "wild" : "cat");
const areBoth = (family: Family, ...pets: readonly Pet[]): boolean => pets.every((pet) => familyOf(pet) === family);
const isCatAndDog = (one: Pet, other: Pet): boolean => familyOf(one) === "cat" && familyOf(other) === "dog";

/** How much a pet likes something that all pets do. */
const likes = (pet: Pet, idea: keyof ReturnType<typeof natureOf>["likes"]): number => natureOf(pet).likes[idea] ?? 1;
const isLively = (one: Pet, other: Pet): number => natureOf(one).brisk * natureOf(other).brisk;

const wait: readonly Plan[] = [{ do: "waitFor" }];
const goTo = (near: number, pace: "walk" | "trot" = "walk") => (): Part => [[{ do: "meetUp", near, pace }], wait];

/** The end of the stage that is farther from the one that is after it. */
const awayFrom = (hunter: Pet, prey: Pet, { from, to }: Stage): number => (hunter.x < prey.x ? to : from);

/** One runs, the other one runs after it, and touches it at the end. */
const run = (hunts: 0 | 1) => (cast: Cast, stage: Stage): Part => {
  const [hunter, prey] = [cast[hunts]!, cast[1 - hunts]!];
  // With its back to the wall it runs the other way, past the one that is after it.
  const near = awayFrom(hunter, prey, stage);
  const x = Math.abs(near - prey.x) > SHORTEST_RUN ? near : near === stage.to ? stage.from : stage.to;
  return cast.map((pet): Plan[] => (pet === hunter ? [{ do: "chaseFriend" }, { do: "tag" }] : [{ do: "go", x, pace: "run" }]));
};
const SHORTEST_RUN = 60;

const leap = ([one, other]: Cast): Part => [
  [{ do: "jump", x: other!.x + Math.sign(other!.x - one!.x) * apart(one!, other!, 4), high: 30 }],
  [{ do: "duck" }],
];

export const HELLO: PairScene = { name: "greet", weight: () => 1, parts: [goTo(1, "trot"), () => [[{ do: "nuzzle" }], [{ do: "nuzzle" }]]] };

const SPAT: PairScene = {
  // It was only being friendly.
  name: "spat", weight: (one, other) => (isCatAndDog(one, other) ? (["calico", "persian", "black"].includes(one.kind) ? 3 : 1.4) : 0),
  parts: [
    () => [wait, [{ do: "meetUp", near: 5, pace: "trot" }]],
    () => [[{ do: "spook" }], [{ do: "startle" }]],
    () => [[{ do: "sulk" }], [{ do: "playBow" }]],
  ],
};

export const SCENES: readonly PairScene[] = [
  { ...HELLO, weight: () => 1.2 },
  SPAT,
  { name: "tag", weight: (one, other) => 2.6 * isLively(one, other), parts: [goTo(8, "trot"), () => [[{ do: "tag" }], wait], run(1), run(0)] },
  { name: "leapfrog", weight: (one, other) => 1.5 * isLively(one, other), beyond: 50, parts: [goTo(10), leap] },
  { name: "wash", weight: (one, other) => (areBoth("cat", one, other) ? 1.2 * likes(one, "groom") : 0.7), parts: [goTo(0), () => [[{ do: "lickFriend" }], [{ do: "holdOut" }]]] },
  {
    name: "nap", weight: (one, other) => 0.7 * (likes(one, "loaf") + likes(other, "loaf")) * (one.tired + other.tired > 16 ? 1.5 : 0.4),
    parts: [goTo(0), () => [napping(9), napping(10)]],
  },
  { name: "dance", weight: (one, other) => 0.6 * (likes(one, "dance") + likes(other, "dance")), parts: [goTo(14), () => [[{ do: "dance" }], [{ do: "dance" }]]] },
  {
    name: "scare", weight: (one) => (one.kind === "fox" ? 3 : 0.6 * likes(one, "stalk")),
    parts: [() => [[{ do: "meetUp", near: 6, pose: "crouch" }], null], () => [[{ do: "boo" }], [{ do: "startle" }]]],
  },
];

const napping = (seconds: number): readonly Plan[] => [{ do: "yawn" }, { do: "rest", pose: "loaf", for: 1.2 }, { do: "rest", pose: "sleep", eyes: 0, for: seconds }, { do: "stretch" }];

/** Side by side in the order they stand in, `each` cm from one to the next, as near as they can to where they are now. */
function slots(cast: Cast, { from, to }: Stage, each: number): number[] {
  const wide = each * (cast.length - 1);
  const middle = cast.reduce((sum, { x }) => sum + x, 0) / cast.length;
  const first = clamp(middle - wide / 2, from, to - wide);
  const order = [...cast].sort((one, other) => one.x - other.x);
  return cast.map((pet) => first + order.indexOf(pet) * each);
}

const lineUp = (each: number) => (cast: Cast, stage: Stage): Part => slots(cast, stage, each).map((x) => [{ do: "go", x, pace: "trot" }]);
const all = (...plan: Plan[]) => (cast: Cast): Part => cast.map(() => plan);

const PARADE_GAP = 40;
/** The first of the cast walks in front (company.ts puts them in order), and each of the others goes after the one before it. */
const parade = (cast: Cast, { from, to }: Stage): Part => {
  const [leader] = cast;
  const x = leader!.x > cast.at(-1)!.x ? to : from;
  return cast.map((_, i): Plan[] => (i ? [{ do: "tagAlong", near: PARADE_GAP }] : [{ do: "go", x, pace: "trot" }]));
};

const RACE_GAP = 34;
/** To the end that is farther away. The quickest gets there first, so its place is the last one. */
const race = (cast: Cast, { from, to }: Stage): Part => {
  const middle = cast.reduce((sum, { x }) => sum + x, 0) / cast.length;
  const way = middle < (from + to) / 2 ? 1 : -1;
  return byPace(cast).map((place) => [{ do: "go", x: (way > 0 ? to : from) - way * place * RACE_GAP, pace: "run" }]);
};
/** Who comes in where: 0 wins. */
function byPace(cast: Cast): number[] {
  const order = [...cast].sort((one, other) => natureOf(other).brisk - natureOf(one).brisk);
  return cast.map((pet) => order.indexOf(pet));
}
const winnerCheers = (cast: Cast): Part => byPace(cast).map((place): Plan[] => (place ? [{ do: "rest", pose: "sit", for: 3 }] : [{ do: "jump", high: 18 }, { do: "cheer" }]));

export const GROUP_SCENES: readonly GroupScene[] = [
  { name: "parade", each: PARADE_GAP + 14, parts: [parade, all({ do: "hello" })] },
  { name: "race", each: 46, parts: [lineUp(RACE_GAP), all({ do: "rest", pose: "crouch", for: 0.9 }), race, winnerCheers] },
  { name: "party", each: 40, parts: [lineUp(40), all({ do: "dance" }), all({ do: "cheer" })] },
  { name: "pile", each: 27, parts: [lineUp(27), (cast) => cast.map((_, i) => napping(9 + i * 0.7))] },
];
