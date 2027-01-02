/** The settings page. The app keeps the settings; this shows them, and says what was clicked. */
import { MOST_PETS, isFull, kindsOf, toggled } from "pet-engine/desktop/choosing";
import { ANIMALS, PET_SIZES, PetPainter, animalOf, drawPortrait, natureOf } from "pet-engine";
import type { PetSettings } from "pet-engine/desktop/protocol";

import "../settingsBridge";
import { type Control, choice, element, row, toggle } from "./controls";
import { LivePets } from "./livePets";

const { pet, app } = window.zoomies;

/** In CSS pixels, as in settings.css. */
const PORTRAIT_SIZE = 38;

/** Where they live. On Linux they see no windows (pet-engine's desktop.ts). */
function home(): string {
  const { userAgent } = navigator;
  if (userAgent.includes("Linux")) return "Along the bottom of your screen, and on what you draw.";
  return `On the ${userAgent.includes("Windows") ? "taskbar" : "Dock"} and the tops of your windows.`;
}
/** Only a Mac's window has its buttons on the page. */
document.documentElement.classList.toggle("has-frame", !navigator.userAgent.includes("Mac"));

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

function button(title: string, onClick: () => void): HTMLButtonElement {
  const made = element("button", { type: "button", class: "do" }, title);
  made.addEventListener("click", onClick);
  return made;
}

function petRows(canHear: boolean): Control<PetSettings> {
  const on = toggle("On the screen", (isOn) => change({ on: isOn }));
  const size = choice("Size", PET_SIZES, (picked) => change({ size: picked }));
  const follows = toggle("Follow the mouse", (followsCursor) => change({ followsCursor }));
  const cage = toggle("Lock them in", (inCage) => change({ inCage }));
  const hears = toggle("React to sounds", (isOn) => change({ hears: isOn }));
  const speaks = toggle("Let them be heard", (isOn) => change({ speaks: isOn }));
  const surfaces = toggle("Show what they stand on", (showsSurfaces) => change({ showsSurfaces }));
  const bones = toggle("Show the bones", (showsSkeleton) => change({ showsSkeleton }));
  const surprise = button("Surprise", () => void app.surprise());
  const draw = button("Draw", () => void app.draw());
  find("#living").append(
    row("On the screen", `${home()} Throw one: it lands on its feet.`, on.box),
    row("Size", "", size.box),
    row("Follow the mouse", "", follows.box),
    row("Lock them in", "Click the cage's lock, and they are out.", cage.box),
    ...(canHear ? [row("React to sounds", "They dance to what your computer plays. Never the microphone, and nothing is recorded.", hears.box)] : []),
    row("Let them be heard", "Now and then a soft meow, moo or roar.", speaks.box),
    row("Surprise them", "A tornado, a treat, a visit from far away.", surprise),
    row("Your own floors and boxes", "Draw on the screen, and they can stand on it.", draw),
    row("Show what they stand on", "", surfaces.box),
    ...(pet.isDevBuild ? [row("Show the bones", "Only when run from source.", bones.box)] : []),
  );
  return (settings) => {
    const isFree = settings.on && !settings.followsCursor && !settings.inCage;
    on.show(settings.on);
    size.show(settings.size);
    follows.show(settings.followsCursor, !settings.on);
    cage.show(settings.inCage, !settings.on);
    hears.show(settings.hears, !settings.on || settings.followsCursor);
    speaks.show(settings.speaks, !settings.on);
    surfaces.show(settings.showsSurfaces, !settings.on);
    bones.show(settings.showsSkeleton, !settings.on);
    surprise.disabled = draw.disabled = !isFree;
  };
}

const TOGETHER = `They say hello, play tag, wash each other and nap in a pile. Not all of them get along. ${MOST_PETS} is the most.`;

/** More names than this are not a title any more. */
const MOST_NAMES = 4;

function listed(names: readonly string[]): string {
  const shown = names.length > MOST_NAMES ? [...names.slice(0, MOST_NAMES - 1), `${names.length - MOST_NAMES + 1} more`] : names;
  return new Intl.ListFormat("en").format(shown);
}

function words(): Control<PetSettings> {
  const [name, about] = [find("h1"), find("header p")];
  return (settings) => {
    const kinds = kindsOf(settings);
    name.textContent = listed(kinds.map((kind) => animalOf(kind).name));
    about.textContent = kinds.length === 1 ? `${natureOf(settings).about} Pick more, and it has company.` : TOGETHER;
  };
}

/** What the app itself does, and not its pets. */
async function addAppRows(): Promise<void> {
  const [isOn, version] = await Promise.all([app.opensAtLogin(), app.version()]);
  const opens = toggle("Open at login", (on) => {
    void app.openAtLogin(on);
    opens.show(on);
  });
  opens.show(isOn === true);
  find("#app").append(...(isOn === null ? [] : [row("Open at login", "", opens.box)]), row(`Version ${version}`, "", element("span")));
}

async function start(): Promise<void> {
  const settings = await pet.settings();
  if (!settings) {
    find("main").replaceChildren(element("p", {}, "This desktop lets no window sit on top of the others (Wayland). Log in with X11, and your pet can come."));
    return;
  }
  const live = new LivePets(find("#home"), settings);
  const controls = [animalPicker(settings), petRows(await pet.canHear()), words(), (now: PetSettings) => live.become(now)];
  const show = (now: PetSettings): void => controls.forEach((control) => control(now));
  show(settings);
  pet.onSettings(show);
  await addAppRows();
}

void start();
