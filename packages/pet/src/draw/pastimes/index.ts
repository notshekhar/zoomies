/** The things pets have with them for a hobby. All are drawn as if the pet looked to the right, in cm from where they stand on the floor. */
import { PROP_COMES, PROP_LEAVES, type PastimeName, type Prop } from "../../engine/pastimes";
import { DECK } from "../../engine/pastimes/outdoors";
import type { Pet } from "../../engine/pet";
import { nearPaw } from "../../engine/expressions";
import { CHEST, HEAD, LEG } from "../../engine/skeleton";
import { type Vec, during } from "../../engine/vectors";
import { type Camera, look } from "../camera";
import type { Parts } from "../sticker";
import { sticker } from "../sticker";
import { BOOK, COFFEE, GUITAR, PAINTING, PLANT } from "./indoors";
import { CAMPFIRE, FISHING, SKATEBOARD, SUNBATHE, TELESCOPE } from "./outdoors";

type Point = readonly [x: number, y: number];

/** What a drawing knows of the moment. */
export interface Moment {
  readonly ink: CanvasRenderingContext2D;
  readonly prop: Prop;
  readonly t: number;
  /** The paw you see, the other one, and more of the pet. */
  readonly paw: Point;
  readonly farPaw: Point;
  readonly head: Point;
  readonly chest: Point;
}

export interface Drawing {
  /** Behind the pet, and in front of it. */
  readonly behind?: (parts: Parts, moment: Moment) => void;
  readonly before?: (parts: Parts, moment: Moment) => void;
}

const DRAWINGS: Record<PastimeName, Drawing> = {
  skateboard: SKATEBOARD, fishing: FISHING, campfire: CAMPFIRE, telescope: TELESCOPE, sunbathe: SUNBATHE,
  guitar: GUITAR, book: BOOK, plant: PLANT, painting: PAINTING, coffee: COFFEE,
};

function momentOf(ink: CanvasRenderingContext2D, pet: Pet, prop: Prop, camera: Camera): Moment {
  const [x, y] = look(camera, [prop.x, prop.floor, prop.z]);
  const from = (joint: Vec): Point => {
    const [px, py] = look(camera, joint);
    return [(px - x) * prop.way, py - y];
  };
  const pawOf = (leg: number): Point => from(pet.joints[LEG[leg]!.first + 3]!);
  const near = nearPaw(pet);
  return { ink, prop, t: prop.t, paw: pawOf(near), farPaw: pawOf(1 - near), head: from(pet.joints[HEAD]!), chest: from(pet.joints[CHEST]!) };
}

/** Draws the pet, and what it has with it. */
export function withProp(ink: CanvasRenderingContext2D, pet: Pet, camera: Camera, drawIt: () => void): void {
  const { prop } = pet;
  if (!prop) return drawIt();
  const moment = momentOf(ink, pet, prop, camera);
  const [x, y] = look(camera, [prop.x, prop.floor, prop.z]);
  const comes = during(prop.t, 0, PROP_COMES * 0.7) * (1 + Math.sin(during(prop.t, PROP_COMES * 0.4, PROP_COMES * 1.6) * Math.PI) * 0.12);
  const size = comes * (1 - during(prop.leaving, 0, PROP_LEAVES));
  const place = (draw: Drawing["behind"]): void => {
    if (!draw || size < 0.02) return;
    ink.save();
    ink.translate(x, y);
    ink.scale(prop.way * size, size);
    sticker(ink, (parts) => draw(parts, moment));
    ink.restore();
  };
  const { behind, before } = DRAWINGS[prop.kind];
  place(behind);
  ink.save();
  if (prop.kind === "skateboard") ink.translate(0, -DECK * Math.min(1, size));
  drawIt();
  ink.restore();
  place(before);
}
