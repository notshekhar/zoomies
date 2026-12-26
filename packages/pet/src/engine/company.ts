/**
 * Several pets in one room. Each lives its own life (step.ts). This notices when some of them could do
 * something together, gives each its part of it, and lets go of them when it is over or when something
 * comes in between. Now and then something happens to all of them (surprises/), and to one that is alone too.
 */
import { type Alarm, type Held, heldNow, lookThere, stepAlarm, thrownNow } from "./alarm";
import { isFree, isItself, setPlan } from "./ideas";
import { type ActionName, type Mate, type Pet, type Plan, chance, pickBetween } from "./pet";
import { movePoint } from "./pointer";
import { type Cast, GROUP_SCENES, type GroupScene, HELLO, type PairScene, SCENES, type Scene, type Stage } from "./scenes";
import { HEAD, STEP } from "./skeleton";
import { stepPet } from "./step";
import { type Surprise, type SurpriseName, newSurprise, pickSurprise, stepSurprise } from "./surprises";
import { type Surface, type World, jumpTo, roomOf, surfaceAt } from "./surfaces";
import { apart } from "./together";

interface Meeting {
  /** Each is with the one before it, and the first with the second. */
  readonly cast: Cast;
  readonly scene: Scene;
  /** Which part they are in, and for how long. */
  part: number;
  t: number;
}

/** What two pets have been through. */
interface Bond {
  hasMet: boolean;
  /** They leave each other alone until then. */
  nextAt: number;
  last: string;
  /** Seconds that they have been standing in each other. */
  crowded: number;
}

export interface Company {
  pets: Pet[];
  t: number;
  meetings: Meeting[];
  readonly bonds: Map<string, Bond>;
  /** From then on all of them do something together, as soon as they can. */
  groupAt: number;
  /** Something that happens to all of them right now. */
  surprise: Surprise | null;
  surpriseAt: number;
  /** The ones there have been, the newest first. */
  seen: readonly SurpriseName[];
  /** Something sudden that they look at. */
  alarm: Alarm | null;
  alarmAt: number;
  /** What you held a step ago. */
  held: Held;
  /** For what no single one of them decides. */
  seed: number;
}

export function newCompany(pets: Pet[]): Company {
  const by = { seed: pets[0]?.seed ?? 0 };
  return { pets, t: 0, meetings: [], bonds: new Map(), groupAt: FIRST_GROUP_AFTER, surprise: null, surpriseAt: pickBetween(by, FIRST_SURPRISE.least, FIRST_SURPRISE.most), seen: [], alarm: null, alarmAt: -Infinity, held: [], seed: by.seed };
}

/** Seconds between two looks at who is near whom. */
const LOOKS_EVERY = 0.5;
/** They need a moment to arrive before they say hello. */
const FIRST_MEETS_AFTER = 1.5;
/** Seconds that two of them go their own ways after a scene. */
const LEAST_APART = 9;
const MOST_APART = 24;
/** Seconds until all of them do something together, the first time and after that. They say hello to each other first. */
const FIRST_GROUP_AFTER = 25;
const LEAST_BETWEEN_GROUPS = 35;
const MOST_BETWEEN_GROUPS = 70;
/** This long nothing else begins, so that everybody is free; then it was not to be. */
const GATHERS_FOR = 25;
/** From this many on they are a group. */
const GROUP = 3;

/** Seconds until something happens to them, the first time and after that. */
const FIRST_SURPRISE = { least: 150, most: 300 } as const;
const TRIES_AGAIN_IN = 8;
const BETWEEN_SURPRISES = { least: 420, most: 960 } as const;

/** Something went wrong with a part that is not over by now. */
const LONGEST_PART = 18;

/** What a pet can be called away from. A jump, a butterfly or its wool it finishes first. */
const CAN_WAIT: ReadonlySet<ActionName> = new Set(["go", "rest", "sniff", "groom", "scratch", "knead", "lookOut", "meow", "sploot", "yawn", "play", "stalk"]);

/** Moves all of them on by STEP seconds. */
export function stepCompany(company: Company, world: World): void {
  const { pets } = company;
  if (world.depth) {
    endSurprise(company);
    company.alarm = null;
    if (pets.length > 1) walkInLine(company);
  } else if (!beSurprised(company, world) && !beAlarmed(company, world) && pets.length > 1) liveTogether(company, world);
  for (const pet of pets) stepPet(pet, world);
  company.t += STEP;
}

