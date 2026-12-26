/** Draws whatever happens to the pets, in cm. */
import type { Surprise } from "../../engine/surprises";
import type { Camera } from "../camera";
import { ballBox, drawBall } from "./ball";
import { balloonBox, drawBalloon } from "./balloon";
import { cloudBox, drawCloud } from "./cloud";
import { drawDot, dotBox } from "./dot";
import { drawTornado, tornadoBox } from "./tornado";
import { drawTreat, treatBox } from "./treat";
import { drawUfo, ufoBox } from "./ufo";

/** Behind the pets, or in front of them. */
export type Layer = "behind" | "before";

/** The part of the glass it takes up. */
export interface GlassBox {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

export function surpriseBox(surprise: Surprise, camera: Camera): GlassBox {
  switch (surprise.name) {
    case "tornado": return tornadoBox(surprise, camera);
    case "treat": return treatBox(surprise, camera);
    case "dot": return dotBox(surprise, camera);
    case "ufo": return ufoBox(surprise, camera);
    case "ball": return ballBox(surprise, camera);
    case "balloon": return balloonBox(surprise, camera);
    case "cloud": return cloudBox(surprise, camera);
  }
}

export function drawSurprise(ink: CanvasRenderingContext2D, surprise: Surprise, camera: Camera, layer: Layer): void {
  // These three have the pets in the middle of them. The others are all in front.
  switch (surprise.name) {
    case "tornado": return drawTornado(ink, surprise, camera, layer);
    case "ufo": return drawUfo(ink, surprise, camera, layer);
    case "cloud": return drawCloud(ink, surprise, camera, layer);
  }
  if (layer === "behind") return;
  switch (surprise.name) {
    case "treat": return drawTreat(ink, surprise, camera);
    case "dot": return drawDot(ink, surprise, camera);
    case "ball": return drawBall(ink, surprise, camera);
    case "balloon": return drawBalloon(ink, surprise, camera);
  }
}
