# Plan (from Matthew, written so a fresh session can carry on)

Branch: `claude/charming-bardeen-967w66`. Never push to main or make anything live without Matthew's OK. Each release:
bump the version (sw.js and every `?v=`), run the full suite once (tests/run.js, history.js, screen.js, repeat.js,
iphone.js), push, report "RELEASE READY: <sha>" with updated scores (review/scores.md). Rule changes start at a puzzle
number at least two days ahead; saves, streaks and past days from every release keep working; nothing unreviewed goes live.

## 0.15.96 (1 January 2027): scorecard 7, each finding checked against the code. Branch `claude/above-nine`, not live
Every rule change starts at **No. 59, Monday 11 January 2027** (`MXS.nine` in site.js; `data-from="nine"` and `[[from nine|...]]` in the copy).
Nos. 1 to 58, saves, streaks and archive days keep their rules. Includes the five Mystery city swaps below. Ballast's lean is not in it (it is still
on the local branch `ballast-lean`, which used the number 0.15.95).
- **Ballast.** True: one country on the deck could reach the line on every level 1 and 2 and on 71% of levels 3 and 4. From No. 59, in the Daily,
  only a country resting on another one counts ("rest it on another country"). Simulated plain player, levels 1 to 4 cleared: 88/93/81/60% before,
  83/69/69/57% after. The right name turns green (it was red), Continue takes Drop's place so nothing moves (both on all days), How to play says two on a Saturday.
- **Crossings.** True: a guess on another shortest route cost 100. From No. 59 it is free, one country on the usual way is closed each day
  (crossings-closed.md), and the shared text says how the crossing went.
- **Daily Voyage.** From No. 59 one voyage to one place, named at the start. The first three stops are worth 15 (8 on a second try) and each one won
  narrows a ring on the last map (3,200, 1,800, 900 km), which is worth 55. The place is never in the ring's middle. The city stop's map shows
  a quarter of the world, not half. Four cities under one marker was already mended from No. 52.
- **Mystery.** From No. 59, Quick: 800 for finding, 200 for naming it from four, a miss 150 (170 on a Saturday). The continent comes first, and
  a clue that a pin in the right country has already answered is skipped. Tiles is one link under the game. In Tiles nothing about the scoring changes.
  Not reproduced: the "swipe up" tip was right on all 20 boards tried.
- **Atlas.** True: the word and the score came from two different lists. From No. 59 one rule, the same every day: the fewer readers the answer's
  Wikipedia page has, the deeper, 100 to 1,000, no exceptions (atlas-reads.md). "Rare pick" is gone. Eswatini shows Mbabane and Equatorial Guinea Ciudad de la Paz;
  Lobamba and Malabo are still accepted.
- **Other players' results:** a plan only, players-plan.md. Nothing is built.
- Tests: tests/nine.test.js. golden.json changes only from No. 59.

## After 0.15.94 (1 January 2027), not released. Branch `claude/tender-curie-d7aatm`, started from the live release
- **Mystery city: five districts gave way to cities of the same country**, each first played on or after No. 223 (June 2027): Yono is now Hamamatsu,
  Dombivli Coimbatore, Najafgarh Vijayawada, Duc Trong Da Lat (same province), Mansilingan Bacolod City. Figures from GeoNames (data-changes.md).
  Lekki stays, as decided in 0.15.90. Test in run.js, W15d.
- No version number yet: the pages still say 0.15.94. Give it the next free one before release (`tools/build.sh 0.15.94 <new>`).
- Ballast's lean is another session's work, on a local branch `ballast-lean` on the Mac, called 0.15.95 there. Do not do it twice.

