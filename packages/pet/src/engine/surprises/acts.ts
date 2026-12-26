/** What a pet does about a surprise. `pet.goal` is where it wants to be for it, and what it looks at. */
import { type Act, isTurned, paceFor, speak } from "../actions";
import { bodyOf } from "../animals";
import { facing, nearPaw, puff } from "../expressions";
import { homeOf } from "../frame";
import { PACE } from "../gaits";
import type { Goal, Pet, Want } from "../pet";
import { type Vec, add } from "../vectors";

const lookAt = ({ look: [x, y, z] }: Goal): Want["look"] => ({ x, y, z });
const faceIt = (pet: Pet, { look: [x] }: Goal): void => { pet.yawGoal = facing(x - pet.x || 1); };

/** Runs there, and is on its toes when it is. */
const goForIt: Act = (pet, _action, want) => {
  const { goal } = pet;
  if (!goal) return true;
  want.look = lookAt(goal);
  want.eyes = 1.2;
  const far = goal.x - pet.x;
  if (Math.abs(far) < 4) {
    faceIt(pet, goal);
    want.pose = "crouch";
    want.wiggle = Math.sin(pet.step * 0.07) * 0.8;
    return false;
  }
  pet.yawGoal = facing(far);
  if (isTurned(pet)) want.speed = paceFor(Math.abs(far), PACE.run);
  want.pose = Math.abs(pet.vx) > 70 ? "run" : "stand";
  return false;
};

/** Seconds between two growls. */
const GROWLS_EVERY = 1.5;

/** Has it in its teeth, digs in and pulls. Whoever is stronger just now walks backwards, and the other one is dragged along. */
const tug: Act = (pet, action, want) => {
  const { goal } = pet;
  if (!goal) return true;
  faceIt(pet, goal);
  const way = Math.sign(Math.cos(pet.yawGoal));
  Object.assign(want, { pose: "crouch", look: lookAt(goal), eyes: 0.7, ears: 0.8, nod: -0.1, shake: Math.sin(action.t * 21) * 0.16, lean: Math.sin(action.t * 5) * 0.6, speed: (goal.x - pet.x) * 9 * way });
  if (action.t > (action.next ?? 0.4)) {
    action.next = action.t + GROWLS_EVERY;
    puff(pet, "grrr");
  }
  return false;
};

/** Head down, and chews. */
const munch: Act = (pet, action, want) => {
  const { goal } = pet;
  if (!goal) return true;
  faceIt(pet, goal);
  const chew = Math.sin(action.t * 13);
  Object.assign(want, { pose: "crouch", look: lookAt(goal), eyes: 0.35, isHappy: true, nod: -0.34 + chew * 0.05, mouth: Math.max(0, chew) * 0.4 });
  if (action.t > (action.next ?? 0.5)) {
    action.next = action.t + 1.7;
    puff(pet, "nom");
  }
  return false;
};

/** Sits there and watches every bite, with a paw up. */
const beg: Act = (pet, action, want) => {
  const { goal } = pet;
  if (!goal) return true;
  faceIt(pet, goal);
  Object.assign(want, { pose: "sit", look: lookAt(goal), eyes: 1.25, tilt: Math.sin(action.t * 1.6) * 0.24 });
  if (action.t > 1 && action.t % 2.6 < 1.3) want.paws = [{ leg: nearPaw(pet), quick: 0.07, to: add(homeOf(pet, nearPaw(pet)), [Math.sign(goal.look[0] - pet.x) * 3, 6 + Math.sin(action.t * 9), 0]) }];
  if (action.t > 1.4) speak(pet, action, want, bodyOf(pet).voice);
  return false;
};

/** Both eyes on it, and then a paw. */
const swat: Act = (pet, action, want) => {
  const { goal } = pet;
  if (!goal) return true;
  faceIt(pet, goal);
  want.pose = "crouch";
  want.look = lookAt(goal);
  want.eyes = 1.25;
  const spot: Vec = [goal.look[0], goal.look[1], goal.look[2]];
  if (action.t > 0.25 && action.t < 0.6) want.paws = [{ leg: nearPaw(pet), quick: 0.05, to: spot }];
  return action.t > 0.85;
};

/** Cannot believe what it sees up there. */
const stare: Act = (pet, action, want) => {
  const { goal } = pet;
  if (!goal) return true;
  faceIt(pet, goal);
  Object.assign(want, { pose: action.t > 1.6 ? "sit" : "crouch", look: lookAt(goal), eyes: 1.35, ears: action.t > 1.6 ? 0 : 0.6, mouth: action.t % 4 > 3 ? 0.3 : 0 });
  return false;
};

/** Wet through, and it has stopped running. */
const drip: Act = (_pet, action, want) => {
  Object.assign(want, { pose: "sit", ears: 1, eyes: 0.45, nod: -0.3, tilt: Math.sin(action.t * 0.9) * 0.08, shake: action.t % 2.4 < 0.5 ? Math.sin(action.t * 30) * 0.12 : 0 });
  return false;
};

/** From its nose to its behind, and it all flies off. */
const shakeOff: Act = (pet, action, want) => {
  const { t } = action;
  const hard = Math.sin(Math.min(1, t / 1.3) * Math.PI);
  Object.assign(want, { eyes: 0, ears: 0.5, shake: Math.sin(t * 44) * 0.5 * hard, wiggle: Math.sin(t * 44 - 1.4) * 1.8 * hard, lean: Math.sin(t * 44 - 0.7) * 1.2 * hard });
  if (!action.isDone && t > 0.4) {
    action.isDone = true;
    puff(pet, "brrr");
  }
  return t > 1.5;
};

export const SURPRISED = { goForIt, tug, munch, beg, swat, stare, drip, shakeOff };
