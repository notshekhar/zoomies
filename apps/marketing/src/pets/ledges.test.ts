import { expect, test } from "bun:test";
import { PetLife, type PetSurface } from "pet-engine";
import { inSteps, isWithinReach } from "./ledges";

const window = { height: 900, dockTop: 810 };

test("a panel in the middle of the window can be stood on", () => {
  expect(isWithinReach(400, window)).toBe(true);
});

test("whoever rides a panel out at the top falls off before its head is gone", () => {
  expect(isWithinReach(20, window)).toBe(false);
  expect(isWithinReach(-300, window)).toBe(false);
});

test("a panel that is still behind the Dock is no place to stand", () => {
  expect(isWithinReach(800, window)).toBe(false);
  expect(isWithinReach(1200, window)).toBe(false);
});

/** A cat on a shelf, and how far over the shelf's new place it is once the page has been scrolled, in points. */
function catAfterScrolling(by: number): number {
  const room = (top: number): { width: number; height: number; surfaces: PetSurface[] } => ({
    width: 1400,
    height: 900,
    surfaces: [{ id: "ground", from: 0, to: 1400, top: 900 }, { id: "shelf", from: 300, to: 1100, top, isHome: true }],
  });
  const [before, after] = [room(600), room(600 - by)];
  const life = new PetLife(before, { kinds: ["black"], size: "large", follows: false, inCage: false }, 1);
  for (const surfaces of inSteps(before.surfaces, after.surfaces)) life.enter({ ...after, surfaces });
  const { x, floor, z } = life.pet;
  return Math.abs(life.onPage([x, floor, z])[1] - (600 - by));
}

test("a cat rides along when the page is flicked", () => {
  // Its toes are drawn a few points in front of the edge.
  for (const by of [5, 24, 60, 130]) expect(catAfterScrolling(by)).toBeLessThan(8);
});

test("nobody holds on when the page jumps", () => {
  expect(catAfterScrolling(400)).toBeGreaterThan(100);
});