## 0.15.94 (30 December 2026): the small things left on the list, on top of 0.15.93. Start here, then read the four sections below
**Status, 1 January 2027: LIVE, main at 2030065 (Matthew: "Put 0.15.94 live and continue working on it"), with 0.15.92 and 0.15.93.** The full suite passed on it: run.js 1,400, history.js 81,
repeat.js 10 of 10, screen.js without regressions, webkit.js 10 of 10 pages. iphone.js could not run on this machine (it needs Playwright's WebKit) and last passed on 0.15.93. One go-live brings 0.15.92, 0.15.93 and 0.15.94. No rule, puzzle, score, save or share text changes, so nothing needs a start day. Made by
another session than 0.15.90 to 0.15.93, after those were reported ready.
- **No place lies under the zoom buttons of the Daily Voyage's map.** They sit bottom left, side by side, in the south-east Pacific, the one
  corner where nothing is ever asked. At the top right they lay on Japan and Korea: of the 420 planned days, 9 had their answer under a button
  on a 375 px phone (Nagoya, Kyoto, Osaka, Sapporo), 19 at 320 px. On that map the compass rose moved to the North Pacific and the serpent
  to the sea off Peru (`PINSEA` in daily.js). The test tries all of the game's places on 13 screens.
- **A phone held sideways** shows the pin's whole stop at once: the map beside its question, "Lock in my pin", then the answer. The button was
  150 px below the screen. The other stops start higher, without the instruction line and the strip.
- **Help opens at its first line** in Ballast and Atlas when it is longer than the screen (it opened at "Got it").
- **Ballast works out its cargo faster**: dealing the earlier days again on opening keeps what it has worked out. The growth is still there (on a phone slowed 4 times
  about 0.12 s now, 0.27 s in May 2027, 0.7 s in January 2028; it was 0.16, 0.48 and 1.1). All 21,064 levels of days 1 to 1100, practice and the
  Captain's run are the same as before.
- **Share pictures**: Atlas's asks "How deep can you go?" (it said "To be continued..."); after a Ballast voyage or a practice run there is no picture button any more,
  because there is no result text and the picture came out blank.
- **Words**: "Czechia", not "the Czechia", in Ballast and Bigger?.
- **For keyboards and screen readers**: the Daily Voyage's page has a main heading, "Next up" is 29 px tall (21 before), and Mystery's result opens on "Copy result".
- Dead Reckoning's name stays clear of the sound button at 320 px.
- Tests: tests/small.test.js, called from run.js. Ten of its twelve checks fail on 0.15.93.
- Left as it is: in the Logbook's past days "next" can end 11 px below a 375 x 667 screen (after answer 7 of No. 47).
- **Visitors** (Cloudflare Web Analytics, read on 30 December, a 1-in-10 sample): about 90 page views and 70 visits from 1 to 30 December, mostly on the 5th; the counter works.
  The launch plan (Matthew's doc) now has the better claim on time than more polish.

## 0.15.93 (30 December 2026): the redrawn app icon, on top of 0.15.92. No game changes. Read this, then the three sections below
**Status, 30 December: RELEASE READY is a9548b2, reported to Matthew; it goes live only with Matthew's OK.** The full suite passed on it: run.js
1,388, history.js 81, iphone.js 22, repeat.js 10 of 10, screen.js without regressions. It contains 0.15.92, so one go-live brings both; best before Monday
4 January (the 0.15.92 section says why). Every later commit on the branch is notes only. Matthew, 30 December, on the picture with the old and the
redrawn icon: "Use redrawn icon".
- **One drawing, `favicon.svg`**: the same turtle in the colours of Ink & Lantern. `node tools/icons.js` bakes the pictures from it: icon-180
  (iPhone home screen), icon-512 and icon-1024. Against the picture Matthew saw, only slips of the pen are mended: a dark line along the lower
  edge, two strokes across the face, strokes that left the turtle's outline, and two on each back flipper that ran together.
- **In a browser tab** (up to 40 px) the same drawing leaves out its fine lines and has a lighter sea, or it was hard to make out in a dark tab.
  Firefox drew a black bar across the shell at 16 px, in the old icon as well; that is mended. Both Mystery pages put a second icon, the old
  turtle, in the tab by script, and Firefox showed that one; the script line is gone.
- **The small turtle beside each page's title** has the icon's colours too (ink.css, last lines; the standard look only). Until now it had the old
  icon's colours on 16 pages and a third, pale set on Mystery, Atlas and the Logbook.
- **Every address of the icon ends in `?i=2`**, in the pages, the manifest, sw.js and tools/hints-build.js: browsers and installed apps keep an icon
  until its address changes. It is not the release number, because an installed app would then report a new icon at every release. After a change to
  the drawing: `node tools/icons.js 3`. Check W20A guards the addresses, the sizes, that the baked pictures are today's drawing, that a new
  drawing gets a new number, that no script adds another icon, and the turtle beside the title.
- **Who sees it when.** In a tab: on the first visit after the release (seen in Chrome and Firefox), and offline as well. Installed in Chrome on a
  computer: Chrome says "App update available" and changes the icon once the player agrees. On an iPhone's home screen the old picture stays; so does
  it on Android, where Chrome takes over a new picture by itself only if it differs by less than 11 % (this one differs by about a third). Whoever adds
  Mapelago from now on gets the new one everywhere.
- **No "maskable" picture for Android's round icons, on purpose.** One was made and taken out again. An installed app that gets its first one makes Chrome
  ask "Review icon update" with the old turtle twice and a button "Uninstall app": once in Chrome 158 to 161, again and again in Chrome 162 (read in
  WebApkUpdateManager.java and run from it, not seen on a phone). So a new install on Android has the square on a white disc, as before. Look again when
  Chrome has changed that.
- **The iPhone app** (branch `ios-app`, another session's work) has its own redraw of the turtle, on a lighter sea. This release does not touch it.
  Tried on a copy: its `tools/build-web.py` takes this release as it is, and its 49 browser tests pass with it.

## 0.15.92 (24 to 29 December 2026): richer pictures in every game, on top of 0.15.91. Read this, then the two sections below
**Status, 29 December: RELEASE READY is 09b5b32, reported to Matthew; it goes live only with Matthew's OK.** The full suite passed on that commit:
run.js 1,381, history.js 81, iphone.js 22, repeat.js 10 of 10, screen.js clean on the day itself and on Nos. 54, 57 and 60. What came after it
on the branch is notes only. Best before Monday 4 January: one flaw it mends (Ballast's "Next" box lying over the
waiting country) shows on levels of the steeper week that starts then.
Matthew, 24 December: "can you also look at making the game look even better and maybe look at making graphics even better".
The same Ink & Lantern style, drawn in more depth. Only the standard look changes; the other five looks were compared screen by
screen with 0.15.91 and are the same, but for the side of Ballast's "Next" box and its reworded line, Mystery's map sheet on small and
sideways phones (all below), and the browser bar, dark until the page's script runs. No rule, puzzle, score, save or share text changes,
so nothing needs a start day.
One wording change: Ballast's instructions say "load line" where they said "dashed line", because the line is now a flagged rope
with that name on a tag.
- **Maps are inked sea charts** (chart.js, new, about 13 KB, loaded after the map data and only where a map shows): dark coast, pale
  shallows, pen strokes, a compass rose, a ship, a whale and a serpent in open ocean. Pins, answer flags and the dashed line between
  them are drawn alike in the Daily Voyage, Mystery, Crossings, Bigger? and Dead Reckoning. `MXChart.paint(canvas, view)` is the painter.
- **Ballast is a scene** (the block "the inked scene" in ballast.js): sky, sea, a wooden ship that leans and sinks with its load,
  countries cut from chart paper, weather by level. The physics, pieces and names are untouched. The "Next" ticket hangs on the
  side away from the waiting country; before, it lay over it on some levels of the steeper week.
- **Home page and pictures** (tools/ink-art.py, tools/inkpen.py, tools/inkscene.py bake them; a second run gives the same files): the Daily
  Voyage's chart with its ship, thirteen new game pictures, a "Done" stamp on a finished game.
- **Finishes** (finish.js, new, loaded late): Crossings inks the finished route over its map and still names every other guess in sight
  (small, on their own countries, or tied to them by a line); every finish has a worn rubber stamp; Atlas's rank and Mystery's points stand on a tag. The Daily Voyage's
  four stops are a strip of sea chart with a ship that sails on with you. On a desktop Crossings' result stands above the list of
  guesses, so the stamp and "Copy result" are in view. The route goes on drawing itself when a phone's keyboard closes meanwhile.
- **Atlas** hangs its answers in the deep (tools/ink-sea.py: ink/deep.svg, boat.svg, marks.svg, sounding.svg); emoji on the pages are inked
  drawings (tools/ink-kit.py), while the characters stay for screen readers and copying.
- **Share pictures**: the Daily Voyage's sea, Crossings' own chart of the day with only its two ends named (`MX_SHARE_CHART` in
  crossings.html), Atlas's soundings over the deep, Ballast's ship. Mystery shows the player's own pins on a strip, one stone per pin by
  how hot it was, never the way; after a loss it names the closest distance, as the shared text always has.
- **Files**: every drawing in ink/ is fetched with the release number in its address (`inkPic` in site.js, `?v=` in ink.css, sw.js and
  fathoms.html; build.sh bumps them), so nobody sees a saved old picture after a release. A page whose ink.css fails to load is plain
  but whole: what hides or places a new drawing is in the page itself (checks W19J and W19K).
- **Link previews** (the picture a chat app shows for a link): ten of the twelve were still the white cards of November, and Mystery city
  had none of its own. All thirteen are drawn in the inked style now by tools/og.js (`og-*.jpg`, 1200 by 630, under 70 KB). The old `og-*.png` stay for links already posted.
- **Browser bar and the installed app's start screen** are dark from the first moment in the standard look (they were light blue until
  the page's script ran). The app icon is still the light blue turtle in this release; the next one, 0.15.93, changes it.
- **Mystery's map sheet fits every phone** (check W19L). On an iPhone SE the lower half of "Drop the pin here" was cut off, and with
  Safari's bars open all of it; at 320 px the world's right edge was cut too. The map now leaves room for its button (`svh`, the
  visible screen, in place of `vh`), and all dialogs are held to the visible screen the same way. On short screens the two zoom
  buttons stand side by side, off the world; on low, wide ones (a 360 px phone held sideways) one above the other beside it, or "+" lay
  on New Zealand. Held sideways, the title, the clues and the button stand beside the map (the button was half
  or wholly out of sight on every phone held sideways). Left: on the first iPhone SE (320 by 454 with Safari's bars), and at 667 by 287,
  the year picker lies on the tip of South America until the map is zoomed. When a small phone is turned with the map open, the map fits its frame again (it
  kept the size of the other way up). This holds for all looks.
- **Mystery's map keeps up with the fingers** (check W19O): after a zoom or a drag it is painted in short steps, and the old picture stays
  until the new one is there (`paint(canvas, view, when)` in chart.js). A painting under way is always finished; the next one waits for a
  rest of 110 ms, or starts at once when the old picture no longer fills the frame (`MxOut`, `MxNext` in city.html and country.html). So
  while the zoomed map is swiped about, 1.6 % of it is bare sea against 9.2 % on 0.15.91 (one long drag: 0.3 against 7.1 %). On a phone slowed 4 times nothing holds
  the page longer than about 55 ms (in one go it was 150 to 330), and the map opens in 0.3 s against 0.6 s on 0.15.91: the paths
  that only the other five looks draw with are made when one of them draws. Picking the standard look on a page opened in another one
  brings the inked map at once.
- **Also mended**: the Logbook's answer map coloured wrong options too (7 of 10 on Nos. 18 to 22); it now shows the right one and
  what its note names.
- **Turning the phone or resizing the window** repaints the Daily Voyage's map, and the pins stay on their spot (they stood 30 degrees off).
  Atlas's answer card gives up the room for its map once, after three seconds, when the map can't be loaded (it changed its layout
  every three seconds). Both in check W19N.
- **A page in view over midnight** opens the new day only once nobody has touched it for ten minutes, so whoever finishes at 23:58 keeps
  the result (`MXS.newDay` in site.js; Mystery has its own copy of the rule, it used to jump at 00:00; check W19M). A game under way is
  left alone, as before. Atlas keeps its result and says that a new day is here, as before.
- **In Ballast nothing covers a small country**: animals stand behind the cargo and peep over it, and the ship's mast, lantern and pennant
  pale while a country waits in front of them (`paintMast` and `sc.pale` in ballast.js, check W19N).
- **The Mystery country picture shows no real land** (`country()` and `nowhere()` in tools/ink-art.py): the first drawing was Madagascar, the
  answer of No. 54. Keep it that way; any real country is some day's answer.
- Weight, measured on a first visit: 25 KB more on the home page, 34 to 46 KB on a game page, most of it fetched after the game can be
  played. Every game is still ready in under 1.8 s on slow 4G (limit 2 s).
- Everything respects reduced motion and stops when it is out of sight or the tab is hidden.
- Smaller things: the home page's ship stands clear of the countdown (W19O); with enlarged text the "Done" stamp stands below a long name; the link back from an old day has the look's own colour (it
  was the browser's blue); the drawings round Mystery's world keep off its rim and off the year picker.
- An accessibility checker (axe-core 4.14, 19 screens, then 46 less visited ones) finds the same on this release as on 0.15.91. Both findings are old: the Daily
  Voyage's page has no main heading (h1), and the "Next up" link is lower than 24 px.
- Found by the last review and mended (check W19P): after a wrong answer on a voyage of Ballast the crate that waited was drawn in the
  country's shape, a style for Mystery's clue tiles made the numbers in How to play's table unreadable, the small map on Mystery's
  finish cut the head off a pin or the flag that stood at its top, and a guessed Liechtenstein or Monaco lost its name on Crossings'
  finished map. In Ballast the sign "Load 1 more" now hangs behind the country that waits and beside its "Now", which is left out where it
  would lie on the sign.
- Known and left: at 3x in software drawing Ballast makes 32 to 35 frames a second against 40 to 42 before; at the suite's own setting it
  is level with 0.15.91. On a phone slowed 4 times Crossings and Ballast are ready 0.2 to 0.3 s later than before,
  and while Mystery's zoomed map is flicked about quickly 12 to 14 % of it is bare sea (9 % before), but no frame takes longer than 50 ms (67 to 133 before).
- For the next release, all of it on the live site too: Ballast and Bigger? say "the Czechia" (`tn` in ballast.js and `the()` in bigger.js look
  for "Czech", meant for "Czech Republic"); on a 375 px phone Nagoya, the Daily Voyage's pin on No. 61, lies under the map's "−" button, so
  that pin needs a zoom or a drag first; held sideways, "Lock in my pin" is below the screen, and the help of Atlas and Ballast opens
  at its foot; the picture shared after one of Ballast's
  voyages names neither the voyage nor the score, and its seal is empty; on a 320 px phone the title of Dead Reckoning's past days lies over
  the sound button; in the Logbook's past days the "next" button can end just below a 375x667 screen (11 px, after answer 7 of No. 47).
- Seven reviewers (agents) compared the release with 0.15.91; the weekly usage limit stopped them on 24 December before their last
  round. Three more looked at it on 29 December: the painter that works in steps, a week of play on small phones, and what changes for
  people who already play. The last one found no changed rule, puzzle, score, save, streak or shared text: 36 of 36 rounds begun on
  0.15.91 go on, and 63 of 63 copied results are the same. Everything all ten found is settled: mended and listed here, or left as listed here.

## 29 December 2026: 0.15.91 is live, and the steeper week starts on No. 52 (Monday 4 January 2027)
- **Live since 04:13 UTC on 29 December**: merge commit eae724a on `main`, the same files as f2f8abd on the branch, on which the full
  suite passed (run.js 1,315, history.js 81, iphone.js 22, repeat.js 10, screen.js clean). GitHub's deployment of it succeeded.
- Matthew wrote "Put 0.15.91 live" on 29 December. The start planned for No. 45 (Monday 28 December) had passed, so it moved
  to the next Monday, as this file said it should: `STEEP` in site.js is 52. It is the only change of rule or date in the
  release, and it keeps the version 0.15.91, because the build with No. 45 (7753f82) was never live.
- **One fault found on the way and fixed:** on one day in five Crossings' finish ran 4 to 29 px past a small phone's screen
  (375 x 667) and cut off the line about today. 0.15.90 had made the finish map taller (190 px there; 0.15.87 has 150). The map
  now takes what the screen has left, 150 to 280 px, and a name with no room nearby looks further to the sides. Nos. 45 to 124:
  the finish fits on 375 x 667 every day, and no name is covered or cut from 320 px wide up to a desktop.
- It slipped through on 24 December because `tests/screen.js` plays only the day it is run on. `DAY=57 node tests/screen.js [game]`
  now plays any day: run a few before a release. The five games fit on every day from No. 45 to No. 63.
- **Nos. 1 to 51 are what the live site (0.15.87) deals.** The suite's fingerprints of all ten games match the live copy on every
  one of these days. Nos. 45 to 51 were also played on both versions with the same moves, by a good, a middling and a bad
  player: the same points and saves in the Daily Voyage, Crossings, Atlas and Mystery, and every one of 538 countries dropped in
  Ballast came to rest at the same height. A week of live saves opens with the same streaks, and 77 rounds begun on 0.15.87 and
  finished on this build (Nos. 45 and 46 of every game, No. 47 of three) end with the same points and saves. Three corrected facts in Mystery show before
  No. 52: Macau's population on its finish card (No. 46), Ufa's continent, now Europe (No. 48), and Shah Alam's size (No. 51).
  Mystery country No. 51, Australia, can be found now; on 0.15.87 no pin could find it.
- The twelve weeks from No. 52 were measured again (review/difficulty.md, review/playthrough.md): they still climb from Monday to Saturday.
- Every rule after this one starts at its own number, two days ahead or more.
- To undo the release: `git revert -m 1 eae724a` on `main`, then push (review/how-to-go-live.md).

## 0.15.91 (24 December 2026): the last points of Item W, on top of 0.15.90. Then read "State at 0.15.90"
Item W (below) was carried out in 0.15.78 to 0.15.86. Every point of it was checked again on the pages on 24 December, on
phones from 320 px wide and on desktops. These were still open and are done here. No rule, puzzle or score changes, so
nothing needs a start day of its own.
Order of the releases: 0.15.90 is eb6851d; this one is a single commit on top of it; the visual pass is 0.15.92, by another
session, on top of this commit. Merging this one puts 0.15.90 live with it. Then read "State at 0.15.90" below.
- **Atlas says how rare a pick is** ("A rare pick, by our estimate."): the fixed estimate Matthew called fine. It is worked out
  from how well known each country is. Nobody's picks are counted, and the page says so. **For Matthew: the three lists of
  countries in review/atlas-rarity.md are our own judgement; please look them over.**
- **The Logbook's first 22 days can be reached again**, from a link at the foot of the Daily Voyage. The list there shows those 22
  only (the later ones led straight back to the Daily Voyage), and the page no longer promises a new logbook every day.
- **The old Logbook's year slider starts at its left end.** It started in the middle, where "Lock in" pressed without sliding
  scored on 4 of the 55 slider questions of those days.
- **Mystery's share picture is a JPEG** of about 0.12 MB, as in the other games; it was a PNG of 0.9 MB.
- **Bahrain and Micronesia have a finer outline** (tools/outlines.js, from the same map maker's detailed map). A pin on the archived
  No. 27 (Bahrain) can read up to 4 km differently; of 6,000 pins tried, none changed between found and missed.
- **Crossings: every name on the map can be read** (W3, "keep every route label"). On about one finish in four (live too) one name lay
  on top of another, "Honduras" under "Nicaragua": widths were measured in the page's font, not the map's, a third too narrow, and
  a name without a free place was printed small on top. Each name now takes the nearest free place, tied to its country by a short
  line if it had to move; names keep their places while you play. Nos. 45 to 124 on five screen sizes: no overlap, nothing cut.
- Tarnovo stays off the Logbook's map: neither the 22 old days nor the stop up to No. 200 ever asks it.
- `tools/build.sh OLD NEW` no longer rewrites the notes that say in which release a thing came in.
- Tests: tests/leftovers.test.js, called from run.js.
- **Ballast's frame-rate check is noisy, not the page:** one 3-second reading of the same page ranges from 37 to 54 on a quiet machine,
  and the floor is 45. If it fails, run live and the new version in turn and compare the medians (24 December: 54 to 55 for both).
  Taking the best of three is no fix: a page a third slower passes too.

## State at 0.15.90 (24 December 2026)
- 0.15.88 and 0.15.89 were never merged; 0.15.90 replaces both and goes live inside 0.15.91. Merging to `main` = going
  live (GitHub Pages). Never do that without Matthew's OK, given in the chat for that release.
- **The steeper week starts at one number: `STEEP` in site.js (No. 52, Monday 4 January 2027).** Every page reads it as
  `MXS.steep`; the wording reads it too (`[[from steep|...]]` and `[[until steep|...]]` in copy/copy.json; `data-from="52"
  data-steep` and its `data-until` half in the pages, which copy/apply.py renumbers). Once it has begun the number never moves again.
- Days 1 to 51 are frozen: tests/golden.json holds a fingerprint of each one, and Nos. 14 to 44 were played on the live site
  and on this release with the same moves (24 December): the same puzzles, points and saves in all five games. The only
  differences are labels ("Episode 30" is "No. 30") and three corrected sentences.
- **What 0.15.90 changes** (0.15.89's list is below it):
  - Atlas: no trick prompts (review/atlas-prompts.md): no prompt whose answers mislead, no two prompts in a day with the same
    answers, every prompt has a 1,000-point answer, and days ranked by area use the UN's figures (`MXAREA`).
  - Daily Voyage: the pin follows Matthew's rule again: 200 km off is about half marks, stricter on Saturday. 0.15.89 had
    one rule all week (half marks at 350 km). The plan's 420 pins were checked against GeoNames (Zhongshan and
    Exuma were in the wrong place) and against the site's own shapes (Panmunjom's label named the wrong Korea). From No. 52 the
    voyage opens with Bigger and ends on the pin, its hardest stop on 401 of 420 days (scorecard 6: "the last stop is the hardest").
    The plan also keeps away for a year what the days before it asked. No pin lies within 25 km of another from the last 120 days. The pin can be placed with the arrow keys.
  - Mystery: a round in either mode counts as today's game everywhere; Saturday's Quick miss costs 225 from No. 52, so a find
    on the fifth pin still beats a loss; the climate clue says the latitude band, which is what it always measured; the city
    list was checked from No. 46 (continents, coast, languages, sizes, eight entries that were not cities: see
    review/data-changes.md); no country comes back within 95 days (it was 59) from No. 214.
  - Ballast: a run is shorter, 33 countries over an average week against 59 for the same test player (loads of 4, 5 from level 5,
    6 from level 9; the line climbs faster and stops at 65% of a load's size, because without a stop no load at level 10 could be
    cleared, and at half of it on level 1, where Chile or Argentina had pushed it to 73% on a dozen days a year); each country waits beside the ship, so level 1 needs aiming; two lost to the sea no longer make a small load
    impossible; a full name typed counts on Continue.
  - Crossings and Ballast: the country typed in full comes first in the list.
  - Found by a last look with fresh eyes, all live too: a page left open overnight now opens the new day when you come back
    (the home page said "Done for today" the next morning), never in the middle of a game (MXS.newDay in site.js); Ballast's
    board no longer covers its menu and result on a desktop; Crossings' finish map on a phone keeps every name; the map after an
    answer shows a country across the date line once and large (Russia, Fiji, New Zealand, the United States); Mystery's tiles
    keep their size when the window changes in Quick; the offline page's links work from any address; the Daily Voyage saves
    the site for offline play like the other games.
  - Shared: friend links read right on Saturdays; Quick results on the share picture say "3/5 pins"; "Your streaks" at the foot of every game.
- `node tools/playthrough.js` plays a Monday, a Wednesday and a Saturday of every game on the real pages with modelled players
  (review/playthrough.md); `node tools/difficulty.js` measures twelve weeks (review/difficulty.md).
- Generated pages: `tools/build.sh` after any change to a list, a rule or a text; it runs every builder in the right order.
- WebKit check without Playwright's build (its download hosts are blocked here): `apt-get install webkit2gtk-driver xvfb`,
  then drive MiniBrowser through WebKitWebDriver.
- Left over, none of it urgent: Mystery city's Mondays turn hard from No. 605 (July 2028), when the list runs short of easy
  cities; five coastal questions in facts-to-check.md (Rotterdam, Hamburg, Guangzhou, Jiangmen, Foshan); six
  districts in the city list to swap for cities (data-changes.md; the first is played in June 2027); Ballast's tilt on hard
  levels is drawn, not physical; and Ballast opens a little slower every day, live too, because each opening deals every day
  since No. 1 again (measured with the processor slowed four times: a freeze of about 0.4 s on No. 45, 0.9 s on No. 172 in May
  2027, 2 s on No. 420 in January 2028; half of what it was, since each outline is now measured once). A stored list of the cargo
  already dealt, like daily-plan.js, would end that.

### 0.15.89 (never merged; all of it is in 0.15.90)
- Fixed in 0.15.89: the share picture (a stray comment in 0.15.88's site.js broke it in every game, and made the test suite
  hang; tests/stay.js now stops a stuck page and names it); the hints page (it had shown the wrong city every Saturday and
  Sunday since No. 22, live too); the Daily Voyage's naming stop refused Canada, Nigeria, Norway and ten more; Enter on
  that stop skipped the answer; Atlas refused Vatican City, Montenegro and Kosovo for the euro.
- New in 0.15.89: the Daily Voyage's stops come from a 60-week plan (daily-plan.js, built by tools/daily-plan-build.js):
  nothing repeats, and each week runs from easy to hard. Atlas orders each week's prompts the same way (MxWeek). How to
  play, All games and every "?" were rewritten shorter; a rule that has not started yet is hidden until it does.
- **Australia could not be found** in Mystery country: its number on the map (036) is also the Ashmore and Cartier Islands',
  and the page kept the later one. It is No. 51 (Sunday 3 January 2027). Both Mystery pages now
  take the first shape, and tests/run.js W13b measures every country and city against its own shape.
- Both Mystery maps show the whole world, centred (they were a fifth too wide and shifted left twice). Crossings has two
  columns on a desktop (the box to type in was below the map). Home shows its four cards in one row on a desktop. The list
  under a game leaves out the game you are on.
- The steeper week is now measured, not just set: `node tools/difficulty.js`. Ballast had been flat (a test bot cleared as
  many levels on Friday as on Monday); its deck, line, sea and wind now follow the day (`bite` in ballast.js). Atlas mixes
  easy and hard prompts every day and shifts the mix through the week (`MxMix`), deals each kind evenly, and keeps a prompt
  away for 28 days or more (Nos. 52 to 600).
- City names: 27 gazetteer spellings show their common English form from No. 52 (Helwan, Izmir, Hodeidah), with the letter
  clue to match (`MxE2` in city.html, read by tools/hints-build.js).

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

## Item W (after scorecard 5; Matthew's decision, 5 Dec 2026). One release per step, rule changes two days ahead.
Benchmark: Wordle 9.4, Krillion 8.1. 0.15.77 scored Crossings 7.9, Mystery City 7.9, Mystery Country 7.8, Dead Reckoning
7.7, Daily Voyage 7.6, Fathoms 7.5, Bigger? 7.5, Logbook 7.4, Ballast 7.3, Stamps 7.1, home about 6.5 (doc "Mapelago
scorecard 5").
1. LINEUP, five games: Daily Voyage (front door), Crossings (featured row), Mystery, Ballast, Atlas = Fathoms only.
   Dead Reckoning, Bigger? and Logbook become Daily Voyage stops only: off the home page and menus, their pages redirect
   to daily.html (keep their archives reachable from the Daily Voyage if cheap), their streak days count for the Daily
   Voyage streak (site.js GAMES: give them parent "daily", as Voyage has). Retire Stamps: Atlas = Fathoms only (drop the
   tabs), stamps.html redirects to fathoms.html, Stamps' days count for Atlas (keep parent "fathoms"). No lost streaks.
   Redirect pattern: see bigger-city.html / voyage.html (`if (n >= START && !/^#day-/.test(location.hash)) location.replace(...)`).
2. SITE-WIDE: one shared stats panel and ONE streak line on every result screen, same words; mark every played game in
   every list; "Every game done" only when all are done; one "Today's games" list; fix clipped "City ✓ · Country ✓"
   card text. Real hard days: Saturday actually hard in every kept game and stop (most scored 84-100% on Sat No. 22);
   one hardest day stated everywhere (Saturday).
3. Crossings: spoiler-free share image (route as dots, no names: undo 0.15.67's MX_SHARE_NAMES labels); one rule set
   (100 per guess beyond par; the 4-beyond-par limit in How to play; drop the "250 on No. 16 only" note); keep every
   route label (Guinea vanishes after Mali); shorten long names ("DR Congo"); legend shown in portrait; no stray comma
   at 320 px. iPhone: cap the share image size (about 1 MB now; JPEG or smaller canvas) and keep tests/iphone.js.
4. Mystery: close the map dialog after a find, fit it to the screen at desktop; fix the clue tracker ("32 · 32 NEXT",
   64 skipped) and make the share's clue count match the page; draw the Great Lakes; check facts like Suzuka
   "subtropical" (facts-to-check.md, no unreviewed changes); city share link to city.html (now mapelago.com/#b-mc-...).
5. Daily Voyage: pin map full width at 375 with working zoom (about 325x200 now); one line explaining the share marks;
   one-line reason when a Logbook answer is wrong; name the first stop the same everywhere ("Pin"); Dead Reckoning
   place data in its stop (a borough shown as "capital or famous city", "beside" Mexico City, a "Mine" label); totals
   that don't match rows (314 vs 313).
6. Fathoms: score "halfway" answers consistently (Tuvalu 596 vs 625: MxHalf puts the tiny ten at the middle index; use
   one fixed depth, e.g. 625, for all of them); add Kosovo; How to play matches scoring; full-size Pass button; tiers in
   the share text instead of the fixed line; no touch hint at desktop.
7. Ballast: make level 1 matter (aim, wind or a smaller deck from the start) so a hard day bites in the first minute and
   the session is shorter (a rule change: start two days ahead); keep a typed name when the next country drops (the
   queued question in 0.15.68 keeps the open one; check typing survives); one fail system; replace the native confirm
   box on Menu; clear the stale "Americas" line on Africa levels.
8. Logbook and Bigger? as stops: Logbook year slider starts outside the scoring window, harder distractors, map every
   place named (Tarnovo: add to tools/history-places.js EXTRA only if checked), Dunaújváros accents; Bigger? closer
   pairs on hard days, larger reveal map, redraw Bahrain and Micronesia outlines, remove the stray "Your pick".
Also: Mystery Quick default for new players; Ballast tower share card; Fathoms rarity as a fixed estimate (fine).
Then report SCORECARD READY.

## Item W progress
- W1 0.15.78 (dbc569d): five games; stops and Stamps hand over from No. 24 (tests keep them via window.__mxStay, tests/stay.js).
  Helpers: scratchpad bump.sh (sed version + builders) and full.sh (suite on a git archive copy).
- 0.15.78 live (PR #30). W2 = 95817fd + real redirects, bumped to 0.15.79 (in progress). W2 contents: stats panel and one
  streak line (site.js dailyLine), played ticks (markPlayed), one list on home (today_games returns early when nav.feat),
  Saturday rules from No. 29 (daily.js SAT, crossings satHard, city/country P.sat moves 10 / quick miss 250, fathoms MxLow 0).
- Still to do in W3 (Crossings): short map names (DR Congo), keep every route label (more label spots), legend in portrait,
  320 px comma, share image size cap (JPEG) for iPhone; screen.js "Crossings after four guesses" one-screen fail on long names.
- Then W4-W8 as listed above. Ballast's Saturday bite is in W7. Ballast fps check is noisy on this machine.
- 0.15.79 = 22ccdf8 (merged). (Corrected 23 Dec 2026: mapelago.com is served by GitHub Pages, checked by its response headers; only the branch previews are on Cloudflare Pages, and only they read _redirects.) tests/run.js 1k forbids files starting
  with "_" (a Jekyll rule from GitHub Pages days): drop that rule before adding _redirects. Script + noscript redirects work now.
- W3 (Crossings) in progress: short map names, more label spots, legend in portrait, JPEG share cap. Step 5 also: make the
  Logbook stop fit the phone screen (Matthew, 6 Dec).
- W3 = 0.15.80 (eb09b15), W4 = 0.15.81 (59ced05, merged PR #32): Mystery clue chips (MxSlot: tile value, 📍 for a
  miss, dash for clues shown only at the end), "Clues used, N of 6" after a find, map fits short desktop windows,
  Great Lakes (MxLakes, Natural Earth 1:50m), city shares link to city.html; Suzuka logged in facts-to-check (no change).
- W5 = 0.15.82: pin map full width on phones (3:2) with drag-to-pan once zoomed; Logbook stop's reason line (which came
  first, the year, how many years earlier); key to the share marks on the finish; stop names Pin / Bigger / Crossing /
  Fathoms, Logbook or Voyage in every page's text; Soweto and Ecatepec out of the pin pool from No. 27; Dead Reckoning's
  total is the sum of its rounded rows. The Logbook stop already fit 320x568 and 375x667; a test now holds it.
- W6 = 0.15.83 (Fathoms): the ten smallest countries score a fixed 625 (500 on Saturdays) from No. 27, and the answer
  list sorts by score; How to play and the help match; Pass is a full outline button (.act.plain); the share's last line
  names the rank and the tiers; the first-visit pointing finger shows on touch screens only. NOT DONE: Kosovo. The pack
  (data/countries.txt) has its borders and coast only; Fathoms also needs capital, languages, area and largest city
  from a source, and en.wikipedia.org is blocked from this session. world.js draws Kosovo with no id (cid).
- W7 = 0.15.84 (Ballast): from No. 27 level 1 has a deck 16 narrower, swell from level 1 on Thursday and Friday,
  swell and wind on Saturday (bite() in buildLevel; practice untouched; a bot still clears level 1 on Nos. 24-33);
  a half-typed name keeps its question open when the next country lands (it used to lapse); "Leave this load?" is an
  in-page dialog that holds the ship still (was window.confirm); the menu's cargo line names the level a run waits at.
  "One fail system": left as is (lives in the Daily, stars in Voyages); needs Matthew's view of what to merge.
- W8 = 0.15.85 (Logbook and Bigger? as stops): from No. 27 the Bigger stop's pair is closer through the week and the
  Logbook stop's dates nearer (Saturday's rules unchanged); the stop's reveal map is 150 px tall (was 72); accents on
  Dunaújváros, Sztálinváros, Eisenhüttenstadt (stop and the Logbook archive); Bigger?'s stray "Your pick" label gone.
  Not done, archive-only pages or needing sourced data: the Logbook slider start (history.html is a stop now, no
  slider), Tarnovo on the map, Bahrain and Micronesia outlines (need a better outline source than world.js).
- Leftovers still open: Mystery Quick as the default for new players (many tests assume Tiles first); Ballast tower
  share card. Kosovo for Fathoms needs sourced capital, languages, area and largest city.
- 0.15.85 fix (0dbf5d5): the Bigger? "Your pick" label really goes (a 3px border instead); block-c.txt and
  history-questions.md carry the same accents as history-data.js, so the trace test passes.
- 0.15.86 (leftovers): Mystery City and Country start new players in Quick mode (no saved mode and no saved game;
  anyone who has played keeps Tiles; tests set window.__mxTiles in tests/stay.js to keep Tiles first). Ballast's
  share picture is now the tallest stack of the run, not the last one. Help text says new players start in Quick.
  Still open, for Matthew: Kosovo in Fathoms (needs sourced data), Ballast "one fail system".
- Since then both came with 0.15.88: Kosovo is in Atlas, and Ballast has one fail system, hearts everywhere. 0.15.91 closes the
  last open points; see the top of this file.

## Open for Matthew (8 Dec 2026; scorecard 6 running, no site changes until it returns)
Ballast "one fail system". Today a load fails two ways (3 overboard, or the stack below the line when cargo runs out),
and the Daily spends hearts (3 lives) while Voyages give stars. Options:
- A (recommended): hearts everywhere. Voyages also give 3 tries per level, stars unchanged; one meaning of failure
  ("a heart lost"), one HUD, and no save change (stars stay in `levels`).
- B: stars everywhere. The Daily drops lives; each level scores 0-3 stars and the run ends at the first 0-star level.
  Simpler to explain, but a rule change for the Daily (start from a day two or more ahead) and the share marks change.
- C: keep both and only unify the words: "Too much went overboard" and "Below the line" become one "Load failed"
  screen with the reason underneath. Smallest change; leaves two systems.
Kosovo for Fathoms: blocked. Depth is ranked by the largest city's population (`fame`), which the Britannica
facts given (capital, languages, area) do not include; britannica.com is also not reachable from this session.
Needs a sourced population figure for Pristina (and to start from a day two or more ahead, since a new country
changes prompt answer lists).

## Scorecard 6 work list (9 Dec 2026, overnight). Rule changes start from No. 28 (two days after No. 26).
- 0.15.87 (chunk 1, bugs): best line reads only the game's own saved daily results (no claim after a first game, the
  old mx:scores book is no longer used); a game's own stats row hides under the shared one (Mystery showed two);
  Ballast saves the load's overboard count when you leave for the menu and Carry on restores it (save.run.loadLost);
  Atlas 625/500 timing stated the same on All games and How to play (copy/apply.py now matches sections with spans);
  _redirects sends /deadreckoning(.html) and /logbook(.html) to /daily.html with 301s, and 404.html has a script
  fallback; 404 uses root paths for its CSS (the button lost its colour on nested paths), says "Play today's games",
  and its footer has Home. tests/server.js now honours _redirects and serves 404.html for missing pages.
- 0.15.88 (chunks 2 and 3 together: they touch the same files, so they ship as one tested release).
  Phone and copy: the game is called Atlas wherever players see it (fathoms.html keeps its address; the share line says
  Atlas, and a pass has its own share mark ⏭️); seven progress boxes fit at 375 px; a bigger reveal map. Mystery: the
  map stays open after a miss and the toast moves to the top while it is open; every clue so far shows (2 columns);
  Quick keeps the wide layout; Done today only when both modes are done; one difficulty label; copy matches Quick (five
  pins at 200) and "every missed pin costs 150" is gone. Ballast: the naming box and Continue sit above the deck, Space
  never scrolls, Continue closes an open question as unnamed. Daily Voyage: Sail on scrolls to the new stop; the pin
  map is capped on desktop so Lock in stays above the fold; the tan band near 70°N (Russia and Fiji drawn across 180°)
  is gone from the Voyage and reveal maps. Home: one streak sentence, a plain count, "No. N" everywhere. How to play
  describes the five games.
  Difficulty from No. 28 (never live; from No. 52 since 0.15.91, see the top), stated in How to play:
  Mystery country follows the week (MxWk sorts each week's MxPick countries by area: Monday largest, Saturday smallest;
  Mystery city's list already does this by its d rating); Quick opens two clues on Monday and Tuesday (MxQe); the open
  map says "Last pin: X km off, head Y"; 75 km find radius on screens 600 px or less (city). Crossings: par 2 Mon/Tue,
  3 Wed/Thu/Sun, 4 Fri/Sat (lists3, routes from Nos. 1-27 excluded), a hint caps the score at 600, Hard practice.
  Daily Voyage: pin points 25·exp(-km/290) (Saturday 175), the last stop the hardest (H4), closer Bigger pairs, more
  Crossing options on easy days, Logbook single-date events with closer gaps. Atlas: depth takes turns by number (No. % 3:
  1 area, 2 coastline from the CIA World Factbook with landlocked deepest, 0 largest city); shallowest answer 0; Kosovo (Pristina 204,925, Kosovo Agency of Statistics 2024 census; area 10,905
  sq km, Britannica) joins from No. 28. Ballast: Voyages have 3 hearts per level; Daily deck 16 px narrower (since 0.15.89 it follows the day, see the top), loads of
  5+ carry one fewer (line scaled), six choices from level 3, a wrong name -5 (save.run.wrong), Saturday one overboard.
- 0.15.88 fixes after its first suite and the read-only review (workflow wf_eb12db96-cb1, findings against 3e355c4):
  Ballast saves the wrong-name count with the run, the Saturday spare is 1 (it was NaN), the load that drops a country
  keeps the line above the tallest piece and avoids sets an earlier day used, Continue cannot fire twice, the end card
  shows the -5s. Atlas deck no longer repeats within 20 days after Kosovo joined (wa() deals without XK, then adds it
  where it fits; the near-tie rule ignores XK); Kosovo has phone/currency/driving facts (MxPF); a right answer at 0
  shows as right; the answer map is 120 px on screens under 700 px high. Mystery: compact clue cards so a phone keeps
  the board on one screen; one mode counts as played today again for streak warnings and copied results (Done today
  still needs both); the weekday label changes from No. 28 only; Quick copy no longer promises one clue or a fixed 200.
  Antarctica is drawn as it is on whole-world maps (the 180° unwrap skipped it). Daily Voyage: a Voyage stop always has
  four real choices (No. 89 had a window with three), Saturday Logbook gaps 2 to 8 years. Copy: Crossings Saturday and
  par from No. 28, Ballast Saturday and level 3-4 choices, 75 km on phones, "No. N" on the share card, Bigger? schema.
- Left for the next session (not in 0.15.88):
  - (0.15.89: done) Mystery country's weekly order keeps every country at least 49 days apart; the Daily Voyage's naming
    prompts are ordered by difficulty like everything else in its plan; archive replays keep their own day's rules; the
    six choices fit a 375x667 phone (tested).
  - Atlas trick-prompt audit (no prompt whose answer list misleads) not done; the scorecard detail was not available.
  - (0.15.89: done as measurements) The Monday, Wednesday and Saturday comparison for every game is in review/difficulty.md,
    "The steeper week, measured"; `node tools/difficulty.js` prints it again.
