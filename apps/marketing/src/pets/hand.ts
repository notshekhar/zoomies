/** The visitor's pointer: on a pet it is a hand, and everywhere else the page works as it always does. */
import { Touch, type TouchDeps } from "pet-engine";

export function newHand(life: TouchDeps["life"]): Touch {
  return new Touch({
    life,
    catchMouse: () => {},
    showCursor: (cursor) => {
      document.documentElement.dataset.hand = cursor;
    },
    isOnExtra: () => false,
    onClick: (pet) => pet && life()?.tell({ kind: "stroke", far: 50 }, pet),
    onUnlock: () => {},
  });
}

/** Everything the visitor does with the page that its pets feel. */
export function followVisitor(hand: Touch): void {
  followPointer(hand);
  followScrolling(hand);
}

/** Whoever follows the pointer rolls up and turns with the page. The page itself is asked, for a finger or a key scrolls it without a wheel. */
function followScrolling(hand: Touch): void {
  let wasAt = window.scrollY;
  window.addEventListener("scroll", () => {
    hand.wheel(window.scrollY - wasAt);
    wasAt = window.scrollY;
  }, { passive: true });
}

/** Presses that land on a pet are for the pet, and nothing under it hears of them. Whoever follows the pointer pats where the others land. */
function followPointer(hand: Touch): void {
  const isCapture = { capture: true, passive: false } as const;
  let isForPet = false;
  const keep = (event: Event): void => {
    // A click without a press comes from the keyboard.
    const isPressed = !(event instanceof MouseEvent && event.type === "click" && event.detail === 0);
    if (!isForPet || !isPressed) return;
    event.preventDefault();
    event.stopPropagation();
  };
  window.addEventListener("pointermove", ({ clientX, clientY }) => hand.move([clientX, clientY]));
  window.addEventListener("pointerdown", (event) => {
    hand.move([event.clientX, event.clientY]);
    hand.tap(event.button);
    if (event.button !== 0) return;
    hand.down();
    isForPet = hand.isPressing;
    keep(event);
  }, isCapture);
  // Without these a finger would scroll the page, a mouse would mark its words, and a link below would open.
  for (const name of ["touchstart", "mousedown", "click"]) window.addEventListener(name, keep, isCapture);
  for (const name of ["pointerup", "pointercancel"]) window.addEventListener(name, () => hand.up());
}
