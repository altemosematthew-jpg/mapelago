# Showing how other players did: a plan (1 January 2027, nothing built)

Scorecard 7 marks every game down for the same thing: a result never shows how other players did. Showing it means
collecting results, which the site says it doesn't do. This is the plan to approve, change or turn down first.

## What the player would see

One line under the result, once enough people have played that day's puzzle:

- Crossings, Mystery, Atlas, Daily Voyage: "Better than 62% of today's players", with a small bar chart of the scores and yours marked.
- Ballast: "Most players reached level 4. You reached level 6."
- Atlas could later add "3% gave this answer". That needs a second count and is not part of the first step.

Below 50 results for a puzzle the line is left out, so that nobody is compared with a handful of people and no single result can be picked out.

## What would be sent

Once per finished daily game: the game, the puzzle number, the mode (Quick or Tiles), and the score rounded into one of ten bands.
No name, no account, no device number, no cookie, no time finer than the day, no answers given.

The server adds one to a counter and keeps no list of separate results. It sees the sender's internet address while
answering, as any server does; the plan is to use it only to limit repeats, in memory, and never store it.

Not sent: archive days, practice, and anything from a browser that sends Global Privacy Control or Do Not Track
(the visit counter already stays off for those).

## Ask first, or on by default?

**Recommended: ask once.** After the first finished game: "See how others did? This sends your score, without your name." Yes or No, and a switch on the Privacy page.
It keeps the promise people read when they started. The cost is fewer results, so the line appears later in the day or not at all while the site is small.

The alternative is on by default with a switch to turn it off. It fills faster, but it changes a promise for people who already play.

## What has to change before it goes live

The privacy page promises to say so **before** any such change, with a new date. These lines would stop being true:

| Where | What it says now |
| --- | --- |
| Privacy, "What is saved, and where" | past results are "never sent anywhere" |
| Privacy, "What leaves your device" | "Nothing, unless you choose to share" and "the game makes no requests to other companies" apart from visit counting |
| For teachers | "Nothing about students is collected" |
| App listing | says nothing is collected; the store's privacy form would need "gameplay, not linked to you" or its nearest wording |

One thing to check now, whatever is decided: the website already counts visits with Cloudflare Web Analytics (page, referring
site, country, device type; no cookies; since 25 November 2026, and the privacy page says so). If the app loads the same
pages, the app listing's "nothing is collected" may already be too strong. I have not seen the listing.

Classes: if school use matters, leave the whole thing off in any link shared from the teachers page.

## How it would be built

GitHub Pages can't receive anything, so it needs one small service. A Cloudflare Worker with a small table is the natural
choice, since Cloudflare already does the visit counting. The table has one row per game, puzzle, mode and band.

- The page sends the band and gets the day's ten counts back. If that fails or takes over two seconds, the result shows without the line.
- Cheating: one result per address per game per day, and only bands that exist. Somebody determined could still skew a day. It is a comparison, not a leaderboard, so that is tolerable.
- Cost: likely inside the free allowance at the site's size. Check the current limits against the visit counts before building.
- Removal: delete the service and the line disappears. Nothing in players' saves depends on it.

## Steps

1. You choose: ask once, on by default, or don't do it.
2. New privacy text, teachers' line and app listing, for you to read.
3. Build the service and the line on a branch, with made-up counts for testing.
4. Publish the privacy text first, then the feature at least a few days later.
5. After two weeks, look at how many puzzles passed 50 results. If few did, show the week's figure for the game instead of the day's, or take it out.

## Without collecting anything

Results can be compared with the player's own past: "your best Monday", "better than 7 of your last 10". Part of this is there
already (the "best" line in site.js). It answers less than the scorecard asks for, but breaks no promise.
