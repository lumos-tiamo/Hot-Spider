#!/usr/bin/env bash
#
# One-time local setup for the twitter-scraper sidecar (not used by
# docker-compose — that builds its own image from the Dockerfile instead).
# Creates a venv and installs dependencies so ./dev.sh can run it directly.
#
set -euo pipefail
cd "$(dirname "$0")"

# twscrape/modern fastapi need Python >=3.10. Plain `python3` isn't safe to
# assume — on macOS it often resolves to Xcode's bundled 3.9, which silently
# fails every dependency install with "no matching distribution found"
# instead of a clear "wrong Python version" error. Prefer newer interpreters
# explicitly, falling back to `python3` only if it's actually new enough.
PYTHON_BIN=""
for candidate in python3.13 python3.12 python3.11 python3.10 python3; do
  if command -v "$candidate" >/dev/null 2>&1; then
    version=$("$candidate" -c 'import sys; print(f"{sys.version_info[0]}.{sys.version_info[1]}")')
    major=${version%%.*}
    minor=${version#*.}
    if [ "$major" -gt 3 ] || { [ "$major" -eq 3 ] && [ "$minor" -ge 10 ]; }; then
      PYTHON_BIN="$candidate"
      break
    fi
  fi
done

if [ -z "$PYTHON_BIN" ]; then
  echo "No Python >=3.10 found on PATH (twscrape/fastapi require it)." >&2
  echo "Install one, e.g.: brew install python@3.13" >&2
  exit 1
fi

echo "Using $PYTHON_BIN ($($PYTHON_BIN -c 'import sys; print(sys.version.split()[0])'))"
"$PYTHON_BIN" -m venv .venv
./.venv/bin/pip install --upgrade pip
./.venv/bin/pip install -r requirements.txt

echo "Done — run ./dev.sh to start the service (needs its own terminal, alongside server/client)."