/** True while they look at something sudden, or run after it. */
function beAlarmed(company: Company, world: World): boolean {
  const thrown = thrownNow(company.held, company.pets);
  company.held = heldNow(company.pets);
  if (thrown) raise(company, thrown);
  if (company.alarm && stepAlarm(company.alarm, company.pets, world)) company.alarm = null;
  return company.alarm !== null;
}

function raise(company: Company, alarm: Alarm): void {
  company.alarm = alarm;
  company.alarmAt = company.t;
  endMeetings(company);
}

/** Something moved over there all of a sudden. They look, unless they have just looked. */
export function notice(company: Company, x: number, y: number): void {
  if (company.alarm || company.surprise || company.t < company.alarmAt + CALMS_DOWN) return;
  raise(company, lookThere(x, y));
}

/** In seconds: whoever is alarmed all the time soon looks at nothing any more. */
const CALMS_DOWN = 14;

function endMeetings(company: Company): void {
  for (const { cast } of company.meetings) cast.forEach(leave);
  company.meetings = [];
}

/** True while something happens that is more interesting than anything else. */
function beSurprised(company: Company, world: World): boolean {
  if (!company.surprise && company.t >= company.surpriseAt) surprise(company, world);
  if (company.surprise && stepSurprise(company.surprise, company.pets, world, company)) endSurprise(company);
  return company.surprise !== null;
}

/** Lets something happen now: this, or whatever has not been there for the longest time. Not while one of them calls you. */
export function surprise(company: Company, world: World, name?: SurpriseName): void {
  if (world.depth || company.surprise) return;
  company.surpriseAt = company.t + pickBetween(company, BETWEEN_SURPRISES.least, BETWEEN_SURPRISES.most);
  if (company.pets.some(({ mood }) => mood === "needsYou")) return;
  const next = name ?? pickSurprise(company.seen, company);
  company.surprise = newSurprise(next, company.pets, world, company);
  if (!company.surprise) {
    // Nobody is free for it: soon, then.
    company.surpriseAt = company.t + TRIES_AGAIN_IN;
    return;
  }
  company.seen = [next, ...company.seen];
  company.alarm = null;
  endMeetings(company);
}

function endSurprise(company: Company): void {
  if (!company.surprise) return;
  company.surprise = null;
  for (const pet of company.pets) pet.goal = null;
}

function liveTogether(company: Company, world: World): void {
  company.meetings = company.meetings.filter((meeting) => goOn(company, meeting, world));
  if (Math.floor(company.t / LOOKS_EVERY) === Math.floor((company.t - STEP) / LOOKS_EVERY)) return;
  const isGathering = company.pets.length >= GROUP && company.t > company.groupAt;
  if (isGathering && gather(company, world)) return;
  company.pets.forEach((one, i) => company.pets.slice(i + 1).forEach((other) => {
    const bond = bondOf(company, one, other);
    if (isReady(one) && isReady(other) && company.t >= bond.nextAt && !isGathering) bringTogether(company, one, other, bond, world);
    else if (!company.meetings.some(({ cast }) => cast.includes(one) && cast.includes(other))) makeRoom(one, other, bond, world);
  }));
}

/** Everybody who is free and in the same place, when that is enough of them. True when something came of it. */
function gather(company: Company, world: World): boolean {
  const [first] = company.pets;
  const nextGroup = (): number => company.t + pickBetween(first!, LEAST_BETWEEN_GROUPS, MOST_BETWEEN_GROUPS);
  const ready = company.pets.filter(isReady);
  const cast = largest(ready.map((pet) => ready.filter((one) => surfaceOf(one, world) === surfaceOf(pet, world))));
  const scene = cast.length >= GROUP ? pickGroupScene(cast, world) : undefined;
  if (scene) {
    company.groupAt = nextGroup();
    begin(company, scene, inOrder(cast, world), world);
    return true;
  }
  if (cast.length) callOver(ready, surfaceOf(cast[0]!, world), world);
  if (company.t > company.groupAt + GATHERS_FOR) company.groupAt = nextGroup();
  return false;
}

const largest = (casts: readonly Pet[][]): Pet[] => casts.reduce((most, cast) => (cast.length > most.length ? cast : most), []);

