#!/usr/bin/env node
// Builds hints.html from Mystery city's own list (0.15.90). The page used to carry its own copy of the list and its own
// order, so from No. 22, when Saturday and Sunday traded places in the game, it gave weekend players the hints for the
// other day's city, with older population figures. Now the list comes from city.html each time this runs, the order from
// site.js (MXS.cityIndex) and the figures from un-cities.js, as in the game; tests/run.js compares the two pages.
// Run after any change to city.html's list and after a version bump:  node tools/hints-build.js
const fs = require("fs"), path = require("path"), R = path.join(__dirname, "..");
const city = fs.readFileSync(path.join(R, "city.html"), "utf8"), info = fs.readFileSync(path.join(R, "how-to-play/index.html"), "utf8");
const v = /const C = "mapelago-([^"]+)"/.exec(fs.readFileSync(path.join(R, "sw.js"), "utf8"))[1];
// the text of a bracketed or braced piece of code, from its first character to the matching last one
function piece(s, at, open, close) { let d = 0, q = null; for (let j = at; j < s.length; j++) { const c = s[j]; if (q) { if (c === "\\") j++; else if (c === q) q = null; continue; } if (c === '"' || c === "'" || c === "`") { q = c; continue; } if (c === open) d++; if (c === close && !--d) return s.slice(at, j + 1); } throw new Error("no end for the piece at " + at); }
const list = (0, eval)(piece(city, city.indexOf('[{n:1,date:"2026-11-14"'), "[", "]"));
if (list.length !== 730) throw new Error("expected 730 cities, found " + list.length);
// the game's own picker (in order for the first 730 days, then reshuffled): Gr(length, number), the shuffle Ge, its memo zr and
// its random numbers fe, copied as they stand in city.html
const fn = (name) => { const i = city.indexOf("function " + name + "("); if (i < 0) throw new Error("city.html has no function " + name); const open = city.indexOf(")", i) + 1, body = city.startsWith("{", open) ? open : city.indexOf("){", i) + 1; return city.slice(i, body) + piece(city, body, "{", "}"); };
const PICK = ["var zr = new Map();", fn("fe"), fn("Ge"), fn("Gr")];
// the common English names the game shows from MXS.steep on, and the letter clue that goes with them (MxName in city.html)
const NAMES = JSON.parse(piece(city, city.indexOf("let MxE2=") + 9, "{", "}")), letters = (t) => [...t].map((x, i) => (!i || /[ -]/.test(x) ? x : "_")).join(" ");
if (Object.keys(NAMES).some((k) => !list.some((c) => c.city === k && c.n > 46))) throw new Error("a renamed city is not in the list, or its day has passed");
const rows = list.map((c) => [c.city, c.country, c.clues.hemi, c.clues.continent, c.clues.terrain, c.clues.people, NAMES[c.city] ? letters(NAMES[c.city]) : c.clues.letters]);
const header = /<header><a class="top"[\s\S]*?<\/header>/.exec(info)[0].replace('href="../"', 'href="./"');
const foot = /<nav class="foot"[\s\S]*?<\/nav>/.exec(info)[0].replace(/href="\.\.\//g, 'href="');
const T = "Mystery city hints for today | Mapelago", D = "Stuck on today's Mystery city? Open one hint at a time: hemisphere, continent, coast, size and language, first letter. The answer is never shown.";
const page = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${T}</title>
<meta name="description" content="${D}">
<link rel="canonical" href="https://mapelago.com/hints.html">
<link rel="icon" href="favicon.svg?i=2" type="image/svg+xml">
<link rel="apple-touch-icon" href="icon-180.png?i=2">
<link rel="manifest" href="manifest.webmanifest">
<meta name="theme-color" content="#101316">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Mapelago">
<meta property="og:title" content="${T}">
<meta property="og:description" content="${D}">
<meta property="og:url" content="https://mapelago.com/hints.html">
<meta property="og:image" content="https://mapelago.com/og-city.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Mystery city on Mapelago: rooftops and a tower under a full moon, and the words One clue, five pins: find today's city, or today's country">
<meta name="twitter:card" content="summary_large_image">
<link rel="stylesheet" href="site.css">
<style>
.hints{list-style:none;margin:18px 0 0;padding:0;display:grid;gap:10px}
.hints li{max-width:none;margin:0;display:grid;grid-template-columns:44px minmax(0,1fr) auto;gap:4px 12px;align-items:center;padding:10px 12px;border:2px solid var(--ink);border-radius:3px;background:var(--paper)}
.hints .tile{width:44px;height:44px;display:grid;place-items:center;border-radius:4px;font:400 20px/1 var(--title,inherit)}
.hints b{font-weight:600;line-height:1.25}
.hints button{min-height:44px;min-width:76px;padding:0 14px;font:400 18px/1 var(--title,inherit);letter-spacing:.04em;color:var(--ink);background:transparent;border:2px solid var(--ink);border-radius:3px;cursor:pointer}
.hints button:focus-visible{outline:3px solid var(--focus,#b4237d);outline-offset:2px}
.hints .out{grid-column:2/-1;margin:0;font-size:1.1em;line-height:1.3;max-width:none}
.hints .out[hidden]{display:none}
.hints .out:focus{outline:none}
</style>
<link rel="stylesheet" href="ink.css?v=${v}">
</head>
<body>
<div class="wrap">
  ${header}
  <main>
<h1>Hints for today's Mystery city</h1>
<p class="small" id="when"></p>
<p>Stuck? Open one hint at a time, from the widest to the most telling. The answer is never shown.</p>
<ol class="hints" id="hints"></ol>
<noscript><p>This page needs JavaScript to show today's hints.</p></noscript>
<a class="play" href="city.html">Back to Mystery</a>
<h2>How Mystery works</h2>
<p>There's one mystery city a day, the same for everyone. You see a clue or two, then drop a pin on a world map. A miss tells you how far off you were and which way to go, and opens the next clue. You get five pins. Prefer to earn your clues? Switch to Tiles before your first move. There's a <a href="country.html">mystery country</a> every day too.</p>
  </main>
  ${foot}
</div>
<script src="un-cities.js?v=${v}"></script>
<script src="site.js?v=${v}"></script>
<script>
// Written by tools/hints-build.js from city.html's list. Edit that, not this.
(function () {
  "use strict";
  var LIST = ${JSON.stringify(rows)};
  ${PICK.join("\n  ")}
  var n = Math.max(1, MXS.puzzleDay()), c = LIST[Gr(LIST.length, MXS.cityIndex(n))];
  var pop = window.MXUN && n >= MXUN.from ? MXUN.pop(c[0], c[1]) : null, people = c[5].split(" \\u00b7 ");
  if (pop != null) people[0] = MXUN.band(pop); // the game's figure for its urban area
  var SIZE = { "Under 250k": "Under 250,000 people", "250k\\u2013500k": "250,000 to 500,000 people", "500k\\u20131 million": "500,000 to 1 million people", "10 million+": "More than 10 million people" };
  var size = SIZE[people[0]] || people[0].replace(/^(\\d+)\\u2013(\\d+) million$/, "$1 to $2 million people");
  var tongues = people[1].replace(/^speaks\\s+/i, "").split(/\\s*\\/\\s*/), join = function (a) { return a.length > 1 ? a.slice(0, -1).join(", ") + " and " + a[a.length - 1] : a[0]; };
  var hemi = c[2].split(" \\u00b7 "), terrain = c[4].split(" \\u00b7 "), words = c[6].split(/\\s{3,}/), first = c[6].trim().charAt(0);
  var HINTS = [
    [2, "Hemisphere", hemi[0] + " and " + hemi[1].toLowerCase() + " hemispheres"],
    [4, "Continent", c[3]],
    n >= MXS.steep ? [8, "Latitude and coast", { Tropical: "In the tropics", Subtropical: "In the subtropics", Temperate: "In the temperate zone", Subarctic: "Above 55\u00b0 north" }[terrain[0]] + (terrain[1] === "Coastal" ? ", on the coast" : ", inland")] : [8, "Climate and coast", terrain[0] + " climate, " + (terrain[1] === "Coastal" ? "on the coast" : "inland")],
    [16, "City size and language", size + ". Main language" + (tongues.length > 1 ? "s" : "") + ": " + join(tongues)],
    [64, "First letter", "Starts with " + first + ", " + (words.length > 1 ? words.length + " words" : c[6].replace(/\\s/g, "").length + " letters")]
  ];
  var d = new Date(Date.UTC(2026, 10, 14 + n - 1));
  document.getElementById("when").textContent = "No. " + n + ", " + d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" });
  document.getElementById("hints").innerHTML = HINTS.map(function (h, i) { return '<li><span class="tile" style="background:var(--t' + h[0] + ',#dcedf5);color:var(--t' + h[0] + '-ink,#000)" aria-hidden="true">' + (i + 1) + "</span><b>" + h[1] + '</b><button type="button" data-i="' + i + '" aria-label="Show the hint: ' + h[1].toLowerCase() + '">Show</button><p class="out" id="h' + i + '" hidden></p></li>'; }).join("");
  if (MXS.newDay) MXS.newDay(); // left open past midnight: the new day's hints
  document.getElementById("hints").onclick = function (e) { var b = e.target.closest("button"); if (!b) return; var i = +b.dataset.i, p = document.getElementById("h" + i); p.textContent = HINTS[i][2]; p.hidden = false; p.tabIndex = -1; p.focus({ preventScroll: true }); b.remove(); };
})();
</script>
<script src="analytics.js?v=${v}" defer></script>
</body>
</html>
`;
fs.writeFileSync(path.join(R, "hints.html"), page);
console.log("hints.html: " + list.length + " cities, version " + v + ", " + Math.round(page.length / 1024) + " KB");
