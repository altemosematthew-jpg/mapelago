# Plan (from Matthew, written so a fresh session can carry on)

Branch: `claude/charming-bardeen-967w66`. Never push to main or make anything live without Matthew's OK. Each release:
bump the version (sw.js and every `?v=`), run the full suite once (tests/run.js, history.js, screen.js, repeat.js,
iphone.js), push, report "RELEASE READY: <sha>" with updated scores (review/scores.md). Rule changes start at a puzzle
number at least two days ahead; saves, streaks and past days from every release keep working; nothing unreviewed goes live.

## State when this was written
- 0.15.76 (78ec9b4): animated result reveals (Dead Reckoning, Daily Voyage, Crossings), one Atlas result card, feel
  lifts for Logbook, Bigger? and Ballast. Its suite was running.
- Atlas = Fathoms + Stamps (tabs, 0.15.75). Bigger? is off the home page (`quiet` in site.js GAMES).
- review/, tests/, tools/, copy/ stay off the public site (_config.yml, 0.15.74).
- Left for Matthew: Ballast's physical tilt; the Logbook schedule rebuild; six possible coastal flips (facts-to-check.md).

## Restructure (after 0.15.76 is RELEASE READY), small tested stages
1. Home page features 4 games: Daily Voyage (top, default), Ballast (flagship), Atlas (Fathoms + Stamps), Mystery.
2. Crossings, Dead Reckoning, Bigger? and Logbook come off the home page (keep their pages and archives) and become
   Daily Voyage stops. Link them under "More games" on the games page.
3. Mystery: Quick mode is the default; tiles become an optional mode.
4. One shared Mapelago streak: any game played keeps it alive, with a badge for playing all 4. Keep every existing
   streak and save.
5. Fathoms: show how rare each pick is if that can be done without a server; otherwise list it as a proposal.
6. Better share cards, starting with a Ballast tower snapshot.
7. Fix leftover inconsistencies: old Voyage rules on /games/, mismatched scoring text (Mystery's -6 vs -8 per move),
   stale version numbers on any page.

## Notes for whoever continues
- Helpers live in the session scratchpad (bump.sh, full.sh); if they are gone: bump = sed the old version to the new
  across *.html/*.js/sw.js, then run build/ballast.py, tools/bigger-build.py, copy/apply.py, review/teachers-menu-patch.py,
  tools/ink-link.py, tools/lineup.py. Suite: `node tests/run.js && node tests/history.js && node tests/screen.js &&
  node tests/repeat.js && node tests/iphone.js` on a clean `git archive` copy.
- iphone.js needs Playwright's WebKit (`npx playwright install webkit && npx playwright install-deps webkit`).

## Progress
- 0.15.76 RELEASE READY: 78ec9b4.
- 0.15.77 (in progress): items 1, 2 and 7 done. Home features Daily Voyage, Ballast, Atlas, Mystery; Crossings,
  Dead Reckoning, Logbook and Bigger? are `quiet` in site.js GAMES (off the home page, Today's games and next-game
  buttons; pages, saves and streaks unchanged) and sit under "More games" on games/ (section id more-games). The Daily
  Voyage already has their stops (Pin, Bigger, Crossing, and Logbook in the rotation). Item 7: Mystery's text (6 a
  move) matches the code (checked: 4 moves, 1,000 to 978 with a 2-point tile bonus); no old Voyage rules on games/;
  every page is on one version.
- Item 4 done in 0.15.77: the shared streak line shows "1 of today's 4 played" and a medal for all four.
- Still to do: item 3 (Mystery Quick by default: many tests assume Tiles first; set it for new players only),
  item 5 (Fathoms rarity: needs a
  server to count other players' picks, so a proposal unless a fixed estimate is acceptable), item 6 (Ballast tower
  snapshot share card: Ballast already shares a picture of the stack; make it the tower at its tallest).
