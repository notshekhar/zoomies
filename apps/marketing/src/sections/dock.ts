/** The Dock: the animals' home, and where you call them or send them away. */
import { find, press } from "../find";
import type { Pets, Presence } from "../pets/pets";

const SAYS: Readonly<Record<Presence, string>> = { moving: "Send them away", still: "Let them move", away: "Bring them back" };

export function wireDock(pets: Pets): void {
  const [follow, presence] = [find("#follow"), find("#presence")];
  const show = (): void => {
    presence.textContent = SAYS[pets.presence];
    press(follow, pets.follows);
  };
  follow.addEventListener("click", () => {
    pets.wake();
    pets.follows = !pets.follows;
    show();
  });
  presence.addEventListener("click", () => {
    pets.presence = pets.presence === "moving" ? "away" : "moving";
  });
  pets.onPresence = show;
  show();
}

export function wireBones(pets: Pets): void {
  const button = find("#bones");
  button.addEventListener("click", () => {
    pets.showsBones = !pets.showsBones;
    pets.redraw();
    press(button, pets.showsBones);
    button.textContent = pets.showsBones ? "Hide the bones" : "Show the bones";
  });
}
