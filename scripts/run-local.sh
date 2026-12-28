#!/usr/bin/env bash
# Starts Zoomies from source, with the animals of the pet-engine folder beside this one.
#   scripts/run-local.sh
# It has settings of its own, so an installed Zoomies keeps its animals.
set -euo pipefail

app="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
engine="${PET_ENGINE:-$app/../pet-engine}"
BUN_VERSION="1.5.0"

[ -f "$engine/package.json" ] || { echo "There is no pet-engine at $engine" >&2; exit 1; }
if [ "$(uname -s)" = "Darwin" ] && ! xcode-select -p >/dev/null 2>&1; then
  echo "This needs Apple's command line tools. Run: xcode-select --install" >&2
  exit 1
fi

# The one it was made with, whatever else is installed. It stays in this folder.
if [ "$(bun --version 2>/dev/null || true)" = "$BUN_VERSION" ]; then
  bun="$(command -v bun)"
else
  tools="$app/node_modules/.tools"
  bun="$tools/node_modules/.bin/bun"
  if [ "$("$bun" --version 2>/dev/null || true)" != "$BUN_VERSION" ]; then
    command -v npm >/dev/null || { echo "This needs Bun $BUN_VERSION: https://bun.sh" >&2; exit 1; }
    echo "Getting Bun $BUN_VERSION"
    npm install --silent --no-save --prefix "$tools" "bun@$BUN_VERSION"
  fi
  export PATH="$(dirname "$bun"):$PATH"
fi

(cd "$engine" && "$bun" link >/dev/null)
cd "$app"
"$bun" install --frozen-lockfile || echo "Going on with what is installed"
cd apps/zoomies
"$bun" link pet-engine >/dev/null


export ZOOMIES_HOME="${ZOOMIES_HOME:-$HOME/.zoomies-local}"
if [ ! -f "$ZOOMIES_HOME/settings.json" ]; then
  mkdir -p "$ZOOMIES_HOME"
  cat > "$ZOOMIES_HOME/settings.json" <<'JSON'
{ "pet.on": true, "pet.kind": "capybara", "pet.friends": ["koala", "ginger"], "pet.size": "large", "pet.hears": false, "pet.speaks": true }
JSON
fi

echo "Look for the paw in the menu bar. Ctrl+C here ends it."
if command -v zig >/dev/null; then
  exec "$bun" run dev
fi
# Their ears need Zig. Without it: the same build, from a copy of it that leaves them out.
echo "No Zig here, so they will not hear music. All else works."
trap 'rm -f build.local.ts' EXIT
sed 's/petAddons()\.map/petAddons().filter(({ language }) => language !== "zig").map/' build.ts > build.local.ts
"$bun" build.local.ts
node_modules/.bin/electron .
