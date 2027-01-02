#!/usr/bin/env bash
# Installs Zoomies on a Mac or on Linux, or updates it. The first time it opens
# it. An update starts it again if it was running, and leaves it closed if not.
#   curl -fsSL https://raw.githubusercontent.com/notshekhar/zoomies/main/install.sh | bash
#   curl -fsSL https://raw.githubusercontent.com/notshekhar/zoomies/main/install.sh | bash -s -- --uninstall
#
# For trying a build that is not released yet:
#   ZOOMIES_RELEASES   where the files are
#   ZOOMIES_APPS       the folder it goes into on a Mac
set -euo pipefail

RELEASES="${ZOOMIES_RELEASES:-https://github.com/notshekhar/zoomies/releases/latest/download}"
SYSTEM="$(uname -s)"
# Seconds a running one gets to go by itself.
GOES_WITHIN=10

DATA="${XDG_DATA_HOME:-$HOME/.local/share}"
LINK="$HOME/.local/bin/zoomies"
MENU_ENTRY="$DATA/applications/zoomies.desktop"
MENU_ICON="$DATA/icons/hicolor/512x512/apps/zoomies.png"

fail() {
  echo "$*" >&2
  exit 1
}

file_for_this_machine() {
  local arch
  case "$(uname -m)" in
    arm64 | aarch64) arch="arm64" ;;
    x86_64 | amd64) arch="x64" ;;
    *) fail "There is no Zoomies for a $(uname -m) processor." ;;
  esac
  if [ "$SYSTEM" = "Linux" ]; then
    echo "zoomies-linux-$arch.tar.gz"
    return
  fi
  # A shell under Rosetta says x86_64 on Apple silicon.
  if [ "$(sysctl -n sysctl.proc_translated 2>/dev/null || echo 0)" = "1" ]; then arch="arm64"; fi
  echo "zoomies-darwin-$arch.zip"
}

# Every place it can be in, the best one first.
places() {
  if [ "$SYSTEM" = "Linux" ]; then
    echo "$DATA/zoomies"
  elif [ -n "${ZOOMIES_APPS:-}" ]; then
    echo "$ZOOMIES_APPS/Zoomies.app"
  else
    printf '%s\n' "/Applications/Zoomies.app" "$HOME/Applications/Zoomies.app"
  fi
}

# Where it is already, if it can be replaced there. Otherwise nothing.
installed_at() {
  local app
  while IFS= read -r app; do
    if [ -d "$app" ] && [ -w "$(dirname "$app")" ]; then
      echo "$app"
      return
    fi
  done < <(places)
}

# For the first time: the first place that can be written to, or else the last, which is made.
new_place() {
  local app place
  while IFS= read -r app; do
    place="$app"
    if [ -w "$(dirname "$app")" ]; then break; fi
  done < <(places)
  echo "$place"
}

program_of() {
  if [ "$SYSTEM" = "Linux" ]; then echo "$1/Zoomies"; else echo "$1/Contents/MacOS/Zoomies"; fi
}

# The app itself, by its whole path. What it has started for its pages has a --type.
running() {
  ps -U "$(id -u)" -ww -o pid=,args= | PROGRAM="$(program_of "$1")" awk '
    { pid = $1; sub(/^ *[0-9]+ +/, "") }
    index($0 " ", ENVIRON["PROGRAM"] " ") == 1 && !/ --type=/ { print pid }'
}

# Asks it to go, and waits until it has: one that is still going would be all that "open" finds.
send_home() {
  local pids tries
  pids="$(running "$1")"
  [ -n "$pids" ] || return 0
  # shellcheck disable=SC2086 # one word for each
  kill -TERM $pids 2>/dev/null || true
  for ((tries = GOES_WITHIN * 5; tries > 0; tries--)); do
    [ -n "$(running "$1")" ] || return 0
    sleep 0.2
  done
  # shellcheck disable=SC2086
  kill -KILL $pids 2>/dev/null || true
  sleep 0.5
}

let_out() {
  if [ "$SYSTEM" = "Darwin" ]; then
    open "$1"
  elif [ -n "${DISPLAY:-}" ]; then
    # Apart from this terminal, which may be closed.
    nohup "$(program_of "$1")" </dev/null >/dev/null 2>&1 &
  else
    echo "There is no screen here to open it on."
  fi
}

