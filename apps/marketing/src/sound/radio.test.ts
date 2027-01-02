import { expect, test } from "bun:test";
import type { Band } from "./band";
import { heardOf } from "./radio";
import { TRACKS, TRACK_NAMES } from "./tracks";

/** Counts what it is asked to play. */
function countingBand(): { band: Band; counted: { kicks: number[]; notes: number } } {
  const counted = { kicks: [] as number[], notes: 0 };
  const band = { kick: (at: number) => counted.kicks.push(at), tone: () => counted.notes++, hat: () => {}, clap: () => {} };
  return { band: band as unknown as Band, counted };
}

test("the beat the pets are told is the one that is played", () => {
  const { song } = TRACKS;
  const { band, counted } = countingBand();
  const perStep = 60 / song.beatsPerMinute / song.stepsPerBeat;
  for (let step = 0; step < 64; step++) song.play(band, step, step * perStep);
  const since = 3.1;
  const { beat } = heardOf(song, since);
  const next = counted.kicks.find((at) => at > since)!;
  expect(since + beat!.next).toBeCloseTo(next, 6);
  expect(beat!.every).toBeCloseTo(counted.kicks[1]! - counted.kicks[0]!, 6);
});

test("a horror film is nothing to dance to", () => {
  expect(heardOf(TRACKS.horror, 5)).toEqual({ what: "horror", tune: null, beat: null });
});

test("no track falls silent, however long it plays", () => {
  for (const name of TRACK_NAMES) {
    const { band, counted } = countingBand();
    for (let step = 5000; step < 5016; step++) TRACKS[name].play(band, step, 0);
    expect(counted.notes).toBeGreaterThan(0);
  }
});
