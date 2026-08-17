#!/usr/bin/env bash
#
# Local dev run — mirrors server/client's own `pnpm run dev` pattern (one
# terminal, hot-reload). Only needed if you're testing the Twitter fallback
# (twitter_scraper_enabled setting) without docker-compose; the rest of
# Hot Spider works fine without this running.
#
# First time: run ./setup.sh once to create the venv.
#
# PORT=8001 ./dev.sh   — override the port if 8000 is already taken locally
#                        (and set TWITTER_SCRAPER_URL=http://localhost:8001
#                        in server/.env to match)
#
set -euo pipefail
cd "$(dirname "$0")"

if [ ! -d .venv ]; then
  echo "No .venv found — run ./setup.sh first." >&2
  exit 1
fi

mkdir -p data
ACCOUNTS_DB_FILE="$(pwd)/data/accounts.db" ./.venv/bin/uvicorn app.main:app --host 0.0.0.0 --port "${PORT:-8000}" --reload
