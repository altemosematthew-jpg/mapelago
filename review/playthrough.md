# A Monday, a Wednesday and a Saturday of every game, played (0.15.91, 29 December 2026)

`node tools/playthrough.js` plays No. 52 (Monday 4 January 2027, the first day of the steeper week), No. 54 (Wednesday) and
No. 57 (Saturday) on the real pages. It pins, taps, types, slides and drops as a player does, and reads the score from the
page. No answers are in this file.

**The nine players are modelled, not real people.** What they know and how long they think is a stated guess, written out below.
What the game asks, accepts, scores and makes them wait for is its own. A run repeats exactly, except that Ballast's figures
move a little from run to run. Real players' scores are the test of all of this.

Score: the median of the nine players, then the lowest and the highest. Played: the median number of answers, guesses, pins,
slides or countries. Time: the median, in minutes and seconds.

| Game | Mon, No. 52: score | played | time | Wed, No. 54: score | played | time | Sat, No. 57: score | played | time |
|---|---|---|---|---|---|---|---|---|---|
| Daily Voyage, of 100 | **81** (48 to 87) | 4 answers | 0:48 | **62** (34 to 88) | 4 answers | 0:44 | **50** (0 to 75) | 4 answers | 0:44 |
| Crossings, of 1,000 | **900** (600 to 1,000) | 3 guesses, 1 of 9 took a hint | 0:42 | **900** (600 to 1,000) | 4 guesses, 2 of 9 took a hint | 0:56 | **600** (350 to 600) | 4 guesses, 9 of 9 took a hint | 1:06 |
| Mystery city, Quick, of 1,000 | **400** (200 to 600) | 4 pins | 1:01 | **400** (200 to 600) | 4 pins | 1:01 | **325** (79 to 550) | 4 pins | 1:01 |
| Mystery country, Quick, of 1,000 | **48** (48 to 1,000) | 5 pins | 1:16 | **800** (200 to 800) | 2 pins | 0:31 | **325** (100 to 550) | 4 pins | 1:01 |
| Mystery city, Tiles, of 1,000 | **799** (473 to 868) | 3 pins, 11 slides | 0:54 | **892** (892 to 942) | 2 pins, 12 slides | 0:39 | **570** (523 to 585) | 3 pins, 11 slides | 0:54 |
| Mystery country, Tiles, of 1,000 | **461** (348 to 948) | 3 pins, 11 slides | 0:54 | **942** (742 to 942) | 1 pin, 12 slides | 0:24 | **904** (804 to 904) | 1 pin, 11 slides | 0:24 |
| Atlas, of 7,000 | **3,704** (2,802 to 5,818) | 6 answers | 1:31 | **2,842** (2,141 to 3,957) | 5 answers | 1:24 | **1,917** (394 to 3,000) | 3 answers | 1:10 |
| Ballast, points | **915** (730 to 1,165) | 41 countries, 6 levels | 5:54 | **550** (340 to 815) | 30 countries, 4 levels | 4:15 | **490** (305 to 745) | 24 countries, 3 levels | 3:33 |

## The same players on 0.15.87, the release before, where the tool can play it

| Game | Mon, No. 52: score | played | time | Wed, No. 54: score | played | time | Sat, No. 57: score | played | time |
|---|---|---|---|---|---|---|---|---|---|
| Daily Voyage, of 100 | **74** (60 to 99) | 4 answers | 0:44 | **82** (41 to 94) | 4 answers | 0:48 | **47** (36 to 69) | 4 answers | 0:48 |
| Crossings, of 1,000 | **900** (750 to 1,000) | 3 guesses, 1 of 9 took a hint | 0:42 | **850** (700 to 1,000) | 3 guesses, 8 of 9 took a hint | 0:47 | **850** (500 to 900) | 5 guesses, 8 of 9 took a hint | 1:20 |

The older pages of Mystery, Atlas and Ballast lack what the tool needs, so they are left out. Ballast was played there once, on
Nos. 45, 47 and 50: 56 or 57 countries and 7:38 to 7:44 on each of the three days. The puzzles behind the two tables differ: from
No. 52 the new release deals its own.

## What it shows
- **Every game but Mystery country is harder on this Saturday than on this Monday.**
- **Mystery country runs the other way on these three days.** Monday's is a large country that few of these players know: in Quick
  the median player runs out of pins, and in Tiles it takes three. The rule still does its work over the weeks: a Monday's country
  is known to 75% of such players and a Saturday's to 38%, averaged over twelve weeks (review/difficulty.md).
- **One day is one puzzle.** Mystery city in Tiles also came out kinder on this Wednesday than on this Monday. For the week's
  shape read review/difficulty.md, not one day here.
- **Crossings:** two or three countries to name and 900 for the median player on Monday and Wednesday. A hint holds the score to
  600, and on this Saturday all nine players needed one.
- **Ballast is shorter.** The spec asked for a slightly shorter run, and Monday's is about a fifth shorter than on 0.15.87.
  Wednesday's and Saturday's are shorter still because they are harder: the lives go sooner. The site's standard is two to four minutes.
- **The other games take these players under two minutes.** That is the least certain figure: it adds up guessed thinking times.

## The players
- A player knows a country (can find it, name its neighbours, tell its outline) or doesn't: 90%, 60% or 30% likely by Atlas's three
  tiers of how well known it is. One draw for each player and country, the same in every game and on every day.
- Atlas and the naming stop ask for a name out of nowhere, which is harder than recognising one: at best 43%, 25% or 9% likely by the
  same tiers, less for a harder prompt.
- Daily Voyage: a known place is pinned about 90 km off, or by guessing where in its country it lies; an unknown one about
  1,800 km off. The closer a pair or two dates, the closer the choice is to a coin toss.
- Mystery: the first pin goes on a known country that fits the open clues, larger ones more often; a player who knows none that
  fits guesses among those in the right quarter, continent and coast. After a miss the player goes the way and distance the game
  says, 12% out, and settles on a known country near there that fits the clues so far.
- Crossings: the known neighbour nearest the far side, one time in six another one; with none left, a hint.
- Ballast: each country laid flat over the middle of the deck, give or take 11 units, turned round half the time.
- Seconds for each thing: a tap on a choice 7, a typed name 11, a pin 11, reading an answer 3, a pass 4, a hint 2, a slide 0.7,
  a drop 4, naming a country on the ship 3. The game's own waits are measured, not guessed.