download() {
  local file="$1" folder="$2" check="shasum -a 256"
  if command -v sha256sum >/dev/null; then check="sha256sum"; fi
  echo "Downloading $file"
  curl -fL --progress-bar --connect-timeout 10 -o "$folder/$file" "$RELEASES/$file" || fail "It could not be downloaded. Try again."
  curl -fsSL --connect-timeout 10 -o "$folder/SHA256SUMS" "$RELEASES/SHA256SUMS"
  (cd "$folder" && grep " $file\$" SHA256SUMS | $check -c - >/dev/null) || fail "The download is damaged. Try again."
}

# Beside its place, so that the old one is only gone for a moment.
unpack() {
  local archive="$1" new="$2" unzipped
  rm -rf "$new"
  mkdir -p "$new"
  if [ "$SYSTEM" = "Linux" ]; then
    tar -xzf "$archive" -C "$new"
    allow_sandbox "$new/chrome-sandbox"
  else
    unzipped="$(dirname "$archive")/app"
    ditto -x -k "$archive" "$unzipped"
    ditto "$unzipped/Zoomies.app" "$new"
    # It is not notarized by Apple, and macOS would not open it as something downloaded.
    xattr -dr com.apple.quarantine "$new" 2>/dev/null || true
  fi
}

# Chromium locks its pages in. Where Linux lets nobody do that (Ubuntu since 24.04), a helper of its own has to belong to root.
allow_sandbox() {
  if unshare --user --map-root-user true 2>/dev/null; then return; fi
  echo "This Linux asks for your password, so that the app may run in its sandbox."
  if ! { sudo chown root:root "$1" && sudo chmod 4755 "$1"; }; then fail "Without that it cannot start here."; fi
}

add_to_menu() {
  local app="$1"
  mkdir -p "$(dirname "$LINK")" "$(dirname "$MENU_ENTRY")" "$(dirname "$MENU_ICON")"
  ln -sf "$(program_of "$app")" "$LINK"
  cp -f "$app/resources/icon.png" "$MENU_ICON"
  cat >"$MENU_ENTRY" <<EOF
[Desktop Entry]
Type=Application
Name=Zoomies
Comment=Small animals that live on your desktop
Exec="$(program_of "$app")"
Icon=zoomies
Terminal=false
Categories=Amusement;Utility;
StartupWMClass=Zoomies
EOF
}

uninstall() {
  local app
  while IFS= read -r app; do
    send_home "$app"
    # On Linux its sandbox helper belongs to root, but the folder it is in does not.
    rm -rf "$app"
  done < <(places)
  if [ "$SYSTEM" = "Linux" ]; then
    rm -f "$LINK" "$MENU_ENTRY" "$MENU_ICON"
    echo "✓ Zoomies is gone. Its settings are still in ~/.config/Zoomies."
  else
    echo "✓ Zoomies is gone. Its settings are still in ~/Library/Application Support/Zoomies."
  fi
}

where_to_look() {
  if [ "$SYSTEM" = "Darwin" ]; then
    echo "Look for the paw in your menu bar."
  elif [ "${XDG_SESSION_TYPE:-}" = "wayland" ]; then
    echo "This is a Wayland desktop, where no window may sit on top of the others. Log in with X11 (Xorg), and your pets can come."
  else
    echo "Look for the paw in your tray, or open Zoomies from your applications."
  fi
}

install() {
  local file before app was_running tmp
  file="$(file_for_this_machine)"
  before="$(installed_at)"
  app="${before:-$(new_place)}"
  tmp="$(mktemp -d)"
  # shellcheck disable=SC2064 # both are known now, and local
  trap "rm -rf '$tmp' '$app.new'" EXIT
  download "$file" "$tmp"
  mkdir -p "$(dirname "$app")"
  unpack "$tmp/$file" "$app.new"

  was_running="$(running "$app")"
  send_home "$app"
  rm -rf "$app"
  mv "$app.new" "$app"
  if [ "$SYSTEM" = "Linux" ]; then add_to_menu "$app"; fi

  if [ -z "$before" ]; then
    let_out "$app"
    echo "✓ Zoomies is in $(dirname "$app"). $(where_to_look)"
  elif [ -n "$was_running" ]; then
    let_out "$app"
    echo "✓ Zoomies is updated, and started again."
  else
    echo "✓ Zoomies is updated. It was closed, so it still is."
  fi
}

# All of it is read before any of it runs: a download that breaks off does nothing.
main() {
  case "$SYSTEM" in
    Darwin | Linux) ;;
    *) fail "This is for a Mac or Linux. For Windows, take Zoomies-Setup.exe from the releases page." ;;
  esac
  case "${1:-}" in
    --uninstall) uninstall ;;
    "") install ;;
    *) fail "It only knows --uninstall." ;;
  esac
}

main "$@"
