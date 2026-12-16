#!/usr/bin/env bash
# Waits until a deployment serves the commit it should.
# Usage: wait-for-version.sh <origin> <sha>
set -euo pipefail
[ -n "$1" ] || { echo "::error::no URL to check"; exit 1; }
for attempt in $(seq 1 10); do
  # The query string keeps a cached copy from answering.
  got=$(curl -fsS --max-time 10 "$1/version.txt?sha=$2&try=$attempt" | head -c 100 | tr -d '\r\n') || got=""
  if [ "$got" = "$2" ]; then
    echo "serving $2"
    exit 0
  fi
  echo "attempt $attempt: serving '${got:-nothing}', waiting for $2"
  sleep 6
done
echo "::error::[GK-DEPLOYED-SHA] the site does not serve commit $2"
exit 1
