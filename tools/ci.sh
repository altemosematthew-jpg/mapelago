#!/bin/bash
# Builds the app and tests it on simulated iPhones and iPads. Runs on GitHub's Mac, and on any Mac with Xcode 26:  tools/ci.sh
set -euo pipefail; cd "$(dirname "$0")/.."; mkdir -p out/shots; P="-project Mapelago.xcodeproj -scheme Mapelago"
quiet() { tee -a "out/$1.log" | grep -E "error:|warning: .*(Sources|Tests)/|\*\* |Test Case .*(passed|failed|skipped)|Executed|XCTAssert|: error" | grep -v "appintents" || true; }
device() { xcrun simctl list devices available -j | python3 -c "
import json,sys
want=sys.argv[1]; d=json.load(sys.stdin)['devices']; best=[(tuple(int(x) for x in k.split('iOS-')[1].split('-')),v['udid']) for k,vs in d.items() if 'iOS-' in k for v in vs if v['name']==want]
print(max(best)[1] if best else '')" "$1"; }
case "${1:-all}" in
project) command -v xcodegen >/dev/null || brew install --quiet xcodegen; xcodegen --quiet; echo "project written" ;;
build)
  xcodebuild build-for-testing $P -destination "generic/platform=iOS Simulator" -derivedDataPath build COMPILER_INDEX_STORE_ENABLE=NO 2>&1 | quiet build
  xcodebuild build $P -configuration Release -destination "generic/platform=iOS" -derivedDataPath build CODE_SIGNING_ALLOWED=NO COMPILER_INDEX_STORE_ENABLE=NO 2>&1 | quiet release
  du -sh build/Build/Products/Release-iphoneos/Mapelago.app ;;
test)
  U=$(device "${2:-iPhone 17 Pro Max}"); echo "on ${2:-iPhone 17 Pro Max} $U"; xcrun simctl boot "$U" 2>/dev/null || true; xcrun simctl bootstatus "$U" >/dev/null; rm -rf "out/result.xcresult"
  xcodebuild test-without-building $P -destination "platform=iOS Simulator,id=$U" -derivedDataPath build -resultBundlePath out/result.xcresult ${3:+-only-testing:$3} 2>&1 | quiet test
  xcrun xcresulttool export attachments --path out/result.xcresult --output-path out/attachments >/dev/null 2>&1 || true
  xcrun xcresulttool get test-results summary --path out/result.xcresult | python3 -c "import json,sys; d=json.load(sys.stdin); print('passed',d.get('passedTests'),'failed',d.get('failedTests'),'skipped',d.get('skippedTests')); [print('FAILED',f.get('testName'),'|',f.get('failureText','')[:400]) for f in d.get('testFailures',[])]; sys.exit(1 if d.get('failedTests') else 0)" ;;
all) for s in project build test; do "$0" $s; done ;;
esac
