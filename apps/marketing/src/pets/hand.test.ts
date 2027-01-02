import { afterEach, beforeEach, expect, test } from "bun:test";
import { PetLife } from "pet-engine";
import { followVisitor, newHand } from "./hand";

const WINDOW = { width: 1200, height: 800 } as const;
const before = globalThis.window;
let page: EventTarget & { scrollY: number };

beforeEach(() => {
  page = Object.assign(new EventTarget(), { scrollY: 0 });
  Object.assign(globalThis, { window: page });
});
afterEach(() => {
  Object.assign(globalThis, { window: before });
});

function petsOnPage(follows: boolean): PetLife {
  const ground = { id: "ground", from: 0, to: WINDOW.width, top: WINDOW.height };
  const life = new PetLife({ ...WINDOW, surfaces: [ground] }, { kinds: ["black", "corgi"], size: "medium", follows, inCage: false }, 1);
  followVisitor(newHand(() => life));
  return life;
}

/** Scrolls for a while, and tells how far each of them is rolled up: 1 is a ball. */
function scroll(life: PetLife, by: number): readonly number[] {
  for (let i = 0; i < 20; i++) {
    page.scrollY += by;
    page.dispatchEvent(new Event("scroll"));
    life.advance(1 / 60);
  }
  return life.pets.map(({ curl }) => curl.at);
}

test("all that follow the pointer roll up while the page is scrolled, and turn with it", () => {
  const life = petsOnPage(true);
  for (const curl of scroll(life, 30)) expect(curl).toBeGreaterThan(0.8);
  for (const { roll } of life.pets) expect(roll.v).toBeGreaterThan(0);
  scroll(life, -30);
  for (const { roll } of life.pets) expect(roll.v).toBeLessThan(0);
});

test("they open again when the page rests", () => {
  const life = petsOnPage(true);
  scroll(life, 30);
  for (let i = 0; i < 180; i++) life.advance(1 / 60);
  for (const { curl } of life.pets) expect(curl.at).toBeLessThan(0.1);
});

test("those that live on the page ride along and do not roll", () => {
  for (const curl of scroll(petsOnPage(false), 30)) expect(curl).toBeLessThan(0.1);
});
