#!/usr/bin/env bash
# install-hooks.sh — point Git at the project's shared hook directory.
#
# Run once after cloning the repo:
#   bash scripts/install-hooks.sh
#
# This configures Git (for this repo only) to look for hooks in .githooks/
# instead of the default .git/hooks/. The pre-commit hook there enforces
# the no-console ESLint rule on staged client/src files.

set -euo pipefail

HOOKS_DIR=".githooks"

if [ ! -d "$HOOKS_DIR" ]; then
  echo "ERROR: $HOOKS_DIR directory not found. Run this script from the repo root."
  exit 1
fi

git config core.hooksPath "$HOOKS_DIR"
chmod +x "$HOOKS_DIR"/*

echo "✅  Git hooks installed. Pre-commit linting is now active."
echo "    Hooks directory: $(git config core.hooksPath)"
