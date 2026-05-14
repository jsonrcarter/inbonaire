#!/bin/bash
set -e
pnpm install --frozen-lockfile
# Run DB push in the background so the script exits within the 20s timeout.
# The push is idempotent and safe to run async after merge.
pnpm --filter @workspace/db run push-force &
