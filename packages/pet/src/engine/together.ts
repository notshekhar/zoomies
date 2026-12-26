/** What a pet does with another one. `pet.mate` is that other one, for as long as they are together (company.ts). */
import { type Act, isTurned, paceFor } from "./actions";
import { facing, nearPaw, puff } from "./expressions";
import { PACE } from "./gaits";
import { bodyOf } from "./animals";
import { natureOf } from "./nature";
import type { Look, Mate, Pet, Want } from "./pet";
import { during } from "./vectors";

const wayTo = (pet: Pet, mate: Mate): 1 | -1 => (mate.x >= pet.x ? 1 : -1);
const headOf = ({ head: [x, y, z] }: Mate): Look => ({ x, y, z });

/** From the middle of one to the middle of the other, when their noses are `near` cm apart. */
export const apart = (one: Pick<Pet, "kind">, other: Pick<Pet, "kind">, near: number): number => bodyOf(one).reach + bodyOf(other).reach + near;

function turnTo(pet: Pet, mate: Mate, want: Want): void {
  pet.yawGoal = facing(wayTo(pet, mate));
  want.look = headOf(mate);
}

/** Together, but with nothing to do until the other one is ready too. */
const waitFor: Act = (pet, action, want) => {
  if (!pet.mate) return true;
  turnTo(pet, pet.mate, want);
  if (action.t > 1.2 && Math.abs(pet.mate.vx) < 30) want.pose = "sit";
  want.tilt = Math.sin(action.t * 1.7) * 0.14;
  return false;
};

/** Goes to the other one, and stops with its nose `near` cm from that one's. `pose`: crouched, it creeps. */
const meetUp: Act = (pet, action, want) => {
  const { mate } = pet;
  if (!mate) return true;
  want.look = headOf(mate);
  want.pose = action.pose ?? "stand";
  action.way ??= wayTo(pet, mate);
  const far = mate.x - action.way * apart(pet, mate, action.near ?? 0) - pet.x;
  if (Math.abs(far) < 2) {
    pet.yawGoal = facing(action.way);
    return isTurned(pet) && Math.abs(pet.vx) < 6;
  }
  pet.yawGoal = facing(Math.sign(far));
  if (isTurned(pet)) want.speed = paceFor(Math.abs(far), action.pose ? CREEPS : PACE[action.pace ?? "walk"] * natureOf(pet).brisk);
  return false;
};

/** In cm a second. */
const CREEPS = 24;

/** Nose to nose: that is how animals say hello. */
const nuzzle: Act = (pet, action, want) => {
  if (!pet.mate) return true;
  const { t } = action;
  turnTo(pet, pet.mate, want);
  const isClose = t > 0.7 && t < 2.1;
  Object.assign(want, { isHappy: true, eyes: isClose ? 0 : 1, nod: isClose ? -0.12 : 0, tilt: Math.sin(t * 3.1) * 0.26, lean: Math.sin(t * 3.1) * 0.7 });
  if (bodyOf(pet).pants) want.wiggle = Math.sin(t * 15) * 1.3;
  if (!action.isDone && t > 0.8) {
    action.isDone = true;
    puff(pet, natureOf(pet).melts);
  }
  return t > 2.8;
};

/** Washes the other one's face, whether that needed it or not. */
const lickFriend: Act = (pet, action, want) => {
  if (!pet.mate) return true;
  turnTo(pet, pet.mate, want);
  const lick = Math.sin(action.t * 9);
  Object.assign(want, { eyes: 0.3, nod: 0.02 + lick * 0.16, mouth: Math.max(0, lick) * 0.3, lean: Math.sin(action.t * 1.4) * 0.6 });
  return action.t > (action.for ?? 3.6);
};

/** Is washed, and lets it happen. */
const holdOut: Act = (pet, action, want) => {
  if (!pet.mate) return true;
  turnTo(pet, pet.mate, want);
  Object.assign(want, { pose: "sit", isHappy: true, eyes: 0, nod: -0.16, tilt: 0.2 + Math.sin(action.t * 2.6) * 0.16 });
  if (!action.isDone && action.t > 1) {
    action.isDone = true;
    puff(pet, natureOf(pet).melts);
  }
  return action.t > (action.for ?? 3.6);
};

