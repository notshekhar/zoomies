/**
 * Starts a packaged Zoomies, with a home of its own, and waits until there is
 * an animal on the screen. A build that cannot show one is not released.
 *
 *     bun smoke.ts <the program> [seconds to go on for]
 */
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const [program, goesOn = "0"] = process.argv.slice(2);
if (!program) throw new Error("which program?");

const PORT = 47_611;
const GIVES_UP_AFTER = 60_000;
const LOOKS_EVERY = 500;

/** Something is painted where a pet should be. */
const HAS_PET = `[...document.querySelectorAll("canvas.pet")].some((canvas) => {
  const { width, height } = canvas;
  return width > 0 && canvas.getContext("2d").getImageData(0, 0, width, height).data.some((value) => value > 0);
})`;

interface Page {
  readonly url: string;
  readonly webSocketDebuggerUrl: string;
}

async function evaluate({ webSocketDebuggerUrl }: Page, expression: string): Promise<unknown> {
  const socket = new WebSocket(webSocketDebuggerUrl);
  try {
    await new Promise((resolve, reject) => Object.assign(socket, { onopen: resolve, onerror: reject }));
    const answer = new Promise<string>((resolve) => (socket.onmessage = ({ data }) => resolve(String(data))));
    socket.send(JSON.stringify({ id: 1, method: "Runtime.evaluate", params: { expression, returnByValue: true } }));
    return JSON.parse(await answer).result?.result?.value;
  } finally {
    socket.close();
  }
}

/** False for as long as the app is still starting. */
async function hasPet(): Promise<boolean> {
  try {
    const pages = (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()) as Page[];
    const page = pages.find(({ url }) => url.endsWith("pet.html"));
    return page !== undefined && (await evaluate(page, HAS_PET)) === true;
  } catch {
    return false;
  }
}

async function waitForPet(): Promise<boolean> {
  for (const end = Date.now() + GIVES_UP_AFTER; Date.now() < end; await Bun.sleep(LOOKS_EVERY)) {
    if (await hasPet()) return true;
  }
  return false;
}

const home = await mkdtemp(join(tmpdir(), "zoomies-smoke-"));
const app = Bun.spawn([program, `--remote-debugging-port=${PORT}`], { env: { ...process.env, ZOOMIES_HOME: home }, stdout: "inherit", stderr: "inherit" });
const isThere = await waitForPet();
console.log(isThere ? "✓ there is an animal on the screen" : "✗ no animal came");
if (isThere) await Bun.sleep(Number(goesOn) * 1000);
app.kill();
await app.exited;
// Windows lets go of an app's files a moment after it is gone.
await rm(home, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
process.exit(isThere ? 0 : 1);
