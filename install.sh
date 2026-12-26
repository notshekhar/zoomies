#!/usr/bin/env bash
# Installs Zoomies on a Mac.
#   curl -fsSL https://raw.githubusercontent.com/notshekhar/zoomies/main/install.sh | bash
#   curl -fsSL https://raw.githubusercontent.com/notshekhar/zoomies/main/install.sh | bash -s -- --uninstall
set -euo pipefail

RELEASES="https://github.com/notshekhar/zoomies/releases/latest/download"
PLACES=("/Applications" "$HOME/Applications")

[ "$(uname -s)" = "Darwin" ] || { echo "This is for a Mac. For Windows, take Zoomies-Setup.exe from the releases page." >&2; exit 1; }

send_home() {
  # Only ours: matched by its whole path, and asked nicely.
  for place in "${PLACES[@]}"; do
    pkill -TERM -xf "$place/Zoomies.app/Contents/MacOS/Zoomies" 2>/dev/null || true
  done
}

if [ "${1:-}" = "--uninstall" ]; then
  send_home
  for place in "${PLACES[@]}"; do rm -rf "$place/Zoomies.app"; done
  echo "✓ Zoomies is gone. Its settings are still in ~/Library/Application Support/Zoomies."
  exit 0
fi

# A shell under Rosetta says x86_64 on Apple silicon.
arch="x64"
if [ "$(uname -m)" = "arm64" ] || [ "$(sysctl -n sysctl.proc_translated 2>/dev/null || echo 0)" = "1" ]; then arch="arm64"; fi
file="zoomies-darwin-$arch.zip"

tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
echo "Downloading $file"
curl -fL --progress-bar --connect-timeout 10 -o "$tmp/$file" "$RELEASES/$file"
curl -fsSL --connect-timeout 10 -o "$tmp/SHA256SUMS" "$RELEASES/SHA256SUMS"
(cd "$tmp" && grep " $file\$" SHA256SUMS | shasum -a 256 -c - >/dev/null) || { echo "The download is damaged. Try again." >&2; exit 1; }

ditto -x -k "$tmp/$file" "$tmp/app"
place="${PLACES[0]}"
[ -w "$place" ] || place="${PLACES[1]}"
mkdir -p "$place"
send_home
rm -rf "$place/Zoomies.app"
ditto "$tmp/app/Zoomies.app" "$place/Zoomies.app"
# It is not notarized by Apple, and macOS would not open it as something downloaded.
xattr -dr com.apple.quarantine "$place/Zoomies.app" 2>/dev/null || true
open "$place/Zoomies.app"
echo "✓ Zoomies is in $place. Look for the paw in your menu bar."
