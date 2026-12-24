#!/bin/bash
# Rebuilds every generated page, always in this order (bigger-build.py alone drops the menu that a later step adds):
#   tools/build.sh                     after a change to a list, a rule or a text
#   tools/build.sh 0.15.90 0.15.91     the same, with a new version number everywhere first
# Afterwards `git status` shows what changed; nothing should when nothing was edited.
set -e; cd "$(dirname "$0")/.."
if [ -n "$2" ]; then git ls-files '*.html' '*.js' '*.css' | grep -v '^review/\|^tests/' | xargs grep -l "$1" | xargs sed -i "s/\(v=\|mapelago-\)${1//./\\.}/\1$2/g"; fi # not the notes that say when a thing came in
set -o pipefail # a builder that fails stops the build here
for f in tools/bigger-build.py copy/apply.py review/teachers-menu-patch.py tools/ink-link.py tools/lineup.py; do python3 "$f" | tail -1; done
node tools/daily-plan-build.js | tail -1; node tools/hints-build.js | tail -1
grep -rho 'v=0\.[0-9.]*[0-9]' $(git ls-files '*.html' '*.js' | grep -v '^review/\|^tests/') | sort | uniq -c # one version, or something was missed
