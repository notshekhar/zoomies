/** Settings in a JSON file of their own. */
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

import type { Keep } from "@oren/pet/shell/settings";

export class SettingsFile implements Keep {
  readonly #path: string;
  readonly #values: Record<string, unknown>;
  /** Nothing has ever been kept in it. */
  readonly isNew: boolean;

  constructor(path: string) {
    this.#path = path;
    const values = read(path);
    this.isNew = values === null;
    this.#values = values ?? {};
    if (this.isNew) this.#write();
  }

  get(key: string): unknown {
    return this.#values[key];
  }

  set(key: string, value: unknown): void {
    this.#values[key] = value;
    this.#write();
  }

  /** In one go: a computer that stops halfway leaves the old file, not half of the new one. */
  #write(): void {
    mkdirSync(dirname(this.#path), { recursive: true });
    const draft = `${this.#path}.draft`;
    writeFileSync(draft, `${JSON.stringify(this.#values, null, 2)}\n`);
    renameSync(draft, this.#path);
  }
}

/** Null when there is none. One that cannot be understood counts as empty: a pet with its usual settings is better than none. */
function read(path: string): Record<string, unknown> | null {
  let text: string;
  try {
    text = readFileSync(path, "utf8");
  } catch {
    return null;
  }
  try {
    const values: unknown = JSON.parse(text);
    return typeof values === "object" && values !== null && !Array.isArray(values) ? (values as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}
