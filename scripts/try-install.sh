#!/usr/bin/env bash
# Installs a Zoomies that is not released yet with install.sh, the way people do
# it, from a server of its own: for the first time, over one that runs, and over
# one that is closed. Then it removes it. For a machine without a Zoomies.
#
#     scripts/try-install.sh <the folder with the archive>
set -euo pipefail

PORT=47613
SECONDS_TO_OPEN=20
release="$(cd "$1" && pwd)"
installer="$(cd "$(dirname "$0")/.." && pwd)/install.sh"
# As the system writes it: on a Mac, the temporary folder is behind a link.
apart="$(cd "$(mktemp -d)" && pwd -P)"
export ZOOMIES_RELEASES="http://127.0.0.1:$PORT"

if [ "$(uname -s)" = "Darwin" ]; then
  export ZOOMIES_APPS="$apart/apps"
  app="$ZOOMIES_APPS/Zoomies.app"
  program="$app/Contents/MacOS/Zoomies"
else
  app="${XDG_DATA_HOME:-$HOME/.local/share}/zoomies"
  program="$app/Zoomies"
fi
[ ! -e "$app" ] || { echo "there is a Zoomies here already: $app" >&2; exit 1; }

# The oldest is the app itself, and the others are its pages.
pid_of_app() { pgrep -o -f "^$program" || true; }

fail() {
  echo "✗ $*" >&2
  exit 1
}

wait_for_app() {
  local tries pid
  for ((tries = SECONDS_TO_OPEN * 2; tries > 0; tries--)); do
    pid="$(pid_of_app)"
    if [ -n "$pid" ]; then
      echo "$pid"
      return
    fi
    sleep 0.5
  done
}

install() { bash <"$installer"; }

clean_up() {
  kill "$server" 2>/dev/null || true
  wait "$server" 2>/dev/null || true
  bash "$installer" --uninstall >/dev/null 2>&1 || true
  rm -rf "$apart"
}

(cd "$release" && shasum -a 256 zoomies-* >"$apart/SHA256SUMS")
RELEASE="$release" SUMS="$apart/SHA256SUMS" PORT="$PORT" bun -e '
  const { RELEASE, SUMS, PORT } = process.env;
  Bun.serve({ hostname: "127.0.0.1", port: Number(PORT), fetch: ({ url }) => {
    const { pathname } = new URL(url);
    return new Response(Bun.file(pathname === "/SHA256SUMS" ? SUMS : RELEASE + pathname));
  } });' &
server=$!
trap clean_up EXIT
sleep 1

install
first="$(wait_for_app)"
[ -n "$first" ] || fail "it did not open after the first install"
echo "✓ installed, and it opened"

install
second="$(wait_for_app)"
[ -n "$second" ] || fail "it did not come back after the update"
[ "$first" != "$second" ] || fail "the old one still runs after the update"
echo "✓ updated while it ran, and the new one runs"

kill "$second"
while kill -0 "$second" 2>/dev/null; do sleep 0.2; done
install
sleep 3
[ -z "$(pid_of_app)" ] || fail "it opened, though it had been closed"
echo "✓ updated while it was closed, and it stayed closed"

bash "$installer" --uninstall
[ ! -e "$app" ] || fail "it is still there"
echo "✓ removed"
