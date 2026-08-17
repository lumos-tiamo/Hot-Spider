#!/usr/bin/env bash
#
# Hot Spider - one-click update on the server.
# Usage:
#   ./update.sh            # rebuild whatever changed (default)
#   ./update.sh client     # rebuild only the Next.js frontend container
#   ./update.sh server     # rebuild only the NestJS backend container
#   ./update.sh nocache    # full rebuild without docker layer cache
#
set -euo pipefail

cd "$(dirname "$0")"

TARGET="${1:-all}"

echo "==> Backing up SQLite database"
# Real path is server/data/dev.db (docker-compose.yml mounts ./server/data ->
# /app/data) — this used to check ./data/dev.db, a path that's never existed,
# so the backup step silently no-op'd on every single deploy.
if [ -f ./server/data/dev.db ]; then
  mkdir -p ./server/data/backups
  cp ./server/data/dev.db "./server/data/backups/dev.db.$(date +%Y%m%d-%H%M%S)"
  # keep only the last 10 backups
  ls -1t ./server/data/backups/dev.db.* 2>/dev/null | tail -n +11 | xargs -r rm -f
fi

echo "==> Pulling latest code"
git pull --ff-only

case "$TARGET" in
  client)
    echo "==> Rebuilding client only"
    docker compose up -d --build client
    ;;
  server)
    echo "==> Rebuilding server only"
    docker compose up -d --build server
    ;;
  nocache)
    echo "==> Full rebuild without cache"
    docker compose build --no-cache
    docker compose up -d
    ;;
  all|*)
    echo "==> Rebuilding all changed services"
    docker compose up -d --build
    ;;
esac

echo "==> Pruning dangling images"
docker image prune -f >/dev/null

echo "==> Status"
docker compose ps
echo "==> Done."
