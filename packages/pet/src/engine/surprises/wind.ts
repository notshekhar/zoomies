/** Moving air. Every joint is dragged along by the air where it is, so a pet in a whirl turns and tumbles by itself. */
import { goLoose } from "../loose";
import type { Pet, Wool } from "../pet";
import { GRAVITY, STEP } from "../skeleton";
import { type Vec, add, minus, scaled } from "../vectors";

/** How fast the air is at a point, in cm a second. */
export type Wind = (at: Vec) => Vec;

/** How much of the difference between its speed and the air's something loses in a second. */
const DRAG = 7;
/** Air that goes up this fast holds a pet where it is. */
export const HOLDS_UP = GRAVITY / DRAG;

/** The wind has it, off the floor. It stays loose for as long as `blow` is called for it in every step, and then it falls and lands as ever. */
export function blow(pet: Pet, wind: Wind): void {
  if (!pet.loose) {
    Object.assign(pet, { mate: null, spell: null, limp: 0, taps: [], hasWool: false, box: null, prop: null, purr: 0, plan: [{ do: "land", t: 0 }] });
    goLoose(pet, "fall");
    pet.fluff.at = 1.9;
  }
  pet.loose!.blownAt = pet.step;
  pet.before = pet.before.map((before, i) => {
    const joint = pet.joints[i]!;
    const faster = scaled(minus(wind(joint), scaled(minus(joint, before), 1 / STEP)), DRAG * STEP);
    return add(before, faster, -STEP);
  });
}

export function blowWool(wool: Wool, wind: Wind): void {
  const [x, y, z] = wind([wool.x, wool.y, wool.z]);
  wool.vx += (x - wool.vx) * DRAG * STEP;
  wool.vy += (y - wool.vy) * DRAG * STEP;
  wool.vz += (z - wool.vz) * DRAG * STEP;
  wool.still = 0;
}
