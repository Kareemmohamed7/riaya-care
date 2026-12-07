#!/bin/bash
cd /downloads/care2
SCRIPT="${1:-t2.js}"
pkill -f "remote-debugging-port=9333" 2>/dev/null
sleep 1
nohup google-chrome --headless=new --disable-gpu --no-sandbox --remote-debugging-port=9333 --user-data-dir=/tmp/cprof9 about:blank >/tmp/chrome9.log 2>&1 &
for i in $(seq 1 20); do
  if curl -s -m 1 http://localhost:9333/json/version >/dev/null 2>&1; then break; fi
  sleep 1
done
export BASE="${BASE:-https://riaya-care-staging.surge.sh/index.html}"
echo "BASE=$BASE script=$SCRIPT"
node "$SCRIPT" 2>&1 | tail -60
pkill -f "remote-debugging-port=9333" 2>/dev/null
