#!/bin/bash
# The App Store pictures, taken from the real app on a simulated phone or tablet:  tools/shots.sh "iPhone 17 Pro Max" iphone
set -euo pipefail; cd "$(dirname "$0")/.."; NAME="$1"; OUT="out/shots/$2"; mkdir -p "$OUT"; APP=com.mattaltemose.mapelago
U=$(xcrun simctl list devices available -j | python3 -c "
import json,sys
d=json.load(sys.stdin)['devices']; best=[(tuple(int(x) for x in k.split('iOS-')[1].split('-')),v['udid']) for k,vs in d.items() if 'iOS-' in k for v in vs if v['name']==sys.argv[1]]
print(max(best)[1])" "$NAME")
say() { echo "$(date +%T) $*"; }; run() { perl -e "alarm shift; exec @ARGV" "$@"; } # run <seconds> <command>: nothing here may hang
say "starting $NAME"; xcrun simctl shutdown all 2>/dev/null || true; xcrun simctl boot "$U" 2>/dev/null || true; run 400 xcrun simctl bootstatus "$U" >/dev/null; say "started"
run 120 xcrun simctl status_bar "$U" override --time "9:41" --batteryState charged --batteryLevel 100 --wifiBars 3 --cellularBars 4 --operatorName "" || true
run 120 xcrun simctl install "$U" build/Build/Products/Debug-iphonesimulator/Mapelago.app
# Three players: a new one, one eleven days in who knows 76 countries, and the same one with today's Daily Voyage done.
# ("void" in front, because iOS reads an argument that starts with a bracket as a list)
NEW="void 0"; SEED="void $(cat tools/shots-seed.js)"
DONE="$SEED;(()=>{const k='dailycity:dailyvoyage:v1',s=JSON.parse(localStorage.getItem(k));s.results[MXApp.today()]={score:86,pts:[25,22,25,14]};localStorage.setItem(k,JSON.stringify(s))})()"
open_app() { run 240 xcrun simctl launch --terminate-running-process "$U" $APP "$@" >/dev/null; }
shot() { # name, page, which player, script to run there, seconds to wait, more launch arguments
  local n="$1" page="$2" first="$3" then="$4" t="$5"; shift 5
  run 60 xcrun simctl terminate "$U" $APP 2>/dev/null || true
  open_app -page "$page" -first "$first" -then "void $then" -pretendPlus YES -plus YES -price '$6.99' "$@" || { say "$n did not open"; return 0; }; sleep "$t"
  run 60 xcrun simctl io "$U" screenshot --type=png "$OUT/$n.png" >/dev/null 2>&1 && say "$n" || say "$n: no picture"
}
open_app || true; sleep 25 # the first start on a simulator is slow
shot home index.html "$NEW" "0" 12
shot school school.html "$SEED" "0" 6
shot lesson school.html "$SEED" "document.querySelector('[data-r=eaf]').click()" 7
shot crossings crossings.html "$DONE" "$(cat tools/shots-crossings.js)" 12
shot ballast ballast.html "$DONE" "$(cat tools/shots-ballast.js)" 16
shot mystery city.html "$DONE" "document.querySelector('#pinBtn').click()" 8
shot daily daily.html "$SEED" "$(cat tools/shots-daily.js)" 10
shot past past.html "$SEED" "0" 6
shot settings settings.html "$SEED" "0" 6
shot plus plus.html "$SEED" "0" 6 -pretendPlus NO -plus NO
xcrun simctl shutdown "$U" || true # two simulators at once are too much for a shared Mac
