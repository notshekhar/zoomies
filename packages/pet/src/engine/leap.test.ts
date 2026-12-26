import { expect, test } from "bun:test";

import { ANIMALS } from "./animals";
import { newPet } from "./newPet";
import { STEP } from "./skeleton";
import { stepPet } from "./step";
import type { World } from "./surfaces";

const [SCREEN, DOCK, WINDOW] = [{ id: "screen", from: 0, to: 890, y: 0 }, { id: "dock", from: 263, to: 625, y: 32 }, { id: "window:7", from: 300, to: 700, y: 200 }];
const desk: World = { left: 0, right: 890, top: 560, depth: 0, surfaces: [SCREEN!, DOCK!, WINDOW!] };

/** Short legs or a push from the wrong side once left it hanging a hair over the floor for good, in the middle of landing. */
test.each(ANIMALS.map(({ id }) => id))("%s gets to the end of every jump", (kind) => {
  for (const seed of [1, 2, 3]) {
    const pet = newPet({ kind, x: 444, floor: DOCK!.y, seed, wool: { x: 480 } });
    let longest = 0;
    for (let i = 0; i < 100 / STEP; i++) {
      stepPet(pet, desk);
      if (pet.plan[0]?.do === "jump") longest = Math.max(longest, pet.plan[0].t);
    }
    expect(longest).toBeLessThan(5);
  }
});
