/** Plays one track at a time, and says every second what there is to hear. */
import type { PetSound } from "pet-engine";
import { Band } from "./band";
import { TRACKS, type Track, type TrackName } from "./tracks";

/** Steps are handed to the sound card this long before they are heard, because a page's own timers are late now and then. */
const AHEAD = 0.25;
const LOOKS_EVERY_MS = 80;
/** The engine forgets a sound that it hears nothing of for longer. */
const TELLS_EVERY = 1;
const VOLUME = 0.5;
const FADES = 0.08;

type Heard = Pick<PetSound, "what" | "beat" | "tune">;

/** What the pets are told `since` seconds after a track began. Nobody taps a paw to a horror film. */
export function heardOf({ what, tune, beatsPerMinute }: Track, since: number): Heard {
  const every = 60 / beatsPerMinute;
  return { what, tune, beat: what === "horror" ? null : { every, next: every - (since % every) } };
}

interface Playing {
  readonly track: Track;
  readonly band: Band;
  readonly out: GainNode;
  readonly began: number;
  step: number;
  told: number;
}

export class Radio {
  readonly #tell: (heard: Heard) => void;
  /** A browser lets a page make sounds only after a click, so there is none before. */
  #context: AudioContext | null = null;
  #playing: Playing | null = null;
  #timer: ReturnType<typeof setInterval> | undefined;

  constructor(tell: (heard: Heard) => void) {
    this.#tell = tell;
  }

  play(name: TrackName): void {
    this.stop();
    const context = (this.#context ??= new AudioContext());
    void context.resume();
    const out = context.createGain();
    out.gain.value = VOLUME;
    out.connect(context.destination);
    this.#playing = { track: TRACKS[name], band: new Band(context, out), out, began: context.currentTime + FADES, step: 0, told: -Infinity };
    this.#timer = setInterval(() => this.#goOn(context), LOOKS_EVERY_MS);
  }

  stop(): void {
    clearInterval(this.#timer);
    const { out } = this.#playing ?? {};
    this.#playing = null;
    if (!out || !this.#context) return;
    out.gain.setTargetAtTime(0, this.#context.currentTime, FADES / 3);
    setTimeout(() => out.disconnect(), FADES * 1000 * 4);
  }

  #goOn({ currentTime }: AudioContext): void {
    const playing = this.#playing;
    if (!playing) return;
    const { track, band, began } = playing;
    const every = 60 / track.beatsPerMinute / track.stepsPerBeat;
    for (let at = began + playing.step * every; at < currentTime + AHEAD; at += every) track.play(band, playing.step++, Math.max(at, currentTime));
    if (currentTime < began || currentTime - playing.told < TELLS_EVERY) return;
    playing.told = currentTime;
    this.#tell(heardOf(track, currentTime - began));
  }
}
