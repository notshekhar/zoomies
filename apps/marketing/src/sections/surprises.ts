/** The sentence with things that may happen. Press one, and it does. */
import type { SurpriseName } from "pet-engine";
import type { Pets } from "../pets/pets";

export function wireSurprises(pets: Pets): void {
  for (const button of document.querySelectorAll<HTMLButtonElement>("[data-surprise]")) {
    button.addEventListener("click", () => pets.surprise(button.dataset.surprise as SurpriseName));
  }
}
