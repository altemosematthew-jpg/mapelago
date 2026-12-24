# A Monday, a Wednesday and a Saturday of every game, played (0.15.90, 24 December 2026)

`node tools/playthrough.js` plays No. 45 (Monday 28 December 2026), No. 47 (Wednesday) and No. 50 (Saturday 2 January 2027) on
the real pages. It pins, taps, types, slides and drops as a player does, and reads the score from the page. No answers are in
this file.

**The nine players are modelled, not real people.** What they know and how long they think is a stated guess, written out below.
What the game asks, accepts, scores and makes them wait for is its own. A run repeats exactly, except that Ballast's figures
move a little (its Saturday median came out at 415 four times and at 430 once). Real players' scores are the test of all of this.

Score: the median of the nine players, then the lowest and the highest. Played: the median number of answers, guesses, pins,
slides or countries. Time: the median, in minutes and seconds.

| Game | Mon, No. 45: score | played | time | Wed, No. 47: score | played | time | Sat, No. 50: score | played | time |
|---|---|---|---|---|---|---|---|---|---|
| Daily Voyage, of 100 | **86** (53 to 89) | 4 answers | 0:48 | **76** (37 to 92) | 4 answers | 0:44 | **50** (25 to 94) | 4 answers | 0:44 |
| Crossings, of 1,000 | **1,000** (600 to 1,000) | 2 guesses, 1 of 9 took a hint | 0:28 | **1,000** (600 to 1,000) | 3 guesses, 2 of 9 took a hint | 0:42 | **900** (600 to 1,000) | 5 guesses, 4 of 9 took a hint | 1:10 |
| Mystery city, Quick, of 1,000 | **600** (400 to 800) | 3 pins | 0:46 | **400** (90 to 600) | 4 pins | 1:01 | **325** (87 to 775) | 4 pins | 1:01 |
| Mystery country, Quick, of 1,000 | **1,000** (200 to 1,000) | 1 pin | 0:16 | **400** (200 to 800) | 4 pins | 1:01 | **100** (84 to 775) | 5 pins | 1:16 |
| Mystery city, Tiles, of 1,000 | **726** (593 to 886) | 3 pins, 13 slides | 0:55 | **816** (424 to 832) | 3 pins, 12 slides | 0:54 | **567** (444 to 684) | 3 pins, 13 slides | 0:55 |
| Mystery country, Tiles, of 1,000 | **936** (691 to 936) | 1 pin, 13 slides | 0:25 | **942** (578 to 942) | 1 pin, 12 slides | 0:24 | **667** (420 to 884) | 3 pins, 13 slides | 0:55 |
| Atlas, of 7,000 | **4,593** (2,216 to 5,658) | 6 answers | 1:31 | **4,000** (1,235 to 5,000) | 5 answers | 1:24 | **1,000** (0 to 2,929) | 3 answers | 1:10 |
| Ballast, points | **910** (865 to 1,180) | 41 countries, 6 levels | 6:00 | **625** (415 to 865) | 30 countries, 4 levels | 4:16 | **415** (300 to 485) | 24 countries, 3 levels | 3:17 |

## The same players on the live site (0.15.87), where the tool can play it

| Game | Mon, No. 45: score | played | time | Wed, No. 47: score | played | time | Sat, No. 50: score | played | time |
|---|---|---|---|---|---|---|---|---|---|
| Daily Voyage, of 100 | **62** (32 to 82) | 5 answers | 0:55 | **80** (52 to 93) | 4 answers | 0:44 | **71** (45 to 74) | 4 answers | 0:44 |
| Crossings, of 1,000 | **900** (700 to 1,000) | 2 guesses, 4 of 9 took a hint | 0:38 | **850** (700 to 1,000) | 3 guesses, 4 of 9 took a hint | 0:47 | **900** (550 to 1,000) | 6 guesses, 4 of 9 took a hint | 1:24 |
| Ballast, points | **1,030** (890 to 1,410) | 57 countries, 6 levels | 7:38 | **1,010** (490 to 1,310) | 56 countries, 6 levels | 7:44 | **980** (680 to 1,260) | 56 countries, 6 levels | 7:42 |

The live pages of Mystery and Atlas lack what the tool needs, so they are left out. The puzzles behind the two tables differ:
from No. 45 the release deals its own.

## What it shows
- **Every game is harder on Saturday than on Monday.** On the live site the Daily Voyage's Saturday came out easier than its
  Monday, and Ballast's three days were the same length.
- **One day is one puzzle.** Mystery city in Tiles came out kinder on this Wednesday than on this Monday. Twelve weeks, averaged,
  are in review/difficulty.md, and there every game climbs from Monday to Saturday.
- **Crossings stays kind early in the week:** the median player gets the full 1,000 on this Monday and this Wednesday. A hint holds
  the score to 600, and more players needed one on Saturday.
- **Ballast is shorter.** The spec asked for a slightly shorter run, and Monday's is about a fifth shorter. Wednesday's and
  Saturday's are shorter still because they are harder: the lives go sooner. The site's standard is two to four minutes.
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
