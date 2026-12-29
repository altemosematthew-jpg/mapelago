#!/bin/bash
# Builds the app and tests it on simulated iPhones and iPads. Runs on GitHub's Mac, and on any Mac with Xcode 26:  tools/ci.sh
set -euo pipefail; cd "$(dirname "$0")/.."; mkdir -p out; P="-project Mapelago.xcodeproj -scheme Mapelago"
quiet() { tee -a "out/$1.log" | grep -E "error:|warning: .*(Sources|Tests)/|\*\* |Test Case .*(passed|failed|skipped)" | grep -vE "appintents|Failed to delete history|ProcessSuspension|with error: Error Domain" || true; }
device() { xcrun simctl list devices available -j | python3 -c "
import json,sys
want,os=sys.argv[1],sys.argv[2]; d=json.load(sys.stdin)['devices']; best=[(tuple(int(x) for x in k.split('iOS-')[1].split('-')),v['udid']) for k,vs in d.items() if 'iOS-'+os in k for v in vs if v['name']==want]
print(max(best)[1] if best else '')" "$1" "${2:-}"; }
case "${1:-all}" in
project) command -v xcodegen >/dev/null || brew install --quiet xcodegen; xcodegen --quiet; echo "project written" ;;
build)
  xcodebuild build-for-testing $P -destination "generic/platform=iOS Simulator" -derivedDataPath build COMPILER_INDEX_STORE_ENABLE=NO ONLY_ACTIVE_ARCH=YES ARCHS=arm64 2>&1 | quiet build ;;
release) # the same build Apple gets, only unsigned
  xcodebuild build $P -configuration Release -destination "generic/platform=iOS" -derivedDataPath build CODE_SIGNING_ALLOWED=NO COMPILER_INDEX_STORE_ENABLE=NO 2>&1 | quiet release
  du -sh build/Build/Products/Release-iphoneos/Mapelago.app ;;
test) # device, iOS version (any when empty), which tests (all when empty)
  U=$(device "$2" "${3:-}"); [ -n "$U" ] || { echo "no $2 with iOS ${3:-}"; exit 1; }; echo "== $2, iOS ${3:-newest}"; xcrun simctl shutdown all 2>/dev/null || true; xcrun simctl boot "$U" 2>/dev/null || true; xcrun simctl bootstatus "$U" >/dev/null; rm -rf out/result.xcresult
  # open the app once first: the very first start on a new simulator can take minutes
  xcrun simctl install "$U" build/Build/Products/Debug-iphonesimulator/Mapelago.app && { perl -e "alarm shift; exec @ARGV" 300 xcrun simctl launch "$U" com.mattaltemose.mapelago >/dev/null || true; sleep 25; xcrun simctl terminate "$U" com.mattaltemose.mapelago || true; }
  xcodebuild test-without-building $P -destination "platform=iOS Simulator,id=$U" -derivedDataPath build -resultBundlePath out/result.xcresult $(for t in ${4:-}; do echo "-only-testing:$t"; done) 2>&1 | quiet test
  xcrun xcresulttool get test-results summary --path out/result.xcresult | python3 -c "import json,sys; d=json.load(sys.stdin); print('passed',d.get('passedTests'),'failed',d.get('failedTests')); [print('FAILED',f.get('testName'),'|',f.get('failureText','')[:400]) for f in d.get('testFailures',[])]; sys.exit(1 if d.get('failedTests') or not d.get('passedTests') else 0)"
  xcrun simctl shutdown "$U" || true ;;
all) "$0" project; "$0" build; "$0" release; "$0" test "iPhone 17 Pro Max"; "$0" test "iPhone SE (3rd generation)" 18 "MapelagoTests/PageTests MapelagoUITests"; "$0" test "iPad Pro 13-inch (M5)" "" "MapelagoTests/PageTests MapelagoUITests" ;;
esac
