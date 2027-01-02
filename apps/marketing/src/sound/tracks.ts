/** What the radio plays, and what the pets are told it is. In the app they find that out by listening. */
import type { PetSound } from "pet-engine";
import type { Band } from "./band";

type Tune = NonNullable<PetSound["tune"]>;

export const TRACK_NAMES = ["song", "lullaby", "horror"] as const;
export type TrackName = (typeof TRACK_NAMES)[number];

export interface Track {
  readonly what: PetSound["what"];
  readonly tune: Tune | null;
  readonly beatsPerMinute: number;
  readonly stepsPerBeat: number;
  /** Plays step number `step` since it began, at a time of the band's clock. */
  readonly play: (band: Band, step: number, at: number) => void;
}

/** The same one over and over: `list` is never empty. */
const inTurn = <T>(list: readonly T[], i: number): T => list[i % list.length]!;

/** Semitones from A 440. Four bars, sixteen steps each. */
const SONG = {
  roots: [-36, -40, -33, -38],
  chords: [[0, 3, 7], [-4, 0, 3], [3, 7, 10], [-2, 2, 5]],
  riff: [0, 2, 1, 2, 0, 1, 2, 1],
} as const;

function playSong(band: Band, step: number, at: number): void {
  const [bar, beat] = [Math.floor(step / 16), step % 16];
  const [root, chord] = [inTurn(SONG.roots, bar), inTurn(SONG.chords, bar)];
  if (beat % 4 === 0) band.kick(at);
  if (beat % 4 === 2) band.hat(at);
  if (beat % 8 === 4) band.clap(at);
  if (beat % 4 !== 0 && beat % 2 === 0) band.tone({ wave: "sawtooth", note: root, at, lasts: 0.16, loud: 0.3, dulled: 700 });
  // The melody waits for four bars.
  if (bar % 8 >= 4 || beat % 2 === 0) band.tone({ wave: "square", note: chord[inTurn(SONG.riff, step)]!, at, lasts: 0.14, loud: 0.07, dulled: 2600 });
  if (beat === 0 || beat === 6 || beat === 11) for (const note of chord) band.tone({ wave: "triangle", note: note - 12, at, lasts: 0.3, loud: 0.1 });
}

/** A music box in three four time: one low note, two that answer, and a melody over them. */
const LULLABY = {
  low: [-21, -24, -28, -26],
  answers: [[-9, -5], [-12, -9], [-16, -12], [-14, -10]],
  melody: [7, null, 3, 2, null, 3, 0, null, null, -2, null, 2, 7, null, 10, 8, null, 3, 5, null, 3, 2, null, null],
} as const;

const musicBox = (band: Band, note: number, at: number, loud: number): void => {
  band.tone({ wave: "sine", note, at, lasts: 1.6, loud });
  band.tone({ wave: "sine", note: note + 24, at, lasts: 0.5, loud: loud * 0.25 });
};

function playLullaby(band: Band, step: number, at: number): void {
  const [bar, beat] = [Math.floor(step / 3), step % 3];
  const melody = inTurn<number | null>(LULLABY.melody, step);
  if (beat === 0) musicBox(band, inTurn(LULLABY.low, bar), at, 0.2);
  else musicBox(band, inTurn(LULLABY.answers, bar)[beat - 1]!, at, 0.09);
  if (melody !== null) musicBox(band, melody + 12, at, 0.2);
}

/** A low hum that beats against itself, a heart, and violins a half tone apart. */
function playHorror(band: Band, step: number, at: number): void {
  if (step % 8 === 0) for (const note of [-48, -47.6, -41.9]) band.tone({ wave: "sawtooth", note, at, lasts: 5, swells: 1.5, loud: 0.16, dulled: 240 });
  if (step % 4 === 0) band.kick(at, 0.5);
  if (step % 4 === 1) band.kick(at, 0.3);
  if (step % 16 === 10) for (const note of [14, 15, 20.5]) band.tone({ wave: "sawtooth", note, at, lasts: 1.2, swells: 2.2, loud: 0.05, dulled: 3200 });
}

export const TRACKS: Readonly<Record<TrackName, Track>> = {
  song: { what: "music", tune: { energy: 0.85, style: "club" }, beatsPerMinute: 120, stepsPerBeat: 4, play: playSong },
  lullaby: { what: "calmMusic", tune: { energy: 0.12, style: "soft" }, beatsPerMinute: 84, stepsPerBeat: 1, play: playLullaby },
  horror: { what: "horror", tune: null, beatsPerMinute: 66, stepsPerBeat: 2, play: playHorror },
};
