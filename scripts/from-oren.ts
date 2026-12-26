/**
 * The app is worked on in oren (github.com/notshekhar/oren). This brings its
 * folders over from a checkout beside this one. The animals themselves are in
 * neither: they are github.com/notshekhar/pet-engine.
 *
 *     bun scripts/from-oren.ts [../oren]
 */
import { $ } from "bun";
import { cp, mkdir, rm } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";

const here = resolve(import.meta.dir, "..");
const oren = resolve(process.argv[2] ?? join(here, "..", "oren"));
const FOLDERS = ["apps/zoomies", "packages/packaging"];

/** What git knows, or would add: no builds, no node_modules. */
const listed = await $`git ls-files --cached --others --exclude-standard -- ${FOLDERS}`.cwd(oren).text();
const files: string[] = [];
for (const file of listed.trim().split("\n")) if (await Bun.file(join(oren, file)).exists()) files.push(file);
if (!files.length) throw new Error(`there is no Zoomies in ${oren}`);

for (const folder of FOLDERS) {
    // What is gone there goes here too. What was installed or built stays.
    const old = await $`git ls-files --cached --others --exclude-standard -- ${folder}`.cwd(here).text();
    for (const file of old.trim().split("\n").filter(Boolean)) await rm(join(here, file), { force: true });
}
for (const file of files) {
    await mkdir(dirname(join(here, file)), { recursive: true });
    await cp(join(oren, file), join(here, file));
}
console.log(`✓ ${files.length} files from ${oren}`);
