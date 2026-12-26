/** Which pets are on the screen. The settings keep them as one and its friends, so that whoever knows of one only still has one. */
import type { PetKind } from "./engine/animals";
import type { PetSettings } from "./protocol";

/** More would be a crowd, and a warm laptop. */
export const MOST_PETS = 5;

type Chosen = Pick<PetSettings, "kind" | "friends">;

export const kindsOf = ({ kind, friends }: Chosen): readonly PetKind[] => [...new Set([kind, ...friends])].slice(0, MOST_PETS);

export const isFull = (chosen: Chosen): boolean => kindsOf(chosen).length === MOST_PETS;

/** In when it was out, out when it was in. The last one stays, and nobody comes when it is full. */
export function toggled(chosen: Chosen, kind: PetKind): Chosen {
  const kinds = kindsOf(chosen);
  const others = kinds.filter((one) => one !== kind);
  const [first = kind, ...friends] = others.length < kinds.length ? others : isFull(chosen) ? kinds : [...kinds, kind];
  return { kind: first, friends };
}
