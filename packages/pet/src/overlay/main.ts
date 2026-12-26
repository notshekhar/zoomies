/// <reference path="./css.d.ts" />
/** The page in the pet's window (shell/window.ts): lets the pet live, draws it, and carries news between it and the shell. */
import "./overlay.css";

import type { PetBridge, PetMessage, PetSettings } from "../protocol";
import type { Pet } from "../engine/pet";
import { Bubble } from "./bubble";
import { PetLife } from "./life";
import { Lines } from "./lines";
import { Stage } from "./stage";
import { Touch } from "./touch";

/** Milliseconds between two frames: when it moves, when it only breathes, and when it sleeps. Screens can do 120 a second; a pet need not. */
const FRAME = { moving: 16, resting: 33, asleep: 100 } as const;

/** Eyes this far closed are asleep, not in the middle of a blink that is soon over. */
const CLOSED = 0.05;

function paceOf(pet: Pet): keyof typeof FRAME {
  const isStill = !pet.hold && !pet.loose && !pet.inAir && !pet.spell && !pet.butterfly && pet.flop.at < 0.02 && pet.curl.at < 0.02 && pet.wool.still > 0.5 && Math.hypot(pet.vx, pet.vz) < 1;
  if (!isStill || pet.puffs.some(({ says }) => says !== "z")) return "moving";
  if (pet.plan[0]?.do === "follow" ? pet.point.still < 2 : pet.plan[0]?.do !== "rest") return "moving";
  return pet.eyes.at < CLOSED && pet.wag.at < CLOSED ? "asleep" : "resting";
}

class PetPage {
  readonly #shell: PetBridge;
  readonly #stage = new Stage(document.body);
  readonly #lines = new Lines();
  readonly #bubble = new Bubble(this.#lines);
  readonly #touch: Touch;
  #settings: PetSettings | null = null;
  #life: PetLife | null = null;
  #width = 0;
  #drawnAt = 0;
  #frame: ReturnType<typeof setTimeout> | undefined;
  readonly #zoomFactor: () => number;
  #zoom = 1;

  constructor(shell: PetBridge, zoomFactor: () => number) {
    this.#shell = shell;
    this.#zoomFactor = zoomFactor;
    this.#touch = new Touch({ life: () => this.#life, shell, isOnBubble: (at) => this.#bubble.isAt(at), onClick: (pet) => this.#click(pet) });
    window.addEventListener("pointerdown", ({ pointerId }) => {
      // A hard throw ends anywhere on the screen, and the page still has to hear of it.
      document.documentElement.setPointerCapture(pointerId);
      this.#touch.down();
    });
    for (const end of ["pointerup", "pointercancel"] as const) window.addEventListener(end, () => this.#touch.up());
    window.addEventListener("contextmenu", (event) => event.preventDefault());
    window.addEventListener("resize", () => this.#undoZoom());
    this.#undoZoom();
  }

  start(): void {
    this.#shell.onMessage((message) => this.#hear(message));
    void this.#shell.ready();
    this.#run();
  }

  #run(): void {
    this.#stop();
    this.#drawnAt = performance.now();
    this.#next(0);
  }

  #stop(): void {
    clearTimeout(this.#frame);
    this.#frame = undefined;
  }

  /** The wait is a timer's, not the screen's: asking the screen for frames that are then left out costs nearly as much as drawing them. */
  #next(wait: number): void {
    this.#frame = setTimeout(() => {
      const now = performance.now();
      this.#show(now);
      const every = this.#life && !this.#life.surprise ? Math.min(...this.#life.pets.map((pet) => FRAME[paceOf(pet)])) : this.#life ? FRAME.moving : FRAME.resting;
      this.#next(Math.max(1, every - (performance.now() - now)));
    }, wait);
  }

  #undoZoom(): void {
    this.#zoom = this.#zoomFactor();
    document.documentElement.style.zoom = String(1 / this.#zoom);
  }

  #hear(message: PetMessage): void {
    switch (message.kind) {
      case "settings":
        this.#settings = message.settings;
        this.#life = this.#life?.become(message.settings) ?? null;
        // The mouse may lie still, and a pet that begins to follow it comes running at once.
        return this.#touch.moveAgain();
      case "room":
        return this.#enter(message.room);
      case "pointer":
        return this.#touch.move([message.x, message.y]);
      case "tap":
        return this.#touch.tap(message.button);
      case "wheel":
        return this.#touch.wheel(message.by);
      case "threads":
        this.#lines.tellThreads(message.threads);
        return this.#life?.tell({ kind: "mood", mood: message.threads.mood });
      case "news":
        this.#lines.tellNews(message.news, performance.now());
        return this.#life?.tell({ kind: "news", news: message.news.news });
      case "surprise":
        return this.#life?.surpriseThem(message.name);
      case "rest":
        return message.isResting ? this.#stop() : this.#run();
    }
  }

  #enter(room: Extract<PetMessage, { kind: "room" }>["room"]): void {
    if (!this.#settings) return;
    this.#width = room.width;
    this.#life = this.#life?.enter(room) ?? new PetLife(room, this.#settings, Date.now() % 1e6);
  }

  #click(pet: Pet | null): void {
    // Only the first one has something to tell. The others are just glad that you are there.
    const sessionId = !pet || pet === this.#life?.pet ? this.#bubble.sessionId : null;
    if (!sessionId) return this.#life?.tell({ kind: "stroke", far: 50 }, pet ?? undefined);
    this.#lines.hush();
    void this.#shell.openThread?.(sessionId);
  }

  #show(now: number): void {
    const life = this.#life;
    if (!life) return;
    life.tellHour(new Date().getHours());
    life.advance((now - this.#drawnAt) / 1000);
    this.#drawnAt = now;
    this.#stage.draw(life, devicePixelRatio / this.#zoom, this.#settings?.showsSkeleton ?? false);
    this.#bubble.update(life, this.#width, this.#touch.isOverPet);
    // It may have walked under a pointer that stands still, or away from it.
    this.#touch.look();
  }
}

/** `zoomFactor`: how much the app zooms its pages. This one is as large as the screen, and undoes it. */
export const startPetPage = (shell: PetBridge, zoomFactor: () => number = () => 1): void => new PetPage(shell, zoomFactor).start();
