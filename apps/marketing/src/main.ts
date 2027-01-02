import { find } from "./find";
import { Company } from "./pets/company";
import { Ledges } from "./pets/ledges";
import { Pets } from "./pets/pets";
import { Building } from "./sections/building";
import { wireBones, wireDock } from "./sections/dock";
import { wireRadio } from "./sections/hearing";
import { wireInstall } from "./sections/install";
import { wirePicker } from "./sections/picker";
import { wireSurprises } from "./sections/surprises";

/** On a phone there is less to stand on. */
const isNarrow = window.innerWidth < 700;

function start(): void {
  const company = new Company(isNarrow ? ["black", "corgi", "fox"] : ["black", "corgi", "elephant", "fox", "rabbit"]);
  const building = new Building();
  const wantsLess = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const pets = new Pets({ host: find("#pets"), ledges: new Ledges(find("#dock")), company, drawn: () => building.surfaces }, wantsLess ? "still" : "moving");
  wireDock(pets);
  wireBones(pets);
  wirePicker(company);
  wireSurprises(pets);
  wireRadio(pets);
}

wireInstall();
try {
  start();
} catch (error) {
  // Without WebGL 2 nobody can be drawn. The page says so, and the rest of it is as good as before.
  document.documentElement.classList.add("has-no-pets");
  console.error(error);
}
