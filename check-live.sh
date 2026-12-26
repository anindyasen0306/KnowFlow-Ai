#!/usr/bin/env bash
set -eu

api=${1:-}
api=${api%/}

if [[ ! "$api" =~ ^https://[a-zA-Z0-9-]+\.onrender\.com$ ]]; then
    echo "Use the Render service URL, e.g. bash check-live.sh https://your-api.onrender.com"
    exit 2
fi

failed=0

check_route() {
    local route=$1 expected=$2 actual

    actual=$(curl --silent --show-error --max-time 120 \
        --output /dev/null --write-out '%{http_code}' "$api$route") || actual=000

    printf '%-20s received %s, expected %s\n' "$route" "$actual" "$expected"

    if [[ "$actual" != "$expected" ]]; then
        failed=1
    fi
}

check_route /health 200
check_route /documents 401
check_route /conversations 401

exit "$failed"
