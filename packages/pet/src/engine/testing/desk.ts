/** A screen with a Dock, for tests, and pets that live on it. */
import type { PetKind } from "../animals";
import { type Company, newCompany, stepCompany } from "../company";
import { newPet } from "../newPet";
import type { ActionName, Pet } from "../pet";
import { HEAD, STEP } from "../skeleton";
import { applyInput } from "../step";
import type { World } from "../surfaces";
import type { Vec } from "../vectors";

export const DOCK = { id: "dock", from: 263, to: 625, y: 32 };
export const SCREEN = { id: "screen", from: 0, to: 890, y: 0 };
export const desk: World = { left: 0, right: 890, top: 560, depth: 0, surfaces: [SCREEN, DOCK] };

export const petAt = (kind: PetKind, x: number, seed = 3, on: World = desk): Pet => newPet({ kind, x, z: on.depth / 2, floor: on.depth ? 0 : DOCK.y, seed, wool: { x: x + 30, z: on.depth / 2 } });

/** Side by side on the Dock. */
export const dockFor = (kinds: readonly PetKind[], seed = 3): Company => newCompany(kinds.map((kind, i) => petAt(kind, 300 + i * 65, seed + i * 7919)));

/** Moves everything on for so long, or until `each` says that it is enough. */
export function run(company: Company, world: World, seconds: number, each: () => boolean | void = () => {}): boolean {
  for (let i = 0; i < seconds / STEP; i++) {
    stepCompany(company, world);
    if (each()) return true;
  }
  return false;
}

export const isDoing = (pet: Pet, name: ActionName): boolean => pet.plan[0]?.do === name;
export const headOf = (pet: Pet): Vec => pet.joints[HEAD]!;

/** Takes the pet or its wool, and lets go of it with so much speed, in cm a second. */
export function throwIt(company: Company, pet: Pet, what: "pet" | "wool", vx: number, vy: number): void {
  const [x, y] = what === "pet" ? headOf(pet) : [pet.wool.x, pet.wool.y];
  applyInput(pet, { kind: "grab", what, x, y }, desk);
  run(company, desk, 0.3);
  let t = 0;
  run(company, desk, 0.15, () => applyInput(pet, { kind: "move", x: x + vx * (t += STEP), y: y + vy * t }, desk));
  applyInput(pet, { kind: "drop" }, desk);
}
