/** The pets on this page: the app's own engine, with the page's panels in place of windows. */
import { type LifeOptions, Pacing, type PetKind, PetLife, type PetRoom, type PetSound, type PetSurface, Stage, type SurpriseName } from "pet-engine";
import type { Company } from "./company";
import { followVisitor, newHand } from "./hand";
import { inSteps, type Ledges } from "./ledges";

/** `still`: they are a picture on the page and scroll with it, for people who asked their system for less motion. */
export type Presence = "moving" | "still" | "away";

/** From here on there is room for large ones. */
const WIDE_ENOUGH = 900;
/** More pixels than this to a point nobody sees on something that runs. */
const MOST_DENSE = 2;
/** Milliseconds between two that drop in when the page opens. */
const ARRIVE_EVERY = 320;
/** So long they live before a picture of them that stands still is taken, and in steps of this, in seconds. */
const BEFORE_PICTURE = { seconds: 6, step: 0.1 } as const;

export interface PetsDeps {
  readonly host: HTMLElement;
  readonly ledges: Ledges;
  readonly company: Company;
  /** What the visitor has drawn to stand on. */
  readonly drawn: () => readonly PetSurface[];
}

export class Pets {
  showsBones = false;
  onPresence: () => void = () => {};
  readonly #deps: PetsDeps;
  readonly #stage: Stage;
  readonly #pacing = new Pacing();
  readonly #hand = newHand(() => (this.#presence === "moving" ? this.#life : null));
  #life: PetLife;
  #room: PetRoom;
  #roomSeen = "";
  /** While they arrive they come down on this, and not at home. */
  #landing: string | null = "word-oomies";
  #here: readonly PetKind[];
  #follows = false;
  #presence: Presence;
  #shownAt = performance.now();
  /** How far down the page the picture of them was taken, when they stand still. */
  #pictureAt = 0;

  /** Throws where the browser cannot draw them (no WebGL 2). */
  constructor(deps: PetsDeps, presence: Presence) {
    this.#deps = deps;
    this.#presence = presence;
    this.#stage = new Stage(deps.host);
    this.#here = deps.company.kinds.slice(0, 1);
    this.#room = this.#roomNow();
    this.#life = new PetLife(this.#room, this.#options, Date.now() % 1e6);
    deps.company.onChange(({ kinds }) => {
      this.wake();
      this.#welcome(kinds);
    });
    followVisitor(this.#hand);
    if (presence === "still") this.#settle();
    else this.#arrive();
    requestAnimationFrame((now) => this.#next(now));
  }

  get presence(): Presence {
    return this.#presence;
  }

  set presence(presence: Presence) {
    this.#presence = presence;
    this.#deps.host.hidden = presence === "away";
    this.#placeHost();
    this.#hand.look();
    this.#pacing.hurry();
    this.onPresence();
  }

  /** Somebody wants something of them. */
  wake(): void {
    if (this.#presence !== "moving") this.presence = "moving";
  }

  get follows(): boolean {
    return this.#follows;
  }

  set follows(follows: boolean) {
    this.#follows = follows;
    this.#become();
    // The mouse may lie still, and they come to it at once.
    this.#hand.moveAgain();
  }

  surprise(name: SurpriseName): void {
    this.wake();
    this.#life.surpriseThem(name);
  }

  hear(sound: PetSound): void {
    this.#life.hear(sound);
  }

  redraw(): void {
    this.#pacing.hurry();
  }

  get #options(): LifeOptions {
    return { kinds: this.#here, size: window.innerWidth < WIDE_ENOUGH ? "medium" : "large", follows: this.#follows, inCage: false };
  }

  #become(): void {
    this.#life = this.#life.become(this.#options);
    this.#pacing.hurry();
  }

  #welcome(kinds: readonly PetKind[]): void {
    this.#here = kinds;
    this.#become();
  }

  /** The first one is there, and the others drop in one after another. */
  #arrive(): void {
    const timer = setInterval(() => {
      const { kinds } = this.#deps.company;
      if (this.#here.length < kinds.length) return this.#welcome(kinds.slice(0, this.#here.length + 1));
      clearInterval(timer);
      this.#landing = null;
    }, ARRIVE_EVERY);
  }

  #settle(): void {
    this.#welcome(this.#deps.company.kinds);
    for (let t = 0; t < BEFORE_PICTURE.seconds; t += BEFORE_PICTURE.step) this.#life.advance(BEFORE_PICTURE.step);
    this.#landing = null;
    this.#pictureAt = window.scrollY;
    this.#placeHost();
  }

  /** Over the window, or on the page like any picture. */
  #placeHost(): void {
    const { host } = this.#deps;
    const isStill = this.#presence === "still";
    host.classList.toggle("is-still", isStill);
    host.style.top = isStill ? `${this.#pictureAt}px` : "";
  }

  #roomNow(): PetRoom {
    const surfaces = this.#deps.ledges.surfaces(this.#deps.drawn());
    const landing = surfaces.find(({ id }) => id === this.#landing);
    const width = document.documentElement.clientWidth;
    // A phone's window grows and shrinks as its address bar comes and goes. Only another width is another room.
    const height = this.#room?.width === width ? Math.max(this.#room.height, window.innerHeight) : window.innerHeight;
    return { width, height, surfaces: landing ? surfaces.map((one) => ({ ...one, isHome: one === landing })) : surfaces };
  }

  /** The page was scrolled, or something on it has moved. */
  #lookRound(): void {
    if (this.#presence === "still" && window.scrollY !== this.#pictureAt) return;
    const room = this.#roomNow();
    const seen = JSON.stringify(room);
    if (seen === this.#roomSeen) return;
    this.#roomSeen = seen;
    for (const surfaces of inSteps(this.#room.surfaces, room.surfaces)) this.#life = this.#life.enter({ ...room, surfaces });
    this.#room = room;
    this.#become();
  }

  #next(now: number): void {
    if (this.#presence !== "away") this.#show(now);
    this.#shownAt = now;
    requestAnimationFrame((next) => this.#next(next));
  }

  #show(now: number): void {
    this.#lookRound();
    const life = this.#life;
    if (this.#presence === "moving") {
      life.tellHour(new Date().getHours());
      life.advance(Math.max(0, now - this.#shownAt) / 1000);
    }
    this.#stage.draw(life, Math.min(devicePixelRatio, MOST_DENSE), this.showsBones, this.#pacing.due(life, now));
    // One may have walked under a pointer that stands still, or away from it.
    this.#hand.look();
  }
}
