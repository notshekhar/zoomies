/** The settings page. The app keeps the settings; this shows them, and says what was clicked. */
import { MOST_PETS, isFull, kindsOf, toggled } from "@oren/pet/choosing";
import { PetPainter } from "@oren/pet/draw/painter";
import { drawPortrait } from "@oren/pet/draw/portrait";
import { ANIMALS, animalOf } from "@oren/pet/engine/animals";
import { natureOf } from "@oren/pet/engine/nature";
import { PET_SIZES, type PetSettings } from "@oren/pet/protocol";

import "../settingsBridge";
import { type Control, choice, element, row, toggle } from "./controls";
import { LivePets } from "./livePets";

const { pet, login } = window.zoomies;

/** In CSS pixels, as in settings.css. */
const PORTRAIT_SIZE = 46;

/** What it lives on. */
const HOME = navigator.userAgent.includes("Windows") ? "taskbar" : "Dock";

const change = (changes: Partial<PetSettings>): void => void pet.save(changes);
const find = (selector: string): HTMLElement => document.querySelector<HTMLElement>(selector)!;

/** Every animal's face, painted the way it is on the screen. A click puts it there, or takes it away. */
function animalPicker(settings: PetSettings): Control<PetSettings> {
  let now = settings;
  const painter = new PetPainter();
  const buttons = ANIMALS.map(({ id, name }) => {
    const portrait = element("canvas");
    drawPortrait(portrait, id, painter, PORTRAIT_SIZE);
    const button = element("button", { type: "button", role: "checkbox" }, portrait, name);
    button.addEventListener("click", () => change(toggled(now, id)));
    return { id, button };
  });
  painter.dispose();
  find("#animals").append(...buttons.map(({ button }) => button));
  return (next) => {
    now = next;
    const kinds = kindsOf(next);
    for (const { id, button } of buttons) {
      button.setAttribute("aria-checked", String(kinds.includes(id)));
      button.disabled = isFull(next) && !kinds.includes(id);
    }
  };
}

function petRows(): Control<PetSettings> {
  const on = toggle("On the screen", (isOn) => change({ on: isOn }));
  const follows = toggle("Follow the mouse", (followsCursor) => change({ followsCursor }));
  const size = choice("Size", PET_SIZES, (picked) => change({ size: picked }));
  const bones = toggle("Show the bones", (showsSkeleton) => change({ showsSkeleton }));
  find("#rows").append(
    row("On the screen", `It lives on the ${HOME} and the tops of your windows. Pick it up, throw it: it lands on its feet.`, on.box),
    row("Follow the mouse", "It runs after your mouse instead of wandering about.", follows.box),
    row("Size", "", size.box),
    ...(pet.isDevBuild ? [row("Show the bones", "Only when run from source.", bones.box)] : []),
  );
  return (settings) => {
    on.show(settings.on);
    follows.show(settings.followsCursor, !settings.on);
    size.show(settings.size);
    bones.show(settings.showsSkeleton, !settings.on);
  };
}

const TOGETHER = `They say hello, play tag, wash each other and nap in a pile. Not all of them get along. ${MOST_PETS} is the most.`;

const listed = (names: readonly string[]): string => new Intl.ListFormat("en").format(names);

function words(): Control<PetSettings> {
  const [name, about] = [find("h1"), find("header p")];
  return (settings) => {
    const kinds = kindsOf(settings);
    name.textContent = listed(kinds.map((kind) => animalOf(kind).name));
    about.textContent = kinds.length === 1 ? `${natureOf(settings).about} Pick more, and it has company.` : TOGETHER;
  };
}

async function addLoginRow(): Promise<void> {
  const isOn = await login.read();
  if (isOn === null) return;
  const opens = toggle("Open at login", (on) => {
    void login.set(on);
    opens.show(on);
  });
  opens.show(isOn);
  find("#rows").append(row("Open at login", "", opens.box));
}

async function start(): Promise<void> {
  const settings = await pet.settings();
  if (!settings) {
    find("main").replaceChildren(element("p", {}, "This desktop lets no window sit on top of the others (Wayland). Log in with X11, and your pet can come."));
    return;
  }
  const live = new LivePets(find("#home"), settings);
  const controls = [animalPicker(settings), petRows(), words(), (now: PetSettings) => live.become(now)];
  const show = (now: PetSettings): void => controls.forEach((control) => control(now));
  show(settings);
  pet.onSettings(show);
  await addLoginRow();
}

void start();