/** Those who are somewhere else come to where most of them are, and wait there for the others. */
function callOver(ready: readonly Pet[], place: Surface | undefined, world: World): void {
  if (!place) return;
  for (const pet of ready) {
    if (surfaceOf(pet, world) !== place && jumpTo(pet, world, place)) setPlan(pet, [{ do: "travel", to: place.id }, { do: "rest", for: 6 }]);
  }
}

/** The one nearest to an end comes last: the first has the longest way in front of it, and the others behind it. */
function inOrder(cast: Cast, world: World): Cast {
  const { from, to } = stageOf(cast[0]!, world);
  const middle = cast.reduce((sum, { x }) => sum + x, 0) / cast.length;
  const way = middle < (from + to) / 2 ? 1 : -1;
  return [...cast].sort((one, other) => (other.x - one.x) * way);
}

function pickGroupScene(cast: Cast, world: World): GroupScene | undefined {
  const { from, to } = stageOf(cast[0]!, world);
  const possible = GROUP_SCENES.filter(({ each }) => to - from >= each * cast.length);
  return possible[Math.floor(chance(cast[0]!) * possible.length)];
}

function begin(company: Company, scene: Scene, cast: Cast, world: World): void {
  const meeting: Meeting = { cast, scene, part: -1, t: 0 };
  company.meetings.push(meeting);
  beginNextPart(meeting, world);
}

function bondOf({ bonds, t }: Company, one: Pet, other: Pet): Bond {
  const name = [one.kind, other.kind].sort().join("+");
  let bond = bonds.get(name);
  if (!bond) bonds.set(name, (bond = { hasMet: false, nextAt: t + FIRST_MEETS_AFTER, last: "", crowded: 0 }));
  return bond;
}

const isBusyWithSomething = ({ hasWool, butterfly, box, prop, bubbles }: Pet): boolean => hasWool || butterfly !== null || box !== null || prop !== null || bubbles.length > 0;

/** It would come if somebody called it. */
const isReady = (pet: Pet): boolean => !pet.mate && isFree(pet) && pet.mood !== "needsYou" && !isBusyWithSomething(pet) && pet.plan[0] !== undefined && CAN_WAIT.has(pet.plan[0].do);

const surfaceOf = (pet: Pet, { surfaces }: World): Surface | undefined => surfaceAt(surfaces, pet.x, pet.floor);

function bringTogether(company: Company, first: Pet, second: Pet, bond: Bond, world: World): void {
  const [one, other] = chance(first) < 0.5 ? [first, second] : [second, first];
  const [here, there] = [surfaceOf(one, world), surfaceOf(other, world)];
  if (!here || !there) return;
  if (here !== there) {
    bond.nextAt = company.t + LOOKS_EVERY * 8;
    // Goes to see the other one. What they do is decided when it is there.
    if (jumpTo(one, world, there)) setPlan(one, [{ do: "travel", to: there.id }, { do: "rest", for: 2 }]);
    return;
  }
  const scene = pickScene(one, other, bond, world);
  if (!scene) return;
  Object.assign(bond, { hasMet: true, last: scene.name, crowded: 0 });
  begin(company, scene, [one, other], world);
}

function pickScene(one: Pet, other: Pet, { hasMet, last }: Bond, world: World): PairScene | undefined {
  const possible = (hasMet ? SCENES.filter(({ name }) => name !== last) : [HELLO]).filter((scene) => hasRoom(one, other, scene, world));
  const weights = possible.map((scene) => scene.weight(one, other));
  let left = chance(one) * weights.reduce((sum, weight) => sum + weight, 0);
  return possible.find((_, i) => weights[i]! > 0 && (left -= weights[i]!) <= 0);
}

/** Two bodies fit on this side of the other one, and whatever the scene needs behind it. */
function hasRoom(one: Pet, other: Pet, { beyond = 0 }: PairScene, world: World): boolean {
  const { from, to } = stageOf(one, world);
  const side = other.x >= one.x ? 1 : -1;
  const [near, far] = [other.x - side * apart(one, other, 14), other.x + side * beyond];
  return Math.min(near, far) >= from && Math.max(near, far) <= to;
}

function stageOf(pet: Pet, world: World): Stage {
  const [from, to] = roomOf(pet, world);
  return { from, to };
}

const mateOf = ({ kind, x, vx, joints }: Pet): Mate => ({ kind, x, vx, head: joints[HEAD]! });

const mateIn = (cast: Cast, i: number): Mate => mateOf(cast[i ? i - 1 : 1]!);

