# Final audit before deployment (3 Dec 2026, No. 20)

Everything agreed in earlier rounds, checked against the code. DONE = built, tested and in the release; PARTIAL = part of
it is in; NOT DONE = not built (with the reason). Items that later rounds retired (Voyage, the two Bigger pages) are
marked as such.

## Round 1: the mystery city game
| Item | Status | Where |
|---|---|---|
| 1.1-1.3 layout and bugs; A, the stuck board ("Board full: drop your pin") | DONE | stage 1; one-screen layout from 0.15.25 |
| B, "city" everywhere; "Right country, now find the city"; end card points to the country game | DONE | stage 2 |
| 9.1 play-first onboarding | DONE | stage 2; first move under 10 s in every game (tests/screen.js A) |
| 2.1 scoring curve; C, a clue after every miss | DONE | stage 3 (simulated, review/scoring.md) |
| 3.1 merge pop, 3.2 sound and mute | DONE | stage 4; the sound button is on every game |
| 5.1 streak freeze, 6.1 share | DONE | stage 4 |
| D, obscure cities fair | DONE | led to 2.3 "Ask the turtle" (round 2, stage 1b) |
| E, 5 pins | NOT DONE (proposal, advised against) | |
| F, Quick mode | DONE | built later (0.15.12), with its own share and a "play again in Quick" offer |
| canonical, og:url on mapelago.com; accurate sitemap dates | DONE | no github.io address left; sitemap dates set from each page's last change (0.15.70) |
| Before/after screenshots and changelog | DONE | delivered with round 1 |

## Round 2: items 1 to 8
| Stage | Status | Notes |
|---|---|---|
| 1. Getting-closer heat indicator (word, emoji, warmer/colder, earlier pins with km, colour-blind-safe, heat squares in the share) | DONE | both Mystery modes |
| 1b. 2.3 "Ask the turtle" region hint | DONE | Mystery city; Mystery country has no use for it (the answer is the country) |
| 2. Trust (13.1, 14.1, 15.1, 12.3, 16.1) and the review file | DONE | review/data-changes.md |
| 3. Broken things (10.1, 16.2-16.6, 11.4, 13.5, 17.x) | DONE | Voyage parts retired with Voyage on No. 14 |
| 4. Automated tests (19.1) | DONE | tests/run.js, history.js, screen.js, repeat.js, and from 0.15.69 iphone.js |
| 5. Streaks and saves in all seven games (5.1-5.4): freezes, ends-at-midnight note, 30-day calendars, save code | DONE | plus one site-wide streak |
| 6. Graphics and appeal, home page with a card per game and Today's games (16.5) | DONE | the Ink & Lantern look replaced Chart room by your decision (0.15.60) |
| 7. Sharing and being found (18.1-18.7) | DONE | 18.8, a page per day for challenge links, was a proposal and is NOT DONE |
| 8. More to do (7.1, 7.2, 13.4, 15.5, 14.3, 4.2 facts) | DONE | the 60 days of city facts went live in 0.15.4 after review |
| 8. "See this land through time": new eras (1990, 1938, 1885) | NOT DONE | needs a sourced table; unreviewed facts stay out |
| Round-2 leftovers: Stamps reload hid the right answer | DONE (0.15.70) | it now says the last question, its answer and your pick |
| Round-2 leftovers: Mystery country coach, sound, scoring, archive | DONE | shared with the city game since the Mystery merge |
| Round-2 leftovers: Voyage points not saved | RETIRED | Voyage retired on No. 14 |

## Data and fact corrections
| Item | Status | Notes |
|---|---|---|
| Fact-checked country data (languages, areas, names) | DONE | from No. 14 to No. 18, each with its source (review/data-changes.md) |
| Source-checked country pack and history blocks | DONE | Crossings, Logbook, clue types |
| City populations: one definition (UN WUP 2025 urban areas) | DONE for every city figure shown | Macau withdrawn (wrong urban centre) |
| Fathoms depth order on the UN definition | PARTIAL | figures are no longer shown; the order still uses the older largest-city sizes until the full WUP 2025 file is in the repo |
| review/facts-to-check.md (Ho Chi Minh City, Matola, Burundi and others) | NOT DONE: waiting on your review | not changed on a grader's word alone |
| Iztapalapa and Qarchak swap candidates; Duet's source lines for the city facts | NOT DONE: your decision | |

## Ballast
| Item | Status |
|---|---|
| Shapes, physics, naming bonus, 30 levels, stars, voyages, Daily, share, site wiring | DONE |
| Scorecard fixes (P1 1-9, scorecard 3 and 4 bugs) | DONE, each with a test |
| Captain's run share text | DONE (0.15.70) |
| A physical (not only drawn) list on hard levels | NOT DONE: a physics change would move the scores and the bot numbers |

## Other open notes
| Item | Status |
|---|---|
| Logbook: one country in two questions on the same day | NOT DONE: 5 of 828 days, the first on No. 121; fixing it means rebuilding the schedule, and the build does not reproduce the shipped one |
| Logbook: a stray tick | Not found |
| Common English city names | DONE in Mystery city and Bigger?; Dead Reckoning still shows "Nizhniy Novgorod" (renaming it would change how its past days read, which the tests protect) |
| review/ and tests/ published with the site | Your decision (search engines are told to skip them) |
| Eighth game, 18.8, 19.4 visitor counter | Proposals; counting is on with Cloudflare Web Analytics since 0.15.5 |
