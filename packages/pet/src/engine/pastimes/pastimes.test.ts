import { describe, expect, test } from "bun:test";

import { setPlan } from "../ideas";
import { STEP } from "../skeleton";
import { applyInput, stepPet } from "../step";
import type { Pet } from "../pet";
import { DOCK, desk, headOf, petAt } from "../testing/desk";
import { PASTIMES, type PastimeName, pastimeIdeas } from "./index";

/** Runs until `when`, and says how long that took. */
function until(pet: Pet, seconds: number, when: () => boolean): number {
  for (let i = 0; i < seconds / STEP; i++) {
    stepPet(pet, desk);
    if (when()) return i * STEP;
  }
  return Infinity;
}
const namesAt = (hour: number, x = 440, floor = DOCK.y): PastimeName[] => pastimeIdeas(Object.assign(petAt("corgi", x), { hour, floor }), desk).map(([name]) => name);

function begin(name: PastimeName): Pet {
  const pet = petAt("corgi", name === "fishing" ? DOCK.to - 14 : 440);
  setPlan(pet, [{ do: "pastime", with: name, for: 8 }]);
  stepPet(pet, desk);
  expect(pet.prop?.kind).toBe(name);
  return pet;
}

describe.each([...PASTIMES])("%s", (name) => {
  test("goes on for a while, then it is over and the thing is gone", () => {
    const pet = begin(name);
    const took = until(pet, 14, () => pet.prop === null);
    expect(took).toBeGreaterThan(8);
    expect(took).toBeLessThan(9.5);
    expect(pet.joints.flat().every(Number.isFinite)).toBe(true);
    expect(pet.floor).toBe(DOCK.y);
  });

  test("the thing goes away when you pick the pet up", () => {
    const pet = begin(name);
    until(pet, 2, () => false);
    const [x, y] = headOf(pet);
    applyInput(pet, { kind: "grab", what: "pet", x, y }, desk);
    expect(until(pet, 1, () => pet.prop === null)).toBeLessThan(1);
  });
});

test("each has its time of the day and its place", () => {
  expect(namesAt(21)).toEqual(expect.arrayContaining(["campfire", "telescope", "fishing"]));
  expect(namesAt(21)).not.toContain("sunbathe");
  expect(namesAt(13)).toContain("sunbathe");
  expect(namesAt(13)).not.toContain("campfire");
  expect(namesAt(8)).toContain("coffee");
  // Nobody fishes at the bottom of the screen.
  expect(namesAt(13, 100, 0)).not.toContain("fishing");
});
