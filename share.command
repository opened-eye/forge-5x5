#!/bin/bash
# FORGE 5×5 — start the local app and share it through a temporary HTTPS link
# (Cloudflare quick tunnel). Open the printed https://…trycloudflare.com link in
# Safari on the iPhone, then Share → Add to Home Screen.
#
# Quick-tunnel links are temporary. This script checks the link every 15 seconds
# and automatically creates a fresh one if it stops working, printing the new
# address here.
cd "$(dirname "$0")" || exit 1

PORT=4173
LOCAL="http://127.0.0.1:$PORT/"
CACHE_DIR="$HOME/Library/Caches/forge-5x5"
CF="$CACHE_DIR/cloudflared"
TUNNEL_PID=""
LOG=""
SERVER_PID=""
STARTED_SERVER=0

pause_exit() {
  echo
  read -r -p "Press Return to close..." _
  exit "${1:-1}"
}

cleanup() {
  if [ -n "$TUNNEL_PID" ]; then kill "$TUNNEL_PID" >/dev/null 2>&1; fi
  if [ "$STARTED_SERVER" = "1" ] && [ -n "$SERVER_PID" ]; then kill "$SERVER_PID" >/dev/null 2>&1; fi
  if [ -n "$LOG" ]; then rm -f "$LOG"; fi
}
trap cleanup EXIT INT TERM

# 1. Make sure the app is being served locally.
if ! curl -fsS --max-time 2 "${LOCAL}manifest.webmanifest" 2>/dev/null | grep -q 'FORGE'; then
  if lsof -nP -iTCP:"$PORT" -sTCP:LISTEN >/dev/null 2>&1; then
    echo "Port $PORT is in use by another program. Close that program and run this again."
    pause_exit 1
  fi
  PY="$(command -v python3 || true)"
  if [ -z "$PY" ]; then
    echo "Python 3 was not found. Install Xcode Command Line Tools (xcode-select --install) or host this folder on any static HTTPS site — see README.md."
    pause_exit 1
  fi
  "$PY" -m http.server "$PORT" --bind 127.0.0.1 >/dev/null 2>&1 &
  SERVER_PID=$!
  STARTED_SERVER=1
  for _ in 1 2 3 4 5 6 7 8 9 10; do
    curl -fsS --max-time 1 "$LOCAL" >/dev/null 2>&1 && break
    sleep 0.3
  done
fi

# 2. Find (or download) Cloudflare's tunnel helper.
if [ ! -x "$CF" ]; then
  ARCH="$(uname -m)"
  case "$ARCH" in
    arm64) CF_ARCH="arm64" ;;
    x86_64) CF_ARCH="amd64" ;;
    *) echo "Unsupported Mac architecture: $ARCH"; pause_exit 1 ;;
  esac
  mkdir -p "$CACHE_DIR" || pause_exit 1
  echo "First run: downloading the secure tunnel helper (about 20 MB, one time)…"
  TMP="$(mktemp -d)"
  if ! curl -fsSL --connect-timeout 15 --max-time 180 --retry 3 --retry-delay 1 --retry-all-errors \
      -o "$TMP/cloudflared.tgz" \
      "https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-darwin-${CF_ARCH}.tgz"; then
    rm -rf "$TMP"
    echo
    echo "Download failed. Check your internet connection and try again, or host this folder on HTTPS instead — see README.md."
    pause_exit 1
  fi
  if ! tar -xzf "$TMP/cloudflared.tgz" -C "$TMP"; then
    rm -rf "$TMP"
    echo "Couldn't unpack the tunnel helper. See README.md for the static-hosting option."
    pause_exit 1
  fi
  if [ -f "$TMP/cloudflared" ]; then
    mv "$TMP/cloudflared" "$CF"
  elif [ -f "$TMP/cloudflared-darwin-${CF_ARCH}" ]; then
    mv "$TMP/cloudflared-darwin-${CF_ARCH}" "$CF"
  else
    rm -rf "$TMP"
    echo "Unexpected download contents. See README.md for the static-hosting option."
    pause_exit 1
  fi
  chmod +x "$CF"
  xattr -d com.apple.quarantine "$CF" >/dev/null 2>&1 || true
  rm -rf "$TMP"
