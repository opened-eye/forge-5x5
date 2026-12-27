#!/bin/bash
# FORGE 5×5 — serve this folder on http://localhost:4173 and open it in your browser.
cd "$(dirname "$0")" || exit 1

PORT=4173
URL="http://localhost:$PORT/"

if lsof -nP -iTCP:"$PORT" -sTCP:LISTEN >/dev/null 2>&1; then
  echo "Something is already running at $URL — opening it."
  open "$URL"
  exit 0
fi

PY="$(command -v python3 || true)"
if [ -z "$PY" ]; then
  echo "Python 3 was not found. Install Xcode Command Line Tools (xcode-select --install) or host this folder on any static HTTPS site — see README.md."
  echo
  read -r -p "Press Return to close..." _
  exit 1
fi

echo "FORGE 5×5 is starting at $URL"
echo "Keep this window open while you use the app. Press Control-C here to stop."
echo "Tip: on your iPhone use share.command for a secure link, or host this folder on HTTPS — see README.md."
echo

( sleep 1; open "$URL" >/dev/null 2>&1 ) &
exec "$PY" -m http.server "$PORT" --bind 127.0.0.1
