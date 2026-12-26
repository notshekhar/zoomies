/** Things that just happen, a few times an hour: nobody knows when, or which. All kinds come before one comes again. */
import type { Pet, Seeded } from "../pet";
import { chance } from "../pet";
import type { World } from "../surfaces";
import { type Ball, newBall, stepBall } from "./ball";
import { type Balloon, newBalloon, stepBalloon } from "./balloon";
import { type Cloud, newCloud, stepCloud } from "./cloud";
import { type Dot, newDot, stepDot } from "./dot";
import { type Tornado, newTornado, stepTornado } from "./tornado";
import { type Treat, newTreat, stepTreat } from "./treat";
import { type Ufo, newUfo, stepUfo } from "./ufo";

export type Surprise = Tornado | Treat | Dot | Ufo | Ball | Balloon | Cloud;
export type SurpriseName = Surprise["name"];

const BEGINNINGS: Record<SurpriseName, (pets: readonly Pet[], world: World, by: Seeded) => Surprise | null> = {
  tornado: (_pets, world, by) => newTornado(world, by),
  treat: newTreat,
  dot: newDot,
  ufo: newUfo,
  ball: newBall,
  balloon: newBalloon,
  cloud: newCloud,
};
export const SURPRISES = Object.keys(BEGINNINGS) as SurpriseName[];

export const newSurprise = (name: SurpriseName, pets: readonly Pet[], world: World, by: Seeded): Surprise | null => BEGINNINGS[name](pets, world, by);

/** One that has not been there for the longest time. `seen`: the newest first. */
export function pickSurprise(seen: readonly SurpriseName[], by: Seeded): SurpriseName {
  const fresh = SURPRISES.filter((name) => !seen.slice(0, SURPRISES.length - 1).includes(name));
  return fresh[Math.floor(chance(by) * fresh.length)]!;
}

/** Moves it on by STEP seconds. True when it is over. */
export function stepSurprise(surprise: Surprise, pets: readonly Pet[], world: World, by: Seeded): boolean {
  switch (surprise.name) {
    case "tornado": return stepTornado(surprise, pets, world, by);
    case "treat": return stepTreat(surprise, pets, world, by);
    case "dot": return stepDot(surprise, pets, world, by);
    case "ufo": return stepUfo(surprise, pets, world);
    case "ball": return stepBall(surprise, pets, world, by);
    case "balloon": return stepBalloon(surprise, pets);
    case "cloud": return stepCloud(surprise, pets, world, by);
  }
}
