/** The radio's keys. While a horror film is on, it is dark on the whole page. */
import { find, press } from "../find";
import type { Pets } from "../pets/pets";
import { Radio } from "../sound/radio";
import { TRACK_NAMES, type TrackName } from "../sound/tracks";

export function wireRadio(pets: Pets): void {
  const box = find(".radio");
  const keys = TRACK_NAMES.map((name) => ({ name, key: find(`[data-track="${name}"]`) }));
  const radio = new Radio((heard) => {
    const { left, width, top } = box.getBoundingClientRect();
    pets.hear({ ...heard, x: left + width / 2, y: top });
  });
  let playing: TrackName | null = null;
  const turnTo = (name: TrackName | null): void => {
    playing = name;
    if (name) {
      pets.wake();
      radio.play(name);
    } else radio.stop();
    for (const one of keys) press(one.key, one.name === name);
    document.documentElement.dataset.playing = name ?? "";
  };
  for (const { name, key } of keys) key.addEventListener("click", () => turnTo(playing === name ? null : name));
  // Nobody wants to look for the tab that plays.
  document.addEventListener("visibilitychange", () => document.hidden && playing && turnTo(null));
}
