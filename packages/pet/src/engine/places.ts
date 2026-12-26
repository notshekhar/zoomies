/** Where a pet could go from where it is, and what lies there. */
import { type Pet, pickBetween } from "./pet";
import { type Surface, type World, jumpTo, lowestOf, roomOf, surfaceAt } from "./surfaces";
import { woolSize } from "./thread";

/** A place to walk to: at least `least` cm away if there is room, at most `most`. */
export function somewhere(pet: Pet, world: World, least: number, most = Infinity): number {
  const [from, to] = roomOf(pet, world);
  const x = pickBetween(pet, Math.max(from, pet.x - most), Math.min(to, pet.x + most));
  if (Math.abs(x - pet.x) > least) return x;
  return pet.x < (from + to) / 2 ? Math.min(to, pet.x + least) : Math.max(from, pet.x - least);
}

export const isUpHigh = (pet: Pet, { surfaces, depth }: World): boolean => !depth && pet.floor > lowestOf(surfaces) + 4;

/** The end of what it stands on that is nearer. */
export function endOf(pet: Pet, world: World): number {
  const [from, to] = roomOf(pet, world);
  return pet.x > (from + to) / 2 ? to : from;
}

/** Surfaces it can jump to from here. */
export function otherSurfaces(pet: Pet, world: World): Surface[] {
  const here = surfaceAt(world.surfaces, pet.x, pet.floor);
  return world.surfaces.filter((surface) => surface !== here && jumpTo(pet, world, surface));
}

/** What the wool lies on, if it lies on anything. */
export const surfaceOfWool = ({ wool }: Pet, { surfaces }: World): Surface | undefined => surfaceAt(surfaces, wool.x, wool.y - woolSize(wool), 0);

export const isWoolHere = (pet: Pet, world: World): boolean => {
  const under = surfaceOfWool(pet, world);
  return under !== undefined && under === surfaceAt(world.surfaces, pet.x, pet.floor);
};