/** False when there is no next one. */
function beginNextPart(meeting: Meeting, world: World): boolean {
  const { cast, scene } = meeting;
  const part = scene.parts[++meeting.part]?.(cast, stageOf(cast[0]!, world));
  if (!part) return false;
  meeting.t = 0;
  cast.forEach((pet, i) => {
    const plan = part[i];
    if (!plan) return;
    pet.mate = mateIn(cast, i);
    setPlan(pet, plan);
  });
  return true;
}

/** Has done its part, and waits. One that does not know yet has nothing to do. */
const isWaiting = ({ mate, plan }: Pet): boolean => !mate || !plan.length || plan[0]!.do === "waitFor";

/** Moves a meeting on. False when it is over, one way or the other. */
function goOn(company: Company, meeting: Meeting, world: World): boolean {
  const { cast } = meeting;
  meeting.t += STEP;
  if (isDisturbed(company, meeting) || (cast.every(isWaiting) && !beginNextPart(meeting, world))) {
    cast.forEach(leave);
    partWays(company, cast);
    return false;
  }
  cast.forEach((pet, i) => {
    if (pet.mate) pet.mate = mateIn(cast, i);
  });
  return true;
}

/** Whoever was in it together has seen enough of each other for a while. */
function partWays(company: Company, cast: Cast): void {
  cast.forEach((one, i) => cast.slice(i + 1).forEach((other) => {
    bondOf(company, one, other).nextAt = company.t + pickBetween(one, LEAST_APART, MOST_APART);
  }));
}

/** You took one of them, one fell off, or something matters more. */
function isDisturbed({ pets }: Company, { cast, t }: Meeting): boolean {
  const standing = cast.filter(({ inAir }) => !inAir);
  const areApart = standing.some(({ floor }) => Math.abs(floor - standing[0]!.floor) > 1);
  return areApart || t > LONGEST_PART || cast.some((pet) => !pets.includes(pet) || !isItself(pet) || pet.news !== null || pet.mood === "needsYou" || pet.plan[0]?.do === "land");
}

/** Back to its own life. What is not about the other one it finishes: a jump, or getting up after a fall. */
function leave(pet: Pet): void {
  if (!pet.mate) return;
  pet.mate = null;
  if (!pet.inAir && !pet.loose && pet.plan[0]?.do !== "land") pet.plan = [];
}

/** Nearer than this, from middle to middle, two of them look like one with two heads. */
const TOO_CLOSE = 24;
/** They may well walk past each other. */
const CROWDED_AFTER = 1;

/** Two that came to rest in the same place: one that has nothing better to do goes somewhere else. */
function makeRoom(one: Pet, other: Pet, bond: Bond, world: World): void {
  const isCrowded = surfaceOf(one, world) === surfaceOf(other, world) && Math.abs(one.x - other.x) < TOO_CLOSE && Math.abs(one.vx) + Math.abs(other.vx) < 10;
  bond.crowded = isCrowded ? bond.crowded + LOOKS_EVERY : 0;
  if (bond.crowded < CROWDED_AFTER) return;
  // Nobody is woken for it.
  const goes = [one, other].find((pet) => isReady(pet) && pet.plan[0]!.eyes !== 0);
  if (!goes) return;
  const stays = goes === one ? other : one;
  const { from, to } = stageOf(goes, world);
  const way = goes.x >= stays.x ? 1 : -1;
  const x = [stays.x + STEPS_ASIDE * way, stays.x - STEPS_ASIDE * way].find((place) => place >= from && place <= to);
  if (x === undefined) return;
  bond.crowded = 0;
  setPlan(goes, [{ do: "go", x }]);
}
const STEPS_ASIDE = 48;

/** From one to the next, in cm, when they follow your pointer. */
const IN_LINE = 36;

/** The first follows your pointer, and each of the others the one before it. */
function walkInLine(company: Company): void {
  endMeetings(company);
  company.pets.slice(1).forEach((pet, i) => {
    const ahead = company.pets[i]!;
    const [dx, dz] = [pet.point.x - ahead.x, pet.point.z - ahead.z];
    const far = Math.hypot(dx, dz) || 1;
    if (far > IN_LINE) movePoint(pet, { x: ahead.x + (dx / far) * IN_LINE, z: ahead.z + (dz / far) * IN_LINE });
  });
}
