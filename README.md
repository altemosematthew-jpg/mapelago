# Mapelago for iPhone and iPad

The app version of [mapelago.com](https://mapelago.com): the five daily games as they are on the website, plus Map School (learn all 194 countries), a calendar of every past day, and Mapelago Plus, one purchase that opens the last two in full.

This branch holds only the app. The website lives on `main`, and nothing here changes it.

| Folder | What it holds |
|---|---|
| `Sources/` | The iPhone side: the screen that hosts the games, purchases, reminders, safe saves |
| `web-src/` | The app's own pages and the layer over the games. **Edit here** |
| `Web/` | What goes into the app. Written by `tools/build-web.py`, never by hand |
| `Tests/`, `UITests/`, `web-tests/` | Tests on a simulated iPhone, by touch, and in a browser |
| `store/` | Listing text, review notes, icon, pictures |
| `tools/` | Everything that runs by itself |

## Bring in a new website release
    tools/follow-site.sh && git push origin HEAD:ios-app

It compares the app with `main`, and stops there when nothing the app carries has changed. Otherwise it rebuilds `Web/` and saves one commit. Pushing starts GitHub's machines: a browser plays every game and checks every past day against the website's own record, then a Mac builds the app, tests it on two iPhones and an iPad, and takes the store pictures (branch `ios-app-pictures`, with the headlines on them in its `store` folder). If the website changed a sentence the app rewrites, or a puzzle that has already been played, one of these steps fails and says which.

To run the browser tests yourself: `npm i --prefix /tmp/pw playwright@1.63.0`, then `PLAYWRIGHT_AT=/tmp/pw node web-tests/run.mjs <folder of the website>`.

## Open it in Xcode
    brew install xcodegen && xcodegen && open Mapelago.xcodeproj

## Send it to Apple
1. In the target's Signing settings choose the team, then Product, Archive, Distribute.
2. Or let GitHub do it: add the secrets `ASC_KEY_P8`, `ASC_KEY_ID`, `ASC_ISSUER_ID` and `APPLE_TEAM_ID`, then push a tag such as `app-1.0`. This path hasn't been run yet, because it needs the key.

Neither one submits anything for review. `store/SUBMIT.md` has every step in App Store Connect.

## Rules the app keeps
- Nothing is loaded from the internet, and nothing is collected.
- The daily games stay free. Plus adds to them and never takes anything away.
- Map School never asks for a disputed capital, and tapping a disputed place is never marked wrong.
