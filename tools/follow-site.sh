#!/bin/bash
# Brings the newest live website into the app when there is one:  tools/follow-site.sh
# It says "nothing new", or leaves one commit on this branch for you to push. Pushing makes GitHub test it on simulated iPhones and an iPad.
#   SITE=<folder> uses a copy of the website you already have.   PLAYWRIGHT_AT=<folder with node_modules> tests it in a browser here first.
set -euo pipefail; cd "$(dirname "$0")/.."
if [ -z "${SITE:-}" ]; then SITE="$(mktemp -d)/site"; git clone -q --depth 1 --branch main "$(git remote get-url origin)" "$SITE"; fi
NOW=$(git -C "$SITE" rev-parse HEAD); HAD=$(python3 -c "import json; print(json.load(open('tools/site-version.json'))['commit'])")
if [ "$NOW" = "$HAD" ]; then echo "nothing new: the app already carries the live website (${HAD:0:7})"; exit 0; fi
git diff --quiet HEAD -- || { echo "there are unsaved changes here; save them first"; exit 1; }
python3 tools/build-web.py "$SITE" || { git checkout -q -- Web tools/site-version.json; git clean -fdq Web; echo "the website changed a sentence or a file that tools/build-web.py counts on: look at the line above, update it there, save, and run this again"; exit 1; }
if [ -z "$(git status --porcelain Web)" ]; then git checkout -q tools/site-version.json; echo "nothing new: the website changed (${NOW:0:7}), but nothing the app carries"; exit 0; fi
if [ -n "${PLAYWRIGHT_AT:-}" ]; then node web-tests/run.mjs "$SITE" > out-web.txt 2>&1 || { grep -E "^FAIL|Error|failed" out-web.txt | head -20; rm -f out-web.txt; echo "the browser tests failed; the change is here but not saved"; exit 1; }; tail -1 out-web.txt; rm -f out-web.txt; fi
V=$(python3 -c "import json; print(json.load(open('tools/site-version.json'))['site'])"); git add -A Web tools/site-version.json
git commit -q -m "Carry website $V (${NOW:0:7})" && git --no-pager show --stat --format='%h %s' HEAD | tail -25; echo "saved, not pushed"
