#!/bin/bash
# The App Store pictures, taken from the real app on a simulated phone or tablet:  tools/shots.sh "iPhone 17 Pro Max" iphone
set -euo pipefail; cd "$(dirname "$0")/.."; NAME="$1"; OUT="out/shots/$2"; mkdir -p "$OUT"; APP=com.mattaltemose.mapelago
U=$(xcrun simctl list devices available -j | python3 -c "
import json,sys
d=json.load(sys.stdin)['devices']; best=[(tuple(int(x) for x in k.split('iOS-')[1].split('-')),v['udid']) for k,vs in d.items() if 'iOS-' in k for v in vs if v['name']==sys.argv[1]]
print(max(best)[1])" "$NAME")
say() { echo "$(date +%T) $*"; }; run() { perl -e "alarm shift; exec @ARGV" "$@"; } # run <seconds> <command>: nothing here may hang
say "starting $NAME"; xcrun simctl boot "$U" 2>/dev/null || true; run 400 xcrun simctl bootstatus "$U" >/dev/null; say "started"
run 120 xcrun simctl status_bar "$U" override --time "9:41" --batteryState charged --batteryLevel 100 --wifiBars 3 --cellularBars 4 --operatorName "" || true
run 120 xcrun simctl install "$U" build/Build/Products/Debug-iphonesimulator/Mapelago.app
# a player eleven days in, who knows 77 countries. ("void" in front, because iOS reads an argument that starts with a bracket as a list)
SEED="$(cat tools/shots-seed.js)"
shot() { # name, page, script to run there, seconds to wait, more launch arguments
  local n="$1" page="$2" then="$3" t="$4"; shift 4
  run 60 xcrun simctl terminate "$U" $APP 2>/dev/null || true
  run 240 xcrun simctl launch --terminate-running-process "$U" $APP -page "$page" -first "void $SEED" -then "void $then" -pretendPlus YES -plus YES -price '$6.99' "$@" >/dev/null || { say "$n did not open"; return 0; }; sleep "$t"
  run 60 xcrun simctl io "$U" screenshot --type=png "$OUT/$n.png" >/dev/null 2>&1 && say "$n" || say "$n: no picture"
}
shot home index.html "0" 7
shot school school.html "0" 6
shot lesson school.html "document.querySelector('[data-r=eaf]').click()" 7
shot crossings crossings.html "$(cat tools/shots-crossings.js)" 12
shot ballast ballast.html "$(cat tools/shots-ballast.js)" 22
shot mystery city.html "document.querySelector('#pinBtn').click()" 8
shot daily daily.html "$(cat tools/shots-daily.js)" 10
shot past past.html "0" 6
shot settings settings.html "0" 6
shot plus plus.html "0" 6 -pretendPlus NO -plus NO
