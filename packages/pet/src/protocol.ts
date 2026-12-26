/** What a pet's app (shell/) and its page (overlay/) say to each other. Everything is in points from the page's top left. */
import type { PetKind } from "./engine/animals";
import type { SurpriseName } from "./engine/surprises";

export const PET_SIZES = ["small", "medium", "large"] as const;

export interface PetSettings {
  readonly on: boolean;
  readonly kind: PetKind;
  /** Others on the screen with it (choosing.ts). */
  readonly friends: readonly PetKind[];
  readonly size: (typeof PET_SIZES)[number];
  readonly followsCursor: boolean;
  /** Draws its bones too: for whoever works on it. A released app never does. */
  readonly showsSkeleton: boolean;
}

/** Something to stand on. */
export interface PetSurface {
  readonly id: string;
  readonly from: number;
  readonly to: number;
  readonly top: number;
}

export interface PetRoom {
  readonly width: number;
  readonly height: number;
  readonly surfaces: readonly PetSurface[];
}

/** What the person's threads are doing. Only oren has any. */
export interface PetThreads {
  readonly mood: "idle" | "working" | "needsYou";
  /** The threads that is about, the latest one last. */
  readonly sessionIds: readonly string[];
  /** The latest one's. */
  readonly title: string;
}

export interface PetNews {
  readonly news: "done" | "failed";
  readonly sessionId: string;
  readonly title: string;
}

export type PetMessage =
  | { readonly kind: "settings"; readonly settings: PetSettings }
  | { readonly kind: "room"; readonly room: PetRoom }
  | { readonly kind: "pointer"; readonly x: number; readonly y: number }
  /** A mouse button went down anywhere: 0 left, 1 right, 2 middle. */
  | { readonly kind: "tap"; readonly button: number }
  /** The wheel was turned anywhere, by this many points. */
  | { readonly kind: "wheel"; readonly by: number }
  | { readonly kind: "threads"; readonly threads: PetThreads }
  | { readonly kind: "news"; readonly news: PetNews }
  /** The person wants something to happen: this, or anything. */
  | { readonly kind: "surprise"; readonly name?: SurpriseName }
  /** Nobody can see it: the screen is locked or the computer sleeps. */
  | { readonly kind: "rest"; readonly isResting: boolean };

/** What the pages of a pet's app can ask of it (shell/bridge.ts). */
export interface PetBridge {
  /** The app runs from source: whoever works on the pet can see its bones. */
  readonly isDevBuild: boolean;
  /** Null where a computer cannot have one. */
  settings(): Promise<PetSettings | null>;
  save(changes: Partial<PetSettings>): Promise<PetSettings>;
  onSettings(listener: (settings: PetSettings) => void): () => void;
  /** Lets something happen to them now. */
  surprise(): Promise<void>;
  /** For the pet's own page, once it listens. */
  ready(): Promise<void>;
  onMessage(listener: (message: PetMessage) => void): () => void;
  /** Clicks go to the pet's window; otherwise they go to what is behind it. */
  catchMouse(on: boolean): Promise<void>;
  /** Where there are threads. */
  openThread?(sessionId: string): Promise<void>;
}
