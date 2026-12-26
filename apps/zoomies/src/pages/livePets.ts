/** The chosen animals, alive on a shelf of the settings page: the same simulation as on the screen, in a small room. */
import { PetLife } from "@oren/pet/overlay/life";
import { Stage } from "@oren/pet/overlay/stage";
import type { PetRoom, PetSettings } from "@oren/pet/protocol";

/** Large enough to see their faces, whatever size they are on the screen; and here there is nothing to follow. */
const inHere = ({ kind, friends, showsSkeleton }: PetSettings): PetSettings => ({ on: true, kind, friends, size: "large", followsCursor: false, showsSkeleton });

export class LivePets {
  readonly #stage: Stage;
  #life: PetLife;
  #settings: PetSettings;
  #drawnAt = performance.now();

  constructor(home: HTMLElement, settings: PetSettings) {
    const { clientWidth: width, clientHeight: height } = home;
    const room: PetRoom = { width, height, surfaces: [{ id: "screen", from: 0, to: width, top: height }] };
    this.#stage = new Stage(home);
    this.#settings = inHere(settings);
    this.#life = new PetLife(room, this.#settings, Date.now() % 1e6);
    this.#next();
  }

  become(settings: PetSettings): void {
    this.#settings = inHere(settings);
    this.#life = this.#life.become(this.#settings);
  }

  /** The browser stops asking for frames while nobody sees the window. */
  #next(): void {
    requestAnimationFrame((now) => {
      this.#life.advance(Math.max(0, now - this.#drawnAt) / 1000);
      this.#drawnAt = now;
      this.#stage.draw(this.#life, devicePixelRatio, this.#settings.showsSkeleton);
      this.#next();
    });
  }
}
