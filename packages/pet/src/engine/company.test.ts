import { describe, expect, test } from "bun:test";

import { type Company, newCompany } from "./company";
import type { Pet } from "./pet";
import { CHEST, HEAD } from "./skeleton";
import { applyInput, stepPet } from "./step";
import type { World } from "./surfaces";
import { desk, dockFor, isDoing, petAt, run } from "./testing/desk";
import { minus, size } from "./vectors";

const floor: World = { left: 0, right: 890, top: Infinity, depth: 1400, surfaces: [{ id: "floor", from: 0, to: 890, y: 0 }] };

/** Runs until these pets are in a scene together. */
const meet = (company: Company): boolean => run(company, desk, 60, () => company.meetings.length > 0);

describe("pets in company", () => {
  test("one alone lives exactly as it did before there was company", () => {
    const [alone, inCompany] = [petAt("ginger", 400), petAt("ginger", 400)];
    const company = newCompany([inCompany]);
    run(company, desk, 40, () => stepPet(alone, desk));
    expect(inCompany).toEqual(alone);
  });

  test("two that see each other for the first time say hello, nose to nose", () => {
    const company = dockFor(["black", "tuxedo"]);
    const [one, other] = company.pets as [Pet, Pet];
    let near = Infinity;
    run(company, desk, 60, () => {
      if (isDoing(one, "nuzzle") && isDoing(other, "nuzzle")) near = Math.min(near, size(minus(one.joints[HEAD]!, other.joints[HEAD]!)));
      return near < Infinity && !company.meetings.length;
    });
    // Between the middles of their heads: they touch, and are not in each other.
    expect(near).toBeGreaterThan(5);
    expect(near).toBeLessThan(20);
    expect([one.mate, other.mate]).toEqual([null, null]);
  });

  test("whoever is left behind goes on with its life when you take the other one away", () => {
    const company = dockFor(["black", "corgi"]);
    const [one, other] = company.pets as [Pet, Pet];
    expect(meet(company)).toBe(true);
    const [x, y] = one.joints[CHEST]!;
    applyInput(one, { kind: "grab", what: "pet", x, y }, desk);
    run(company, desk, 0.1);
    expect(company.meetings).toEqual([]);
    expect([one.mate, other.mate]).toEqual([null, null]);
    expect(one.hold).not.toBeNull();
    applyInput(one, { kind: "drop" }, desk);
    run(company, desk, 5);
    expect(one.loose).toBeNull();
    expect(isDoing(other, "waitFor")).toBe(false);
  });

  test("play more than one scene, and do not stay in any for ever", () => {
    const played = new Set<string>();
    for (const seed of [1, 2]) {
      const company = newCompany([petAt("ginger", 380, seed), petAt("corgi", 470, seed + 50)]);
      run(company, desk, 150, () => company.meetings.forEach(({ scene, t }) => {
        played.add(scene.name);
        expect(t).toBeLessThan(19);
      }));
    }
    expect(played.size).toBeGreaterThan(2);
  });

  test("five of them do something all together, and none comes apart", () => {
    const company = dockFor(["black", "corgi", "fox", "rabbit", "persian"]);
    let most = 0;
    let farthest = 0;
    let last = company.pets.map(({ joints }) => joints);
    run(company, desk, 150, () => {
      most = Math.max(most, ...company.meetings.map(({ cast }) => cast.length));
      company.pets.forEach(({ joints }, i) => { farthest = Math.max(farthest, size(minus(joints[HEAD]!, last[i]![HEAD]!))); });
      last = company.pets.map(({ joints }) => joints);
    });
    expect(most).toBeGreaterThan(2);
    expect(farthest).toBeLessThan(8);
  });

  test("follow your pointer in a line, not in a heap", () => {
    const company = newCompany((["black", "corgi", "fox"] as const).map((kind, i) => petAt(kind, 300 + i * 40, i + 1, floor)));
    const [first] = company.pets as [Pet];
    applyInput(first, { kind: "point", x: 700, z: 900 }, floor);
    run(company, floor, 5);
    expect(Math.hypot(first.x - 700, first.z - 900)).toBeLessThan(30);
    const gaps = company.pets.slice(1).map((pet, i) => Math.hypot(pet.x - company.pets[i]!.x, pet.z - company.pets[i]!.z));
    for (const gap of gaps) {
      expect(gap).toBeGreaterThan(14);
      expect(gap).toBeLessThan(70);
    }
  });
});
