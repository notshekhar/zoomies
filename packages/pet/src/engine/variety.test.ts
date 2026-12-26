import { expect, test } from "bun:test";

import { newPet } from "./newPet";
import type { Pet } from "./pet";
import { STEP } from "./skeleton";
import { stepPet } from "./step";
import { nextStory } from "./stories";
import { DOCK, desk, petAt } from "./testing/desk";
import { appetiteOf, remember } from "./variety";

const at = (pet: Pet, seconds: number): Pet => Object.assign(pet, { step: Math.round(seconds / STEP) });

test("a trick it has just done is no fun, and is as much fun as ever some minutes later", () => {
  const pet = petAt("black", 400);
  // The mood it is in would change in between, and is not what this is about.
  pet.whim = { name: "cosy", until: Infinity };
  const before = appetiteOf(pet)("dance");
  remember(pet, "dance");
  expect(appetiteOf(pet)("dance")).toBeLessThan(before / 5);
  expect(appetiteOf(at(pet, 400))("dance")).toBeCloseTo(before);
  // It has to get about all the time.
  remember(pet, "trot");
  expect(appetiteOf(pet)("trot")).toBe(1);
});

test("its mood is always another one than before", () => {
  const pet = petAt("black", 400);
  let last = "";
  for (let seconds = 0; seconds < 6000; seconds += 600) {
    appetiteOf(at(pet, seconds));
    expect(pet.whim!.name).not.toBe(last);
    last = pet.whim!.name;
  }
});

test("at night it is quiet", () => {
  const pet = petAt("black", 400);
  pet.whim = { name: "cosy", until: Infinity };
  const by = (hour: number, idea: string): number => appetiteOf(Object.assign(pet, { hour }))(idea);
  expect(by(2, "zoomies")).toBeLessThan(by(14, "zoomies"));
  expect(by(2, "sleep")).toBeGreaterThan(by(14, "sleep"));
});

test("no story is told twice before it has told all of them", () => {
  const pet = petAt("black", 400);
  pet.hour = 14;
  for (let i = 0; i < 40; i++) {
    pet.storyAt = 0;
    expect(nextStory(pet, desk)).not.toBeNull();
    // A new round begins with only the last one still in its mind.
    expect(new Set(pet.told).size).toBe(pet.told.length);
  }
});

test("does many different things in ten minutes, and none of them over and over", () => {
  const pet = newPet({ kind: "corgi", x: 440, floor: DOCK.y, seed: 5, wool: { x: 480 } });
  const CALM = new Set(["go", "rest", "travel", "jump", "land"]);
  const did = new Map<string, number>();
  let now = pet.plan[0];
  for (let i = 0; i < 600 / STEP; i++) {
    stepPet(pet, desk);
    const next = pet.plan[0];
    if (!next || next === now) continue;
    now = next;
    const name = next.with ?? next.do;
    if (!CALM.has(name)) did.set(name, (did.get(name) ?? 0) + 1);
  }
  const all = [...did.values()].reduce((sum, times) => sum + times, 0);
  expect(did.size).toBeGreaterThan(20);
  expect(Math.max(...did.values()) / all).toBeLessThan(0.2);
});
