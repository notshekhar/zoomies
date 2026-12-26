import { describe, expect, test } from "bun:test";

import { type Company, surprise } from "../company";
import type { Pet } from "../pet";
import { applyInput } from "../step";
import { desk, dockFor, headOf, isDoing, run, throwIt } from "../testing/desk";
import type { Balloon } from "./balloon";
import { SURPRISES, type SurpriseName, pickSurprise } from "./index";
import type { Treat } from "./treat";
import type { Ufo } from "./ufo";

const FIVE = ["black", "corgi", "fox", "rabbit", "persian"] as const;
/** In seconds: none of them takes longer. */
const LONGEST = 45;

function begin(name: SurpriseName, howMany: number, seed = 3): Company {
  const company = dockFor(FIVE.slice(0, howMany), seed);
  run(company, desk, 2);
  surprise(company, desk, name);
  expect(company.surprise?.name).toBe(name);
  return company;
}
const isOver = (company: Company) => (): boolean => !company.surprise;
const isStanding = ({ loose, joints }: Pet): boolean => !loose && joints.flat().every(Number.isFinite);

describe.each(SURPRISES)("%s", (name) => {
  test.each([1, 3, 5])("comes to an end for %i of them, and everybody is on its feet and goes on", (howMany) => {
    const company = begin(name, howMany);
    expect(run(company, desk, LONGEST, isOver(company))).toBe(true);
    run(company, desk, 6);
    for (const pet of company.pets) {
      expect(isStanding(pet)).toBe(true);
      expect(pet.goal).toBeNull();
      expect(isDoing(pet, "stare") || isDoing(pet, "goForIt")).toBe(false);
    }
  });
});

describe("a treat", () => {
  test("is fought over, and one of them eats it up", () => {
    const parts = new Set<string>();
    for (const seed of [1, 2, 3]) {
      const company = begin("treat", 3, seed);
      let left = 1;
      run(company, desk, LONGEST, () => {
        const treat = company.surprise as Treat | null;
        if (treat) [left] = [treat.left, parts.add(treat.part)];
        return !treat;
      });
      expect(left).toBeLessThan(0.1);
    }
    expect([...parts]).toEqual(expect.arrayContaining(["falls", "race", "tug", "feast"]));
  });
});

/** How high the highest of them got while `during`. */
function highest(company: Company): number {
  let high = 0;
  run(company, desk, LONGEST, () => {
    high = Math.max(high, ...company.pets.map((pet) => headOf(pet)[1]));
    return !company.surprise;
  });
  return high;
}

test.each(["tornado", "ufo", "balloon"] as const)("a %s takes one of them up into the air", (name) => {
  expect(highest(begin(name, 3))).toBeGreaterThan(120);
});

test.each(["ufo", "balloon"] as const)("you can save the one that the %s took", (name) => {
  const company = begin(name, 3);
  const { guest } = company.surprise as Ufo | Balloon;
  expect(run(company, desk, LONGEST, () => (company.surprise as Ufo | Balloon | null)?.part === "lifts")).toBe(true);
  run(company, desk, 1);
  const [x, y] = headOf(guest);
  applyInput(guest, { kind: "grab", what: "pet", x, y }, desk);
  run(company, desk, 0.1);
  expect((company.surprise as Ufo | Balloon).part).toBe(name === "ufo" ? "leaves" : "pops");
  expect(guest.hold).not.toBeNull();
});

test("a pet that you throw while something happens still lands on its feet", () => {
  const company = begin("dot", 2);
  throwIt(company, company.pets[0]!, "pet", 200, 300);
  run(company, desk, 5);
  expect(isStanding(company.pets[0]!)).toBe(true);
});

test("all kinds come before one comes again", () => {
  const by = { seed: 9 };
  let seen: SurpriseName[] = [];
  for (let i = 0; i < SURPRISES.length * 3; i++) seen = [pickSurprise(seen, by), ...seen];
  for (let i = 0; i + SURPRISES.length <= seen.length; i += SURPRISES.length) expect(new Set(seen.slice(i, i + SURPRISES.length)).size).toBe(SURPRISES.length);
});

test("something happens by itself, sooner or later, and not while one of them calls you", () => {
  const company = dockFor(["black"]);
  company.pets[0]!.mood = "needsYou";
  company.surpriseAt = 1;
  expect(run(company, desk, 5, () => company.surprise !== null)).toBe(false);
  company.pets[0]!.mood = "idle";
  company.surpriseAt = company.t + 1;
  expect(run(company, desk, 15, () => company.surprise !== null)).toBe(true);
});