/** So near, from middle to middle beyond where noses touch, that it has caught the other one. */
const CAUGHT = 9;

/** Runs after the other one, until that one stops. */
const chaseFriend: Act = (pet, action, want) => {
  const { mate } = pet;
  if (!mate) return true;
  turnTo(pet, mate, want);
  const left = Math.abs(mate.x - pet.x) - apart(pet, mate, CAUGHT / 2);
  want.pose = Math.abs(pet.vx) > 70 ? "run" : "stand";
  if (isTurned(pet) && left > 0) want.speed = paceFor(left, PACE.run * natureOf(pet).brisk);
  return action.t > 0.6 && left < CAUGHT / 2 && Math.abs(mate.vx) < 12 && Math.abs(pet.vx) < 12;
};

/** Goes where the other one goes, `near` cm behind it, and stops when it does. */
const tagAlong: Act = (pet, action, want) => {
  const { mate } = pet;
  if (!mate) return true;
  const far = Math.abs(mate.x - pet.x) - (action.near ?? 0);
  want.look = headOf(mate);
  if (Math.abs(mate.vx) > 12) action.hasLeft = true;
  if (far > 0) pet.yawGoal = facing(wayTo(pet, mate));
  if (isTurned(pet) && far > 0) want.speed = paceFor(far, PACE.run);
  want.pose = Math.abs(pet.vx) > 70 ? "run" : "stand";
  return (action.hasLeft === true || action.t > 3) && far < 3 && Math.abs(mate.vx) < 8;
};

/** Got you: a paw on the nose. */
const tag: Act = (pet, action, want) => {
  const { mate } = pet;
  if (!mate) return true;
  const { t } = action;
  turnTo(pet, mate, want);
  want.isHappy = true;
  if (t > 0.15 && t < 0.6) want.paws = [{ leg: nearPaw(pet), quick: 0.14, to: [mate.head[0], mate.head[1] - 3, mate.head[2]] }];
  if (!action.isDone && t > 0.25) {
    action.isDone = true;
    puff(pet, "tag!");
  }
  return t > 1;
};

/** Down, because somebody is about to come flying over. */
const duck: Act = (pet, action, want) => {
  const { mate } = pet;
  if (!mate) return true;
  action.way ??= wayTo(pet, mate);
  want.look = headOf(mate);
  Object.assign(want, { pose: "crouch", ears: 0.7, eyes: 1.2 });
  return action.t > 4 || (wayTo(pet, mate) !== action.way && Math.abs(mate.vx) < 40);
};

/** Comes up from behind and says it. */
const boo: Act = (pet, action, want) => {
  if (!pet.mate) return true;
  const { t } = action;
  turnTo(pet, pet.mate, want);
  want.eyes = 1.2;
  want.mouth = during(t, 0.05, 0.15) * (1 - during(t, 0.6, 0.8));
  if (!action.isDone) {
    action.isDone = true;
    pushUp(pet, 80);
    puff(pet, "boo!");
  }
  if (t > 1) Object.assign(want, { isHappy: true, tilt: Math.sin(t * 9) * 0.2 });
  return t > 2.2;
};

/** All four legs at once, and as fast as this in cm a second. */
function pushUp(pet: Pet, up: number): void {
  pet.hip.vy += up;
  pet.chest.vy += up;
}

/** Straight up in the air. Only then it looks who that was. */
const startle: Act = (pet, action, want) => {
  const { t } = action;
  if (!pet.mate) return true;
  if (!action.isDone) {
    action.isDone = true;
    pushUp(pet, 135);
    pet.fluff.at = 1.8;
    puff(pet, "!?");
  }
  Object.assign(want, { eyes: 1.3, ears: 1 - during(t, 1, 1.8), pose: t < 1 ? "crouch" : "stand" });
  if (t > 0.45) turnTo(pet, pet.mate, want);
  return t > 1.9;
};

export const TOGETHER = { waitFor, meetUp, nuzzle, lickFriend, holdOut, chaseFriend, tagAlong, tag, duck, boo, startle };