fi

# 3. Tunnel helpers.
PUBLIC_URL=""

print_banner() {
  echo
  echo "================================================================"
  echo
  echo "  FORGE 5×5 is live at:"
  echo
  echo "      $1"
  echo
  echo "================================================================"
  echo
  echo "  1. Send that link to your iPhone and open it in SAFARI."
  echo "  2. Tap Share  →  Add to Home Screen  →  Add."
  echo "  3. Open FORGE 5×5 from your Home Screen. It works offline."
  echo
  echo "  If the link doesn't open at first, wait 1–3 minutes for the"
  echo "  network's DNS to catch up, then reload. Keep this window open."
  echo "  This is a temporary link: leave this window open and it will be"
  echo "  renewed here automatically if it expires. Press Control-C when"
  echo "  you're done (the installed app keeps working offline). For a"
  echo "  permanent address, see README.md."
  echo
}

start_tunnel() {
  [ -n "$LOG" ] && rm -f "$LOG"
  LOG="$(mktemp -t forge-tunnel)"
  "$CF" tunnel --no-autoupdate --url "$LOCAL" >"$LOG" 2>&1 &
  TUNNEL_PID=$!
  PUBLIC_URL=""
  local i
  for i in $(seq 1 60); do
    PUBLIC_URL="$(grep -Eo 'https://[a-z0-9-]+\.trycloudflare\.com' "$LOG" 2>/dev/null | head -n 1)"
    [ -n "$PUBLIC_URL" ] && return 0
    if ! kill -0 "$TUNNEL_PID" >/dev/null 2>&1; then break; fi
    sleep 0.5
  done
  return 1
}

if ! start_tunnel; then
  echo
  echo "The tunnel didn't start. Details:"
  tail -n 12 "$LOG" 2>/dev/null
  echo
  echo "You can still host this folder on any static HTTPS site — see README.md."
  pause_exit 1
fi

CONFIRMED=0   # has the current link answered at least once?
FAILS=0       # consecutive failed health checks
print_banner "$PUBLIC_URL"

# 4. Keep the tunnel alive: create a fresh link if it expires or stops answering.
while true; do
  sleep 15
  RESTART=0
  if ! kill -0 "$TUNNEL_PID" >/dev/null 2>&1; then
    RESTART=1
  elif curl -fsS --max-time 10 "${PUBLIC_URL}/manifest.webmanifest" 2>/dev/null | grep -q 'FORGE'; then
    if [ "$CONFIRMED" = "0" ]; then
      echo "  ✓ Link confirmed working: $PUBLIC_URL"
      echo
    fi
    CONFIRMED=1
    FAILS=0
  else
    FAILS=$((FAILS + 1))
    # A brand-new link can take a few minutes to resolve on some networks,
    # so only give up quickly once it has actually worked.
    LIMIT=3
    [ "$CONFIRMED" = "0" ] && LIMIT=40
    if [ "$FAILS" -ge "$LIMIT" ]; then RESTART=1; fi
  fi

  if [ "$RESTART" = "1" ]; then
    echo
    echo "  The link $PUBLIC_URL stopped responding — creating a fresh one…"
    kill "$TUNNEL_PID" >/dev/null 2>&1
    CONFIRMED=0
    FAILS=0
    if start_tunnel; then
      print_banner "$PUBLIC_URL"
    else
      echo "Couldn't create a new link. Details:"
      tail -n 12 "$LOG" 2>/dev/null
      echo
      echo "Run share.command again, or host this folder on HTTPS — see README.md."
      pause_exit 1
    fi
  fi
done
