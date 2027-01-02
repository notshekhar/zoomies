/** Every animal's face. A click lets it drop in, or sends it away. */
import { ANIMALS, type PetKind, PetPainter, animalOf, drawPortrait, natureOf } from "pet-engine";
import { find } from "../find";
import { type Company, MOST_PETS } from "../pets/company";

/** In CSS pixels, as in picker.css. */
const FACE = 64;
const LARGE_FACE = 300;

const TOGETHER = "They say hello, play tag, wash each other and nap in a pile. Not all of them get along.";
const noteFor = ({ kinds, isFull }: Company): string =>
  isFull ? `That is ${MOST_PETS}, and ${MOST_PETS} is the most. Send one away to make room.` : `${kinds.length} on this page. ${TOGETHER}`;

/** Shows one of them large, with what it is like. */
function introducer(painter: PetPainter): (kind: PetKind) => void {
  const [face, name, about] = [find<HTMLCanvasElement>("#picked-face"), find("#picked-name"), find("#picked-about")];
  return (kind) => {
    drawPortrait(face, kind, painter, LARGE_FACE);
    name.textContent = animalOf(kind).name;
    about.textContent = natureOf({ kind }).about;
  };
}

function faceButton(kind: PetKind, name: string, painter: PetPainter): HTMLButtonElement {
  const button = document.createElement("button");
  const face = document.createElement("canvas");
  drawPortrait(face, kind, painter, FACE);
  button.type = "button";
  button.append(face, name);
  return button;
}

export function wirePicker(company: Company): void {
  const painter = new PetPainter();
  const introduce = introducer(painter);
  const buttons = new Map(ANIMALS.map(({ id, name }) => [id, faceButton(id, name, painter)]));
  const note = find("#picker-note");
  const show = (): void => {
    for (const [kind, button] of buttons) {
      const isHere = company.kinds.includes(kind);
      button.setAttribute("aria-pressed", String(isHere));
      button.toggleAttribute("aria-disabled", company.isFull && !isHere);
    }
    note.textContent = noteFor(company);
  };
  for (const [kind, button] of buttons) {
    button.addEventListener("pointerenter", () => introduce(kind));
    button.addEventListener("focus", () => introduce(kind));
    button.addEventListener("click", () => company.toggle(kind));
  }
  find("#faces").append(...buttons.values());
  company.onChange(show);
  introduce(company.kinds[0]!);
  show();
}
