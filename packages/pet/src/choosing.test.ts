import { expect, test } from "bun:test";

import { MOST_PETS, isFull, kindsOf, toggled } from "./choosing";
import { ANIMALS } from "./engine/animals";

const only = { kind: "black", friends: [] } as const;

test("a click brings a friend, and another one sends it away", () => {
  const two = toggled(only, "corgi");
  expect(kindsOf(two)).toEqual(["black", "corgi"]);
  expect(kindsOf(toggled(two, "corgi"))).toEqual(["black"]);
  // When the first one goes, the next takes over.
  expect(toggled(two, "black")).toEqual({ kind: "corgi", friends: [] });
});

test("somebody always stays, and there are never more than fit", () => {
  expect(kindsOf(toggled(only, "black"))).toEqual(["black"]);
  const everybody = ANIMALS.reduce((chosen, { id }) => (kindsOf(chosen).includes(id) ? chosen : toggled(chosen, id)), only as ReturnType<typeof toggled>);
  expect(kindsOf(everybody)).toHaveLength(MOST_PETS);
  expect(isFull(everybody)).toBe(true);
  expect(kindsOf({ kind: "fox", friends: ["fox", "fox"] })).toEqual(["fox"]);
});
