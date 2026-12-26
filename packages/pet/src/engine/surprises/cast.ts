/** Who can take part in a surprise, and where they stand in it. */
import { isFree, setPlan } from "../ideas";
import type { Action, ActionName, Pet, Plan } from "../pet";
import { type Surface, type World, jumpTo, roomOf, surfaceAt } from "../surfaces";
import { clamp } from "../vectors";

/** You do not hold it, it is on its feet, and nothing you wait for is more important. */
export const canCome = (pet: Pet): boolean => isFree(pet) && pet.news === null && pet.mood !== "needsYou";

/** Has it do this, unless it already does. */
export function have(pet: Pet, plan: Plan): void {
  if (pet.plan[0]?.do !== plan.do) setPlan(pet, [plan]);
}
export const isDoing = (pet: Pet, name: ActionName): boolean => pet.plan[0]?.do === name;

/** Where most of them are. */
export function meetingPlace(pets: readonly Pet[], { surfaces }: World): Surface | undefined {
  const at = pets.filter(({ loose }) => !loose).map(({ x, floor }) => surfaceAt(surfaces, x, floor)).filter((surface) => surface !== undefined);
  const count = (one: Surface): number => at.filter((surface) => surface === one).length;
  return at.reduce<Surface | undefined>((best, one) => (best && count(best) >= count(one) ? best : one), undefined);
}

const ON_THE_WAY: ReadonlySet<ActionName> = new Set<Action["do"]>(["travel", "go", "jump"]);

/** Those who are there. Whoever is somewhere else, and can, comes running. */
export function gathered(pets: readonly Pet[], place: Surface, world: World): Pet[] {
  return pets.filter((pet) => {
    if (!canCome(pet)) return false;
    if (surfaceAt(world.surfaces, pet.x, pet.floor)?.id === place.id) return true;
    if (!ON_THE_WAY.has(pet.plan[0]?.do ?? "rest") && jumpTo(pet, world, place)) setPlan(pet, [{ do: "travel", to: place.id, pace: "run" }]);
    return false;
  });
}

/** From one to the next behind it, in cm. */
const QUEUE_GAP = 40;

/**
 * Everybody round one spot, looking at it: at least one from each side, and the others in line behind them.
 * Who goes where is decided from left to right, so nobody changes their mind on the way. The two that are at it come first.
 */
export function standRound(pets: readonly Pet[], spot: { readonly x: number; readonly y: number }, near: number, world: World): Pet[] {
  const inOrder = [...pets].sort((one, other) => one.x - other.x);
  const onLeft = inOrder.filter(({ x }) => x < spot.x).length;
  const split = inOrder.length > 1 ? clamp(onLeft, 1, inOrder.length - 1) : onLeft;
  const nthOf = (i: number): number => (i < split ? split - 1 - i : i - split);
  inOrder.forEach((pet, i) => {
    const [from, to] = roomOf(pet, world);
    pet.goal = { x: clamp(spot.x + (i < split ? -1 : 1) * (near + nthOf(i) * QUEUE_GAP), from, to), look: [spot.x, spot.y, 4] };
  });
  return inOrder.map((pet, i) => ({ pet, nth: nthOf(i) })).sort((one, other) => one.nth - other.nth).map(({ pet }) => pet);
}

/** From the middle of a pet to what is right under its nose, in cm. */
export const noseReach = (reach: number): number => reach + 3;
