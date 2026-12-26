/** Quiet hobbies. */
import { YOU, nearPaw, puff } from "../expressions";
import type { Action, Pet, Want } from "../pet";
import { pawAt } from "../upright";
import { type Vec, during } from "../vectors";
import type { Doing } from "./index";

/** Every so many seconds it says this, beginning with the first time. */
function sayEvery(pet: Pet, action: Action, first: number, every: number, says: string): void {
  if (action.t < (action.next ?? first)) return;
  action.next = action.t + every;
  puff(pet, says);
}

/** The paw you see holds something here, counted from its chest. */
export const holdAt = (pet: Pet, want: Want, at: Vec, quick = 0.08): void => { want.paws = [...(want.paws ?? []), { leg: nearPaw(pet), quick, to: pawAt(pet, nearPaw(pet), at) }]; };
const otherAt = (pet: Pet, want: Want, at: Vec): void => { want.paws = [...(want.paws ?? []), { leg: 1 - nearPaw(pet), quick: 0.1, to: pawAt(pet, 1 - nearPaw(pet), at) }]; };

/** One paw on the strings, one on the neck, and it feels every note of it. */
export const playGuitar: Doing = (pet, action, want) => {
  const { t } = action;
  const beat = Math.sin(t * 8.5);
  Object.assign(want, { pose: "sit", isHappy: true, eyes: t % 5 < 3 ? 0 : 1, look: t % 5 < 3 ? null : YOU, tilt: Math.sin(t * 2.1) * 0.24, lean: Math.sin(t * 2.1) * 0.8, nod: Math.abs(Math.sin(t * 4.25)) * -0.1 });
  holdAt(pet, want, [4.5, -5.6 + beat * 1.7, 0.4], 0.05);
  otherAt(pet, want, [8.2, -1.2 + Math.sin(t * 1.3) * 1.2, 0]);
  sayEvery(pet, action, 0.8, 0.85, "♪");
};

/** Its eyes go along the lines, and now and then a paw turns the page. */
const LINES = 1.1;
const PAGE = 4.4;
export const read: Doing = (pet, action, want, prop) => {
  const line = (action.t % LINES) / LINES;
  const turning = action.t % PAGE;
  Object.assign(want, { pose: "loaf", eyes: 0.8, nod: -0.16, look: { x: prop.x + (line - 0.5) * 9, y: prop.floor + 2, z: prop.z + 5 } });
  prop.done = turning > PAGE - 0.7 ? during(turning, PAGE - 0.7, PAGE) : 0;
  if (turning > PAGE - 0.9) want.paws = [{ leg: nearPaw(pet), quick: 0.09, to: [prop.x + (1 - 2 * prop.done) * 4, prop.floor + 2.5 + Math.sin(prop.done * Math.PI) * 2, prop.z + 2] }];
  if (action.t > 6 && action.t < 7.2) {
    want.look = YOU;
    want.tilt = 0.3;
  }
};

/** Water, and patience. Then it is there, and smells of something. */
const WATERS_UNTIL = 5.5;
export const waterPlant: Doing = (pet, action, want, prop) => {
  const { t } = action;
  want.look = { x: prop.x, y: prop.floor + 8 + prop.done * 9, z: prop.z + 3 };
  prop.done = during(t, 1.6, 7);
  if (t < WATERS_UNTIL) {
    want.pose = "sit";
    holdAt(pet, want, [7.5, 0.5 + Math.sin(t * 5) * 0.4, 0.5]);
    return;
  }
  Object.assign(want, { pose: "sit", isHappy: true, eyes: t > 7 ? 0 : 1.2, nod: t > 7 ? -0.08 + Math.sin(t * 5) * 0.05 : 0, tilt: Math.sin(t * 1.8) * 0.22 });
  if (t > 7 && !action.isDone) {
    action.isDone = true;
    puff(pet, "aah");
  }
};

/** Dabs away at it, steps back with its head on one side, and dabs again. */
export const paint: Doing = (pet, action, want, prop) => {
  const { t } = action;
  const looks = t % 4.2 > 3;
  prop.done = during(t, 0.8, (action.for ?? 12) - 2, (part) => part);
  want.pose = "sit";
  want.look = { x: prop.x, y: prop.floor + 14, z: prop.z + 4 };
  if (looks) want.tilt = Math.sin(t * 4) > 0 ? 0.4 : -0.4;
  if (!looks && prop.done < 1) holdAt(pet, want, [8.4 + Math.sin(t * 2.3) * 0.8, 1.4 + Math.sin(t * 7.3) * 2.2, 0.6], 0.06);
  if (prop.done < 1) return;
  Object.assign(want, { look: YOU, isHappy: true, tilt: 0.25 });
  if (action.isDone) return;
  action.isDone = true;
  puff(pet, "ta-da!");
};

/** Nobody talks to it before the first one. */
const SIP = 3.1;
export const drinkCoffee: Doing = (pet, action, want, prop) => {
  const sip = action.t % SIP;
  const isUp = during(sip, 1.1, 1.5) * (1 - during(sip, 2.3, 2.7));
  prop.done = isUp;
  Object.assign(want, { pose: "sit", eyes: isUp > 0.5 ? 0 : action.t < SIP ? 0.45 : 1, look: YOU, nod: isUp * 0.12 });
  holdAt(pet, want, [6.4 - isUp * 0.8, -3.4 + isUp * 5, 0.3]);
  sayEvery(pet, action, 2.8, SIP, "mmh");
};
