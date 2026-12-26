/** A small cloud that rains on one of them only, wherever it runs. The others find that funny. In the end the sun comes out. */
import { setPlan } from "../ideas";
import { type Pet, type Seeded, chance } from "../pet";
import { STEP } from "../skeleton";
import { type World, roomOf } from "../surfaces";
import { clamp } from "../vectors";
import { canCome, have, isDoing } from "./cast";

export interface Cloud {
  readonly name: "cloud";
  t: number;
  x: number;
  y: number;
  vx: number;
  floor: number;
  readonly guest: Pet;
  /** 0: a white cloud. 1: a black one. */
  dark: number;
  /** Seconds since the last lightning. */
  flash: number;
  /** 0 to 1: how much of the rainbow is there. */
  sun: number;
  /** Where it tries to get away to, and until when. */
  runsTo: number;
  runsUntil: number;
}

const OVER = 74;
const RAINS = { from: 2, to: 12.5 } as const;
const FLASHES_AT: readonly number[] = [5, 9.2];
const ENDS = 17;
/** It gives up. It is wet anyway. */
const GIVES_UP = 9.4;

export function newCloud(pets: readonly Pet[], world: World, by: Seeded): Cloud | null {
  const able = pets.filter(canCome);
  const guest = able[Math.floor(chance(by) * able.length)];
  if (!guest) return null;
  const x = chance(by) < 0.5 ? world.left - 50 : world.right + 50;
  return { name: "cloud", t: 0, x, y: Math.min(guest.floor + OVER, world.top - 20), vx: 0, floor: guest.floor, guest, dark: 0, flash: Infinity, sun: 0, runsTo: guest.x, runsUntil: 0 };
}

export const isRaining = ({ t }: Cloud): boolean => t > RAINS.from && t < RAINS.to;

/** Moves it on. True when it is gone. */
export function stepCloud(cloud: Cloud, pets: readonly Pet[], world: World, by: Seeded): boolean {
  const { guest } = cloud;
  const was = cloud.t;
  cloud.t += STEP;
  cloud.flash += STEP;
  if (!pets.includes(guest)) return true;
  follow(cloud, world);
  cloud.dark = clamp(cloud.dark + (cloud.t < RAINS.to ? 0.8 : -0.8) * STEP, 0, 1);
  cloud.sun = clamp(cloud.sun + (cloud.t > RAINS.to + 0.5 && cloud.t < ENDS - 1 ? 1 : -1.4) * STEP, 0, 1);
  const flashes = FLASHES_AT.some((at) => was < at && cloud.t >= at);
  if (flashes) cloud.flash = 0;
  if (canCome(guest)) getWet(cloud, world, by, flashes);
  for (const pet of pets) {
    if (pet === guest) continue;
    pet.goal = { x: pet.x, look: isRaining(cloud) ? [guest.x, guest.floor + 12, 0] : [cloud.x, cloud.y, 0] };
    if (canCome(pet)) have(pet, { do: "stare" });
  }
  if (cloud.t < ENDS) return false;
  for (const pet of pets) if (pet.plan[0]?.do === "stare") setPlan(pet, [{ do: "lookOut" }]);
  return true;
}

/** Always over it, a moment late. */
function follow(cloud: Cloud, world: World): void {
  const { guest } = cloud;
  const isOver = cloud.t > ENDS - 1.5;
  const x = isOver ? (cloud.x > (world.left + world.right) / 2 ? world.right + 70 : world.left - 70) : guest.x;
  cloud.vx += ((x - cloud.x) * 5 - cloud.vx * 3.6) * STEP;
  cloud.x += cloud.vx * STEP;
  cloud.y += (Math.min(guest.floor + OVER, world.top - 20) + Math.sin(cloud.t * 1.6) * 2 - cloud.y) * 2 * STEP;
  if (!guest.inAir) cloud.floor += (guest.floor - cloud.floor) * 6 * STEP;
}

function getWet(cloud: Cloud, world: World, by: Seeded, flashes: boolean): void {
  const { guest, t } = cloud;
  guest.goal = { x: cloud.runsTo, look: [cloud.x, cloud.y, 0] };
  if (t < RAINS.from) return have(guest, { do: "stare" });
  if (t > RAINS.to + 0.6) {
    if (!isDoing(guest, "shakeOff") && !isDoing(guest, "stare") && !isDoing(guest, "sneeze")) setPlan(guest, [{ do: "shakeOff" }, { do: "sneeze" }, { do: "stare" }]);
    return;
  }
  if (flashes) return setPlan(guest, [{ do: "jump", high: 16 }]);
  if (isDoing(guest, "jump") || isDoing(guest, "land")) return;
  if (t > GIVES_UP) return have(guest, { do: "drip" });
  if (t > cloud.runsUntil) {
    const [from, to] = roomOf(guest, world);
    cloud.runsUntil = t + 1.5;
    const far = 90 + chance(by) * 90;
    const way = guest.x + far > to ? -1 : guest.x - far < from ? 1 : chance(by) < 0.5 ? -1 : 1;
    cloud.runsTo = clamp(guest.x + way * far, from, to);
  }
  have(guest, { do: "goForIt" });
}
