/** Who lives on the page. The same rules as in the app: at least one, at most ten, one of each. */
import type { PetKind } from "pet-engine";
import { MOST_PETS, isFull, kindsOf, toggled } from "pet-engine/desktop/choosing";

export { MOST_PETS };

type Listener = (company: Company) => void;

export class Company {
  #chosen: Parameters<typeof toggled>[0];
  readonly #listeners: Listener[] = [];

  constructor([kind, ...friends]: readonly [PetKind, ...PetKind[]]) {
    this.#chosen = { kind, friends };
  }

  get kinds(): readonly PetKind[] {
    return kindsOf(this.#chosen);
  }

  get isFull(): boolean {
    return isFull(this.#chosen);
  }

  toggle(kind: PetKind): void {
    this.#chosen = toggled(this.#chosen, kind);
    for (const listener of this.#listeners) listener(this);
  }

  onChange(listener: Listener): void {
    this.#listeners.push(listener);
  }
}
