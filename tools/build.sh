#!/usr/bin/env bash
# Build a Chrome Web Store-ready zip of the extension.
set -euo pipefail

cd "$(dirname "$0")/.."
VERSION=$(python3 -c "import json; print(json.load(open('manifest.json'))['version'])")
OUT="gh-auto-rebase-v${VERSION}.zip"

rm -f "$OUT"
zip -r "$OUT" \
	manifest.json \
	service_worker.js \
	content.js \
	popup.html \
	popup.js \
	icons/icon16.png \
	icons/icon48.png \
	icons/icon128.png \
	LICENSE \
	PRIVACY.md

echo
echo "Built $OUT"
unzip -l "$OUT"
