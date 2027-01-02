"use strict";
// Ballast: stack countries on a ship's deck. Real outlines at true relative scale within a round,
// 2D physics (matter-js, in vendor/), name each country before you drop it for bonus points.
// Two modes: Daily Ballast (same pieces for everyone, one go a day) and Voyages (levels by region, 1-3 stars).
(function () {
  var M = window.Matter, SHAPES = window.MX_BALLAST;
  M.Common.setDecomp(window.decomp);
  var $ = function (s) { return document.querySelector(s); };
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var KEY = "dailycity:ballast:v1";
  var byCC = {}; SHAPES.forEach(function (s) { byCC[s.cc] = s; });
  function fmt(n) { return Number(n).toLocaleString("en-US"); }
  function rng(seed) { return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function shuffle(a, r) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(r() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  // ---------- levels ----------
  // deck: deck width in view units (the view is 360 wide); swell: rocking in degrees; wind: push to the side;
  // name: "pick" (four choices) or "type"; line: the load line as a share of the height the test bot reached.
  var R = function (id, region, title, list, o) { return Object.assign({ id: id, region: region, title: title, list: list, deck: 230, swell: 0, wind: 0, name: "pick" }, o || {}); };
  var LEVELS = [
    R("eu1", "Europe", "Calm harbour", ["FR", "ES", "DE", "IT", "GB", "PL"]),
    R("eu2", "Europe", "Middle sea", ["PT", "IE", "AT", "CZ", "HU", "GR", "BG"]),
    R("eu3", "Europe", "Narrow decks", ["NL", "BE", "CH", "DK", "SK", "HR", "RS", "LT"], { swell: 2 }),
    R("eu4", "Europe", "Long coasts", ["NO", "SE", "FI", "IT", "HR", "GR"], { wind: 1 }),
    R("eu5", "Europe", "Balkan squall", ["AL", "MK", "ME", "SI", "MD", "EE", "LV", "BA"], { name: "type", swell: 3, wind: 1, deck: 200 }),
    R("af1", "Africa", "Gulf of Guinea", ["NG", "KE", "ET", "EG", "ZA", "TZ"]),
    R("af2", "Africa", "West wind", ["GH", "CI", "SN", "CM", "UG", "ZM", "ZW"], { wind: 1 }),
    R("af3", "Africa", "Cape rollers", ["SO", "MG", "MZ", "NA", "BW", "AO"], { swell: 3 }),
    R("af4", "Africa", "Small parcels", ["MW", "BJ", "TG", "RW", "BI", "ER", "SL", "LR"], { name: "type", wind: 1 }),
    R("af5", "Africa", "Sahara cargo", ["LY", "SD", "TD", "NE", "ML", "MR", "CD"], { name: "type", swell: 3, deck: 190 }),
    R("as1", "Asia", "Silk road", ["CN", "IN", "KZ", "MN", "IR", "SA"]),
    R("as2", "Asia", "Monsoon", ["VN", "TH", "MM", "LA", "KH", "MY", "JP"], { swell: 2 }),
    R("as3", "Asia", "High passes", ["TR", "IQ", "SY", "AF", "PK", "UZ", "TM"], { wind: 1 }),
    R("as4", "Asia", "Mountain kingdoms", ["JO", "AE", "AZ", "GE", "LK", "BD", "NP", "TJ"], { name: "type", wind: 2 }),
    R("as5", "Asia", "Typhoon season", ["VN", "JP", "KR", "KP", "BT", "PH", "KG", "OM"], { name: "type", swell: 4, wind: 1, deck: 190 }),
    R("am1", "Americas", "Andes freight", ["MX", "CO", "PE", "BO", "VE", "AR"]),
    R("am2", "Americas", "Isthmus", ["GT", "HN", "NI", "CU", "PA", "CR", "EC"], { swell: 2 }),
    R("am3", "Americas", "Giants", ["BR", "AR", "US", "CA", "MX"], { wind: 1, deck: 250 }),
    R("am4", "Americas", "Long and thin", ["CL", "UY", "PY", "EC", "GY", "SR", "PE"], { name: "type", wind: 2 }),
    R("am5", "Americas", "Caribbean chop", ["JM", "HT", "DO", "BZ", "SV", "CR", "PA"], { name: "type", swell: 4, deck: 190 }),
    R("oc1", "Oceania", "Southern cross", ["AU", "PG", "NZ", "ID", "MY", "PH"]),
    R("oc2", "Oceania", "Island hopping", ["FJ", "VU", "SB", "WS", "TO", "TL", "BN"], { name: "type", swell: 3 }),
    R("oc3", "Oceania", "Roaring forties", ["NZ", "PG", "JP", "PH", "MY", "TL", "FJ"], { name: "type", swell: 3, wind: 2, deck: 200 }),
    R("wo1", "World", "Famous outlines", ["IT", "GB", "JP", "EG", "IN", "BR", "AU"]),
    R("wo2", "World", "Odd shapes", ["CL", "NO", "VN", "IT", "PA", "MW", "GM"], { wind: 1 }),
    R("wo3", "World", "Same size, far apart", ["FR", "TH", "KE", "UA", "MG", "CM", "PG"], { name: "type", swell: 2, wind: 1 }),
    R("wo4", "World", "Square-ish", ["EG", "LY", "CO", "MN", "TD", "NE"], { name: "type", swell: 3, wind: 1 }),
    R("wo5", "World", "Big seas", ["CL", "NO", "IT", "VN", "MY", "NZ", "PH", "CR"], { name: "type", swell: 4, wind: 2, deck: 180 }),
    R("wo6", "World", "Grand tour", ["RU", "CA", "CN", "US", "BR", "AU", "IN", "AR"], { name: "type", swell: 2, wind: 1, deck: 260 }),
    R("wo7", "World", "Captain's test", ["NO", "CL", "IT", "GB", "JP", "CU", "NZ", "PA", "MW"], { name: "type", swell: 5, wind: 2, deck: 170 })
  ];
  var REGIONS = ["Europe", "Africa", "Asia", "Americas", "Oceania", "World"];
  LEVELS.forEach(function (l) { l.name = "earn"; }); // on a voyage every piece is earned with a question first
  // The load line rises through each region: the first voyage asks for 80% of the test bot's stack, the fifth 120%;
  // the World voyages run from 90% to 130%.
  (function () { var seen = {}; LEVELS.forEach(function (l) { var i = seen[l.region] = (seen[l.region] || 0) + 1; l.line = l.region === "World" ? [0.9, 0.95, 1, 1.05, 1.1, 1.2, 1.3][i - 1] : [0.8, 0.9, 1, 1.1, 1.2][i - 1]; }); })();
  // Stack heights (km) a simple test bot reached on each voyage (its second-best of four plain strategies).
  // A voyage's load line is that height times the voyage's "line" share; see review/ballast.md.
  var BOT = window.MX_BALLAST_BOT || {};

  // ---------- the daily ---------
  var EPOCH = Date.UTC(2026, 10, 14);
  function today() { return window.MXS ? MXS.today() : Math.round((Date.now() - EPOCH) / 864e5) + 1; }
  // ---------- the level generator: one seed and a difficulty number make a level ----------
  // Used by the Daily climb (seed = the date), Endless practice (a random seed) and nothing else.
  // n = 1 is easy; every step adds a little: more pieces, bigger pieces for the deck, a higher load line,
  // then swell, then wind, then long awkward shapes, and typed names from level 5.
  var GEN_REGIONS = ["Europe", "Africa", "Asia", "Americas", "Oceania", "World"];
  // regions, pools and longness are kept once worked out: every load since the game began is dealt again on opening, a little more every day
  function regionOf(s) { return s.r1 || (s.r1 = /America/.test(s.r) ? "Americas" : s.r === "Europe and Asia" ? "Asia" : s.r); }
  // From No. 17 Oceania sails with Asia: on its own it has only three countries big enough to load, so its cargo never changed.
  var GEN2 = ["Europe", "Africa", "Asia and Oceania", "Americas"];
  function region2(s) { var r = regionOf(s); return r === "Asia" || r === "Oceania" ? "Asia and Oceania" : r; }
  var POOLS = {};
  function longness(s) { if (s.lg) return s.lg; var x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; s.p.forEach(function (q) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }); var w = x1 - x0, h = y1 - y0; return s.lg = Math.max(w, h) / Math.max(1, Math.min(w, h)); }
  function genLevel(seed, n, attempt, variant) {
    // a retry is the same level (same cargo, same line); "variant" is how the Daily steps past a cargo an earlier day had
    var v2 = seed >= 17, r = rng(seed * 7919 + n * 104729 + (variant || 0) * 977), order = shuffle(v2 ? GEN2.slice() : GEN_REGIONS.slice(0, 5), rng(seed * 13 + 5));
    var region = v2 ? (n % 5 === 0 ? "World" : order[(n - 1) % 4]) : n % 6 === 0 ? "World" : order[(n - 1) % 5];
    var pk = (v2 ? 2 : 1) + region, pool = POOLS[pk] || (POOLS[pk] = SHAPES.filter(function (s) { return s.a >= 15000 && (region === "World" || (v2 ? region2(s) : regionOf(s)) === region); }));
    var count = Math.min(10, 4 + Math.floor(n * 0.6));
    // the first two levels (the day's first nine pieces) use each region's best-known countries
    // (from No. 15, and in practice) those first pieces are also compact: no long thin countries in the first minute, where the region has enough others
    if (n <= 2 && seed !== 13 && seed !== 14) { var squat = pool.filter(function (s) { return longness(s) <= 1.6; }); if (squat.length >= count + 2) pool = squat; }
    if (n <= 2) { var known = pool.slice().sort(function (a, b) { return b.f - a.f; }).slice(0, 14); if (known.length >= count + 2) pool = known; }
    // pieces of similar size, around a random anchor
    var anchor = pool[Math.floor(r() * pool.length)], near = pool.filter(function (s) { return s.a >= anchor.a / 6 && s.a <= anchor.a * 3; });
    if (near.length < count) near = pool.slice().sort(function (a, b) { return Math.abs(Math.log(a.a / anchor.a)) - Math.abs(Math.log(b.a / anchor.a)); }).slice(0, Math.max(count, 8));
    // from level 7, long thin countries are favoured
    var picks = shuffle(near, r);
    if (n >= 7) picks.sort(function (a, b) { return (longness(b) > 2 ? 1 : 0) - (longness(a) > 2 ? 1 : 0); });
    picks = shuffle(picks.slice(0, count), r);
    // a breather opens every level: the broadest, least awkward piece goes first, as a base
    var base = picks.reduce(function (m, x) { return x.a / Math.pow(longness(x), 2) > m.a / Math.pow(longness(m), 2) ? x : m; }, picks[0]);
    picks = [base].concat(picks.filter(function (x) { return x !== base; }));
    var lv = R("g" + n, region, "Level " + n, picks.map(function (s) { return s.cc; }), {
      deck: Math.max(170, 236 - 5 * n), big: Math.min(0.62, 0.4 + 0.016 * n),
      swell: n < 3 ? 0 : Math.min(5, Math.floor((n - 1) / 2)), wind: n < 4 ? 0 : Math.min(3, Math.floor((n - 1) / 3)),
      name: n >= 5 ? "type" : "pick", climb: n, endAtLine: true
    });
    var est = 0; lv.list.forEach(function (cc) { est += Math.sqrt(byCC[cc].a); });
    lv.lineKm = Math.round(est * 0.27 * Math.min(2.2, 0.8 + 0.09 * n));
    return lv;
  }
  // Never the same cargo twice in the Daily (from No. 17): the days are worked through in order and a level whose set of
  // countries an earlier day (or an earlier level that day) already had takes its next variant. Same result for everyone.
  var NR = 17, NRL = 12, nrUsed = {}, nrAt = NR - 1, nrPick = {}, nrGen = {}; // nrGen: the levels just dealt here, for buildLevel to take
  function dailyVariant(day, n) {
    if (day < NR || n > NRL) return 0;
    for (; nrAt < day;) { nrAt++; for (var l = 1; l <= NRL; l++) { for (var v = 0; v < 40; v++) { var g = genLevel(nrAt, l, 0, v), k = g.list.slice().sort().join(""); if (!nrUsed[k]) { nrUsed[k] = 1; nrPick[nrAt + ":" + l] = v; nrGen[nrAt + ":" + l + ":" + v] = g; break; } } } }
    return nrPick[day + ":" + n] || 0;
  }
  // The weekly arc (from No. 17): the same cargo, with the load line a little lower on Monday and a little higher on Saturday.
  function arc(day) { return day >= NR && window.MXS && MXS.weekLevel ? MXS.weekLevel(day) : null; }
  // From No. 16 (scorecard 3: one tall piece could clear a level). From level 2 no piece reaches the line on its own, by its area and shape: a
  // piece whose long side comes within 10% of it is swapped for the country nearest its size whose long side sits well under the line, from the same
  // region (where the region has none, the line is raised to just above that piece instead). And the line climbs steadily: it is a share of the cargo (the sum of the pieces' sizes) that grows 7% a level.
  var LINE_FROM = 16, lineMemo = {};
  function longSide(cc) { var s = byCC[cc]; return s.ls || (s.ls = Math.sqrt(s.a * longness(s))); }
  function tallest(lv) { return lv.list.reduce(function (t, cc) { return Math.max(t, longSide(cc)); }, 0); }
  // Swapping pieces can make a set of countries another day already had, so from No. 16 the days are worked through in
  // order (as for the variants) and a repeated set has one more piece swapped until it is new, or failing that the
  // level takes its next variant.
  var setUsed = {}, setAt = 0, setKey = function (l) { return l.slice().sort().join(""); };
  function dailyLevel(day, n) {
    var key = day + ":" + n; if (lineMemo[key]) return lineMemo[key];
    if (n > NRL && day >= STEEP && day < 1e5) dailyLevel(day, 1); // fills the list of sets already used, or a run reloaded above level 12 could be dealt another cargo
    if (day < LINE_FROM || n > NRL) return buildLevel(day, n);
    for (; setAt < day;) { setAt++; for (var l = 1; l <= NRL; l++) { var v0 = dailyVariant(setAt, l), lv = buildLevel(setAt, l, v0); for (var vv = 1; setAt >= LINE_FROM && vv < 60 && setUsed[setKey(lv.list)]; vv++) lv = buildLevel(setAt, l, v0 + vv); if (setAt >= LINE_FROM) lineMemo[setAt + ":" + l] = lv; setUsed[setKey(lv.list)] = 1; } }
    return lineMemo[key];
  }
  function buildLevel(day, n, variant) {
    var v1 = variant === undefined ? dailyVariant(day, n) : variant, gk = day + ":" + n + ":" + v1, lv = nrGen[gk] || genLevel(day, n, 0, v1), a = arc(day), af = a ? 1 + (1 - a.f) * 0.2 : 1; delete nrGen[gk]; // it is changed below: the next one to ask gets a fresh deal
    if (day < LINE_FROM) { lv.lineKm = Math.round(lv.lineKm * af); if (a) lv.arc = a; return lv; }
    if (a) lv.arc = a;
    var share = 0.27 * 0.89 * Math.pow(1.07, n - 1); share = Math.min(0.6, share);
    var reg = function (s) { return lv.region === "World" ? true : (day >= 17 ? region2(s) : regionOf(s)) === lv.region; };
    var line = function () { var e = 0; lv.list.forEach(function (cc) { e += Math.sqrt(byCC[cc].a); }); return Math.round(e * share * af); };
    var target = lv.lineKm = line(), raised = 0;
    var fits = function (w) { return SHAPES.filter(function (s) { return s.a >= 15000 && (n < 2 || longSide(s.cc) * 1.1 <= target) && lv.list.indexOf(s.cc) < 0 && reg(s); })
      .sort(function (x, y) { return Math.abs(Math.log(x.a / w.a)) - Math.abs(Math.log(y.a / w.a)); }); };
    for (var k = 0; n >= 2 && k < 12 && tallest(lv) * 1.1 > target; k++) {
      var worst = lv.list.reduce(function (m, cc) { return longSide(cc) > longSide(m) ? cc : m; }, lv.list[0]), alt = fits(byCC[worst])[0];
      if (!alt) { raised = Math.round(tallest(lv) * 1.05); break; }
      lv.list[lv.list.indexOf(worst)] = alt.cc;
    }
    // a set another day already had: swap one more piece (the last first) for the nearest in size that makes it new
    for (var p = lv.list.length - 1; p >= 1 && setUsed[setKey(lv.list)]; p--) {
      var was = lv.list[p], c = fits(byCC[was]);
      for (var q = 0; q < c.length; q++) { lv.list[p] = c[q].cc; if (!setUsed[setKey(lv.list)]) break; }
      if (setUsed[setKey(lv.list)]) lv.list[p] = was;
    }
    if (raised) { lv.lineKm = Math.max(raised, Math.round(tallest(lv) * 1.05)); return bite(lv, day, a); }
    // the line never asks more than 60% of the cargo's total size
    var est = 0; lv.list.forEach(function (cc) { est += Math.sqrt(byCC[cc].a); });
    lv.lineKm = Math.min(target, Math.round(est * 0.6 * af));
    return bite(lv, day, a);
  }
  // From No. 27 (scorecard 5: level 1 never mattered, so a hard day only bit after several minutes) the deck is a little
  // narrower from the first level, Thursday and Friday rock from level 1, and Saturday adds a side wind from level 1 too.
  var BITE_FROM = 27, STEEP = (window.MXS && MXS.steep) || 52;
  function steepRun(r) { return !!r && r.mode === "daily" && r.seed >= STEEP && r.seed < 1e5; } // a Daily run by the steeper week's rules
  function bite(lv, day, a) {
    if (day < BITE_FROM || day >= 1e5) return lv;
    lv.deck = Math.max(160, lv.deck - 16);
    var f = a ? a.f : 1;
    if (f <= 0.8) { lv.swell = Math.max(lv.swell, 2); lv.wind = Math.max(lv.wind, 1); }
    else if (f <= 1) lv.swell = Math.max(lv.swell, 1);
    // From the steeper week (scorecard 6): the deck goes from 12 px wider on Monday to 24 px narrower on Saturday, a load is
    // four countries, five from level 5 and six from level 9 (it went from four up to ten, and an ordinary run took seven
    // minutes or more; the line drops in step), Monday's sea and Monday's and Tuesday's wind are a step calmer, and Saturday
    // allows only one overboard.
    if (day >= STEEP) {
      var hard = Math.max(0, Math.min(1, (1.3 - f) / 0.5)); // 0 on Monday to 1 on Saturday
      lv.deck = Math.max(150, lv.deck + Math.round(12 - 36 * hard));
      if (hard < 0.3) lv.wind = Math.max(0, lv.wind - 1); if (hard < 0.1) lv.swell = Math.max(0, lv.swell - 1);
      var want = 4 + Math.floor((lv.climb - 1) / 4), bulk = function () { return lv.list.reduce(function (t, cc) { return t + Math.sqrt(byCC[cc].a); }, 0); };
      if (lv.list.length > want) { var e0 = bulk(), keep = null;
        lv.list = lv.list.slice(0, want + 1);
        // of these the last goes, or the latest one whose going leaves a set no earlier day had
        for (var j = lv.list.length - 1; j >= 0 && !keep; j--) { var t = lv.list.slice(0, j).concat(lv.list.slice(j + 1)); if (!setUsed[setKey(t)]) keep = t; }
        lv.list = keep || lv.list.slice(0, -1);
        // and the line stays above each piece's long side as its area and shape suggest it (an outline can be drawn taller: it is
        // need() that stops one country clearing a load)
        lv.lineKm = Math.max(Math.round(lv.lineKm * bulk() / e0), Math.round(tallest(lv) * 1.05)); }
      // and the line itself climbs with the week, a fifth lower on Monday to three tenths higher on Saturday, though never below
      // the tallest piece. (With the few percent it had before, a plain test bot cleared as many levels on a Friday as on a
      // Monday.) From level 3 it climbs by another 14% of that a level, so a run is about half as long as it was: a test player
      // who drops within a few px of the middle places 40 countries on a Monday and 27 on a Saturday (it was 61 and 59). It
      // stops at 65% of the load's size: much above that no load can be cleared at all (none of 28 at 100%, in 24 tries each).
      // The tallest piece can't push it past that either, nor past half the load on level 1: with Chile or Argentina aboard,
      // a dozen first levels a year asked for up to 73% of the load, and a careful player lost all three lives there.
      lv.lineKm = Math.max(Math.min(Math.round(lv.lineKm * (0.8 + 0.5 * hard + 0.14 * Math.max(0, lv.climb - 2))), Math.round(bulk() * 0.65)), Math.min(Math.round(tallest(lv) * 1.05), Math.round(bulk() * (lv.climb === 1 ? 0.5 : 0.65))));
      if (f <= 0.8) lv.spare = Math.min(lv.spare == null ? 2 : lv.spare, 1);
    }
    return lv;
  }
  // the five tutorial levels, shown once: each teaches one thing on one screen
  var TUTORIAL = [
    R("t1", "Tutorial", "1 of 5: Drop", ["FR", "ES", "DE"], { tip: "Drag the country, let go to drop it, and hold the stack above the load line for 2 seconds.", name: "none", line: 0, lineKm: 900, endAtLine: true, tut: 1 }),
    R("t2", "Tutorial", "2 of 5: Turn", ["PL", "IT", "GB"], { tip: "Tap a country to turn it, and lay the long ones flat.", name: "none", lineKm: 500, endAtLine: true, tut: 2 }),
    R("t3", "Tutorial", "3 of 5: Name it", ["EG", "TR", "NG"], { tip: "After you place a country, name it for 10 points, or skip it.", name: "pick", lineKm: 900, endAtLine: true, tut: 3 }),
    R("t4", "Tutorial", "4 of 5: Wind", ["TH", "MY", "VN", "KH"], { tip: "Wind pushes the stack to the right, so build a little to the left.", name: "pick", wind: 1, lineKm: 600, endAtLine: true, tut: 4 }),
    R("t5", "Tutorial", "5 of 5: Swell", ["CO", "PE", "BO", "VE"], { tip: "The swell rocks the deck, so keep the stack low and in the middle.", name: "pick", swell: 3, lineKm: 1100, endAtLine: true, tut: 5 })
  ];
  var RUN = null; // { mode: "daily" | "practice" | "tut", seed, lvl, lives, cleared, named, lost, marks: [], attempt }
  var pendT = 0; // the next level of a run, waiting to start
  function newRun(mode, seed) { return { mode: mode, seed: seed, lvl: 1, lives: 3, cleared: 0, named: 0, lost: 0, marks: [], attempt: 0 }; }
  // in the steeper week a wrong name in the Daily costs 5 points (a skipped one costs nothing)
  function runPoints(r) { return Math.max(0, r.cleared * 100 + r.named * 10 - (steepRun(r) ? 5 * (r.wrong || 0) : 0)); }
  function cargoPreview(seed) { var rn = save.run && save.run.day === seed && save.run.lvl > 1 ? save.run : null, l = dailyLevel(seed, rn ? rn.lvl : 1), wh = (l.region === "World" ? "every corner of the world" : l.region === "Americas" ? "the Americas" : l.region);
    if (rn) return "Your run waits at level " + rn.lvl + ": cargo from " + wh + "."; // not where the day began (scorecard 5: "Americas" shown on an Africa level)
    return "Today's cargo starts in " + (l.region === "World" ? "every corner of the world" : l.region === "Americas" ? "the Americas" : l.region) + "."; }

  // ---------- save ----------
  var save = (function () { try { var s = JSON.parse(localStorage.getItem(KEY)); if (s && typeof s === "object") return s; } catch (e) {} return {}; })();
  save.results = save.results && typeof save.results === "object" ? save.results : {};
  save.levels = save.levels && typeof save.levels === "object" ? save.levels : {};
  save.stats = save.stats && typeof save.stats === "object" ? save.stats : {}; // { best, bestPractice, runs, sum }
  function store() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) {} }

  // ---------- sound (shared mute with the other games) ----------
  var muted = (function () { try { return localStorage.getItem("dailycity:sound") === "off"; } catch (e) { return false; } })(), ac = null;
  function note(f, t0, len, vol, type, to) {
    if (muted) return;
    try {
      if (!ac) { var A = window.AudioContext || window.webkitAudioContext; if (!A) return; ac = new A(); }
      if (ac.state === "suspended") ac.resume();
      var t = ac.currentTime + t0, o = ac.createOscillator(), g = ac.createGain();
      o.type = type || "triangle"; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime((vol || 0.4) * 0.16, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
      o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + len + 0.05);
    } catch (e) {}
  }
  var SFX = {
    drop: function () { note(220, 0, 0.12, 0.35, "sine", 140); },
    land: function () { note(110, 0, 0.08, 0.3, "sine"); },
    right: function () { note(659, 0, 0.1); note(880, 0.08, 0.16); },
    wrong: function () { note(196, 0, 0.18, 0.35, "sine"); },
    splash: function () { note(500, 0, 0.3, 0.25, "sine", 90); },
    line: function () { [523, 659, 784, 1047].forEach(function (f, i) { note(f, i * 0.1, i === 3 ? 0.4 : 0.12, 0.45); }); },
    fail: function () { [392, 330, 262].forEach(function (f, i) { note(f, i * 0.15, 0.24, 0.35, "sine"); }); }
  };
  var ICON_ON = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>';
  var ICON_OFF = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M17 9l5 6M22 9l-5 6"/></svg>';
  function drawMute() { var b = $("#soundBtn"); b.innerHTML = muted ? ICON_OFF : ICON_ON; b.setAttribute("aria-pressed", muted ? "true" : "false"); b.setAttribute("aria-label", muted ? "Sound is off. Turn sound on" : "Sound is on. Turn sound off"); }

  // ---------- names (for the naming bonus) ----------
  var ALIAS = { US: ["usa", "united states of america", "america"], GB: ["uk", "britain", "great britain"], TR: ["turkey", "turkiye"], CZ: ["czech republic"], MM: ["burma"], CI: ["cote d'ivoire", "ivory coast"], CD: ["dr congo", "drc", "democratic republic of the congo"], CG: ["congo", "republic of the congo"], NL: ["holland"], KR: ["korea", "south korea"], KP: ["north korea"], AE: ["uae"], TL: ["east timor", "timor-leste"], MK: ["macedonia"], SZ: ["swaziland"], CV: ["cape verde"] };
  function norm(x) { return String(x).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[’'`.\-]/g, " ").replace(/\bthe\b/g, " ").replace(/\bsaint\b/g, "st").replace(/\s+/g, " ").trim(); }
  // Tuvalu has no outline on our map, so it is never a piece, but it is a country and can be typed as a guess
  if (!byCC.TV) byCC.TV = { cc: "TV", n: "Tuvalu" };
  var NAMES = [[norm("Tuvalu"), "TV"]]; SHAPES.forEach(function (s) { NAMES.push([norm(s.n), s.cc]); (ALIAS[s.cc] || []).forEach(function (a) { NAMES.push([norm(a), s.cc]); }); });
  function suggest(t) {
    var n = norm(t); if (!n) return [];
    var seen = {}, out = [];
    NAMES.forEach(function (x) { if (!seen[x[1]] && (x[0].indexOf(n) === 0 || x[0].indexOf(" " + n) >= 0)) { seen[x[1]] = 1; out.push(x[1]); } });
    var ex = exact(t); // the country Enter would take ("Congo", "Korea") is the first in the list, so it is the one highlighted
    return out.sort(function (a, b) { return (a === ex ? 0 : 1) - (b === ex ? 0 : 1) || (norm(byCC[a].n).indexOf(n) === 0 ? 0 : 1) - (norm(byCC[b].n).indexOf(n) === 0 ? 0 : 1) || (byCC[a].n < byCC[b].n ? -1 : 1); }).slice(0, 5);
  }
  function exact(t) { var n = norm(t), hit = NAMES.filter(function (x) { return x[0] === n; })[0]; return hit ? hit[1] : null; }

  // ---------- the world ----------
  // World units: the view is 360 wide and 520 tall at zoom 1; the deck top is y = 0 and the sea starts at y = 26.
  var VW = 360, VH = 520, WATER = 26, DECK_Y = 0, HOLD = 2000;
  var cv = $("#sea"), cx = cv.getContext("2d"), touched = false, listA = 0, sinkV = 0;
  var dropping = null, engine, world, ship, pieces, hover, lineEnd = 0, L, S, raf = 0, last = 0, acc = 0, time = 0, state = "idle";
  var zoom = 1, holdT = 0, fallT = 0, stillT = 0, cheerT = 0, lastBody = null;

  function deckW() { return L.deck * 1.28; }
  function scaleFor(list, deck, share) {
    // one km-to-unit scale for the whole round, so sizes are in true proportion: the biggest piece is about half the deck
    var big = 0; list.forEach(function (cc) { var s = byCC[cc]; big = Math.max(big, s.u * 100); });
    return deck * (share || 0.45) / big;
  }
  // a wrong answer on a voyage swaps the country for a plain crate about a third of its size
  function localOutline(s, k, crate) {
    if (crate) { var w = Math.sqrt(s.a * 0.35 * 1.6) * k, h = w / 1.6; return [{ x: -w / 2, y: -h / 2 }, { x: w / 2, y: -h / 2 }, { x: w / 2, y: h / 2 }, { x: -w / 2, y: h / 2 }]; }
    return s.p.map(function (q) { return { x: q[0] * s.u * k, y: q[1] * s.u * k }; });
  }
  function makeBody(s, k, x, y, ang, crate) {
    var out = localOutline(s, k, crate);
    // grippy, no bounce, a little air drag: a dropped country lands with a thud and stays put
    var opt = { friction: 0.9, frictionStatic: 2.5, frictionAir: 0.03, restitution: 0, density: 0.0015, slop: 0.04 };
    var b = M.Bodies.fromVertices(0, 0, [out], opt, true, 0.01, 0.05);
    if (!b) b = M.Bodies.fromVertices(0, 0, [M.Vertices.hull(out.map(function (v) { return { x: v.x, y: v.y }; }))], opt);
    // keep the drawn outline lined up with the body (the library recentres it on the centre of mass)
    var bx = [Infinity, Infinity, -Infinity, -Infinity];
    (b.parts.length > 1 ? b.parts.slice(1) : [b]).forEach(function (p) { p.vertices.forEach(function (v) { bx[0] = Math.min(bx[0], v.x); bx[1] = Math.min(bx[1], v.y); bx[2] = Math.max(bx[2], v.x); bx[3] = Math.max(bx[3], v.y); }); });
    var ob = [Infinity, Infinity, -Infinity, -Infinity]; out.forEach(function (v) { ob[0] = Math.min(ob[0], v.x); ob[1] = Math.min(ob[1], v.y); ob[2] = Math.max(ob[2], v.x); ob[3] = Math.max(ob[3], v.y); });
    var dx = (bx[0] + bx[2]) / 2 - (ob[0] + ob[2]) / 2 - b.position.x, dy = (bx[1] + bx[3]) / 2 - (ob[1] + ob[3]) / 2 - b.position.y;
    b.mxOutline = out.map(function (v) { return { x: v.x + dx, y: v.y + dy }; });
    M.Body.setPosition(b, { x: x, y: y }); M.Body.setAngle(b, ang || 0);
    b.mxCC = s.cc; b.mxCrate = !!crate;
    return b;
  }
  function halfHeight(h) { var o = localOutline(h.s, S.k, h.crate), c = Math.cos(h.ang), sn = Math.sin(h.ang), m = 0; o.forEach(function (v) { m = Math.max(m, Math.abs(v.x * sn + v.y * c)); }); return m; }
  function halfWidth(h) { var o = localOutline(h.s, S.k, h.crate), c = Math.cos(h.ang), sn = Math.sin(h.ang), m = 0; o.forEach(function (v) { m = Math.max(m, Math.abs(v.x * c - v.y * sn)); }); return m; }

  // Hearts everywhere (Matthew's decision, scorecard 6): a voyage level also gives three tries; a failed load costs a heart
  // and the same cargo comes again; stars are as before
  var VH = 3, VHid = null;
  function start(level) {
    stop();
    L = level;
    if (!RUN && !level.tut && VHid !== level.id) { VH = 3; VHid = level.id; }
    S = { i: 0, k: 1, named: [], lost: [], kept: [], over: false, judged: false, cleared: false, height: 0, wrong: 0 };
    // a Daily load left for the menu starts again with what had already gone overboard (scorecard 6: Menu, then Carry on, reset it)
    if (RUN && RUN.carryLost) { for (var q = 0; q < RUN.carryLost; q++) S.lost.push(null); RUN.carryLost = 0; }
    S.k = scaleFor(L.list, deckW(), L.big);
    engine = M.Engine.create({ gravity: { x: 0, y: 1, scale: 0.0009 }, positionIterations: 10, velocityIterations: 8, enableSleeping: !L.swell && !L.wind });
    world = engine.world; pieces = [];
    var deck = M.Bodies.rectangle(0, DECK_Y + 7, deckW(), 14, { isStatic: true, label: "deck" }), railH = 16;
    // rails at both ends of the deck hold a piece that slides, not one that topples
    var rails = [-1, 1].map(function (sd) { return M.Bodies.rectangle(sd * (deckW() / 2 - 3), DECK_Y - railH / 2, 6, railH, { isStatic: true, label: "rail" }); });
    ship = M.Body.create({ parts: [deck].concat(rails), isStatic: true, friction: 1, frictionStatic: 3 });
    M.Composite.add(world, ship);
    L.lineKm = L.lineKm || Math.round((BOT[L.id] || estimateLine(L)) * L.line);
    if (L.spare == null) L.spare = L.tut ? 99 : 2; // how many countries may be lost to the sea before the load fails
    zoom = 1; holdT = 0; time = 0; stillT = 0; cheerT = 0; lastBody = null; listA = 0; sinkV = 0; ripples = []; deckStow = []; crew.s = "watch";
    $("#lvlTitle").textContent = RUN && RUN.mode === "daily" ? "Daily Ballast · Level " + RUN.lvl : RUN && RUN.mode === "practice" ? "Practice · Level " + RUN.lvl : RUN && RUN.mode === "captain" ? "Captain's run · Level " + RUN.lvl : L.title;
    var hv = RUN ? (RUN.mode !== "tut" ? RUN.lives : -1) : L.tut ? -1 : VH;
    $("#lvlMeta").textContent = (hv >= 0 ? "♥".repeat(hv) + "♡".repeat(3 - hv) + " · " : "") + L.region + " · " + L.list.length + " countries" + (L.arc ? " · " + L.arc.day + ", " + L.arc.word : "") + (L.swell ? " · swell" : "") + (L.wind ? " · wind" : "");
    $("#lvlMeta").setAttribute("aria-label", (hv >= 0 ? hv + " of 3 hearts. " : "") + L.region + ", " + L.list.length + " countries, load line " + L.lineKm + " kilometres");
    var tip = L.tip || (steepRun(RUN) && RUN.lvl === 1 && !Object.keys(save.results).some(function (d) { return +d >= STEEP; }) ? "New: each country waits beside the ship. Bring it over the deck, then let go." : "");
    $("#tip").hidden = !tip; $("#tip").textContent = tip; $("#skipTut").hidden = !(RUN && RUN.mode === "tut");
    $("#nameBox").hidden = L.name === "none"; $("#nameBox").dataset.mode = L.name === "type" ? "type" : "pick";
    $("#nameBox").classList.toggle("six", steepRun(RUN) && RUN.lvl >= 3); // room for six choices, reserved before fit()
    // an unanswered naming question survives a restart of the same level (scorecard 4): it stays open until it is answered
    if (!(asked && asked.answer === null && asked.lv === L.id && L.name !== "none" && L.name !== "earn")) asked = null; queued = null; dropping = null; $("#dropBtn").hidden = false; $("#dropBtn").disabled = false; $("#contBtn").hidden = true;
    $("#play").hidden = false; $("#done").hidden = true; $("#chart").hidden = true;
    resize();
    next();
    fit(); resize(); // again now that the readouts are filled in
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(loop); }
    // a voyage starts from the chart further down the page: bring the board up to the top of the screen
    if (!RUN) setTimeout(function () { var p = $("#play"); if (p && p.scrollIntoView) p.scrollIntoView({ block: "start", behavior: reduce ? "auto" : "smooth" }); }, 30);
  }
  function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; if (engine) M.Engine.clear(engine); engine = null; }
  function estimateLine(level) {
    // no measured value (the generator): the test bot's stacks reach about a quarter of the pieces' summed square-root areas
    var k = 0; level.list.forEach(function (cc) { k += Math.sqrt(byCC[cc].a); }); return k * 0.27;
  }

  // ---------- one piece at a time ----------
  // In the Daily and practice the name question is about the country just placed, and never holds up the next piece.
  // On a voyage each piece is earned first (see renderEarn).
  var asked = null, queued = null; // { s, answer: null | true | false, body, lv }; queued: the newest landing, asked once the open question is done
  var lastAt = 0; // when Continue took the place of Drop: a tap meant for Drop must not press it
  function lastCall() { // the load is over: one last chance to name the final country, then Continue
    hover = null;
    if (asked && asked.answer === null && L.name !== "none" && L.name !== "earn") { // the question stays open: answer it or skip it, then on
      state = "last"; lastAt = Date.now(); $("#dropBtn").hidden = true; $("#contBtn").hidden = false; renderHud(); return;
    }
    finish();
  }
  // Continue after the last country: an open question is closed as unnamed, and the naming window stays open long
  // enough to read the answer before the load is judged (scorecard 6: it vanished at once)
  function cont() {
    if (state !== "last" || cont.wait) return;
    $("#contBtn").hidden = true;
    var lv0 = L, r0 = RUN, go = function () { cont.wait = false; if (state !== "last" || L !== lv0 || RUN !== r0 || $("#play").hidden) return; $("#dropBtn").hidden = false; finish(); };
    var typed = dayNo >= STEEP && asked && asked.answer === null && L.name === "type" ? exact($("#nin").value) : null; // from MXS.steep a full name typed but not sent counts: Continue sits where a send button would
    if (asked && asked.answer === null) { if (typed) answer(typed); else markName(false, true); cont.wait = true; cont.t = setTimeout(go, 1500); } else go();
  }
  function next() {
    lineEnd = 0;
    if (S.i >= L.list.length) { hover = null; state = "wait"; renderHud(); return; } // all aboard: the stack must hold, or settle below the line
    hover = { s: byCC[L.list[S.i]], x: startX(), y: null, ang: 0, crate: false }; clampHover();
    if (L.name === "earn") { state = "earn"; renderEarn(); } else { state = "aim"; if (!asked) renderName(); }
    renderHud();
  }
  // In the steeper week each country waits just past the end of the deck, left and right in turn, so a drop has to be aimed
  // (scorecard 6: pressing Drop alone cleared level 1 on 48 days of 56; now on 5, and a player who aims clears it as often
  // as before). Everywhere else it waits over the middle.
  function startX() { return steepRun(RUN) ? ((S.i + RUN.lvl) % 2 ? -1 : 1) * (deckW() / 2 + 14) : 0; }
  function nextLeft() { return startX() > 0; } // the "Next" box hangs opposite the waiting country: at the right it hid half of it on a small phone (0.15.92)
  function vhUnits() { return cv.width ? cv.height / cv.width * VW : VH; }
  function viewTop() { return DECK_Y + 70 - vhUnits() / zoom; }
  function stackTop(resting) { var top = DECK_Y; pieces.forEach(function (b) { if (b.mxGone || (resting && (b.speed >= 0.8 || (b === lastBody && state === "fall") || b.position.y > DECK_Y + 20))) return; top = Math.min(top, b.bounds.min.y); }); return top; }
  function aboard() { return pieces.filter(function (b) { return !b.mxGone; }).length - (state === "fall" && lastBody && !lastBody.mxGone ? 1 : 0); } // pieces on the ship, not counting one still falling
  // a new piece waits just above the stack (not at the top of the view), so a plain drop is gentle on any screen size
  function homeY() { return Math.max(viewTop() + halfHeight(hover) + 6, stackTop() - 34 - halfHeight(hover)); }
  function hoverPos() { return { x: hover.x, y: hover.y == null ? homeY() : hover.y }; }
  // where the piece in hand would first touch if it fell straight down from the top (the landing ghost, and the lowest you can hold it)
  var ghostBody = null, ghostKey = "";
  function landY() {
    if (!hover || !world) return null;
    var key = hover.s.cc + "|" + hover.crate + "|" + hover.ang.toFixed(3) + "|" + Math.round(hover.x) + "|" + pieces.length + "|" + S.lost.length + "|" + S.i;
    if (key === ghostKey) return hover.gy;
    ghostKey = key;
    var bk = hover.s.cc + "|" + hover.crate + "|" + hover.ang.toFixed(3);
    if (!ghostBody || ghostBody.mxKey !== bk) { ghostBody = makeBody(hover.s, S.k, 0, 0, hover.ang, hover.crate); ghostBody.mxKey = bk; }
    var others = M.Composite.allBodies(world), y = Math.min(stackTop(), DECK_Y) - 30 - 2 * halfHeight(hover), stop = DECK_Y + 80, hit = false;
    for (; y < stop; y += 2.5) { M.Body.setPosition(ghostBody, { x: hover.x, y: y }); if (M.Query.collides(ghostBody, others).length) { hit = true; break; } }
    hover.gy = hit ? y - 2.5 : null;
    return hover.gy;
  }
  function untilMidnight() { var n = new Date(), m = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1), mins = Math.max(0, Math.round((m - n) / 60000)); return Math.floor(mins / 60) + "h " + (mins % 60) + "m"; }
  function clampHover() {
    var hw = halfWidth(hover);
    hover.x = Math.max(-VW / 2 / zoom + Math.min(hw, 40), Math.min(VW / 2 / zoom - Math.min(hw, 40), hover.x));
    if (hover.y != null) { var g = landY(), lo = viewTop() + halfHeight(hover) + 2; hover.y = Math.max(lo, g == null ? hover.y : Math.min(hover.y, g - 1)); }
  }
  function drop() {
    touched = true;
    if (state !== "aim" || !hover) return;
    clampHover();
    var at = hoverPos(), b = makeBody(hover.s, S.k, at.x, at.y, hover.ang, hover.crate);
    pieces.push(b); M.Composite.add(world, b); lastBody = b; b.mxStow = stowFor(S.i);
    b.mxShow = L.name === "earn" || L.name === "none";      // its name shows once it's named (or straight away where there's no question to spoil)
    S.kept.push(hover.s.cc);
    // the earlier question lapses, unless a name is half typed: then it stays open and this landing waits its turn (scorecard 5)
    if (asked && asked.answer === null && L.name !== "none" && !(L.name === "type" && $("#nin") && $("#nin").value.trim())) markName(false, true);
    dropping = hover.s; hover = null;
    state = "fall"; fallT = 0;
    $("#dropBtn").disabled = true;
    SFX.drop();
  }
  function overboard(b) { return b.position.y > DECK_Y + WATER + 16 || Math.abs(b.position.x) > VW; } // lost only when it's in the water
  function settled() { return pieces.every(function (b) { return b.mxGone || b.isSleeping || (b.speed < 0.1 && b.angularSpeed < 0.008); }); }
  function heightKm() { return Math.max(0, Math.round((DECK_Y - stackTop(true)) / S.k)); }
  // what the readout shows: the stack as drawn, every piece aboard except one still falling (scorecard 4: the readout
  // used only resting pieces, so it jumped by hundreds of km whenever the top piece wobbled). Clearing still uses heightKm.
  function shownKm() { var top = DECK_Y; pieces.forEach(function (b) { if (b.mxGone || (b === lastBody && state === "fall") || b.position.y > DECK_Y + 20) return; top = Math.min(top, b.bounds.min.y); }); return Math.max(0, Math.round((DECK_Y - top) / S.k)); }
  // the line only counts once at least three pieces (half the cargo; most of it on a voyage) are aboard. In the steeper week
  // that never asks for more than is left after the losses the rules allow: a load of four that lost two could not be cleared.
  // (Losses carried over by Menu and Carry on are null in S.lost: those countries are back in the hold, so they don't count here.)
  function need() { var n = L.list.length, gone = steepRun(RUN) ? S.lost.filter(Boolean).length : 0; return Math.min(n - gone, Math.max(3, Math.ceil(n * (L.climb || L.tut ? 0.5 : 0.6)))); }
  // From MXS.nine the line has to be reached by stacking (scorecard 7: on levels 1 to 4 one tall country, stood on the deck, often
  // cleared it alone): what counts is the top of the highest country that rests on another one, not on the deck.
  var NINE = (window.MXS && MXS.nine) || 59;
  function stackRule() { return !!RUN && RUN.mode === "daily" && RUN.seed >= NINE && RUN.seed < 1e5; }
  function lineKmNow(h) {
    if (!stackRule() || h < L.lineKm) return h;
    var top = DECK_Y; pieces.forEach(function (b) { if (!b.mxGone && b !== (state === "fall" ? lastBody : null) && b.bounds.min.y < top && !M.Query.collides(ship, [b]).length) top = b.bounds.min.y; });
    return Math.max(0, Math.round((DECK_Y - top) / S.k));
  }
  function endLevel(ok) {
    if (S.judged) return;
    S.judged = true; S.cleared = ok; S.height = heightKm(); hover = null;
    if (ok) { SFX.line(); turtle("swim"); crewDo("cheer"); state = "cheer"; cheerT = 0; } else lastCall();
  }

  function step(dt) {
    if (S.judged && S.cleared) { cheerT += dt; if (cheerT > 900 && state === "cheer") lastCall(); return; } // "Loaded!": the stack stays exactly as it stood
    time += dt;
    // swell rocks the deck; with reduced motion it sits at a fixed tilt instead
    var sw = L.swell * Math.PI / 180, ang = reduce ? sw * 0.6 : sw * Math.sin(time / 1300);
    M.Body.setAngle(ship, ang, true);
    pieces.forEach(function (b) {
      if (b.mxGone || b.isSleeping) return;
      if (L.wind) M.Body.applyForce(b, b.position, { x: b.mass * L.wind * 0.00009 * (0.6 + 0.4 * Math.sin(time / 2100) + (reduce ? 0 : 0.3 * Math.sin(time / 370))), y: 0 });
      // spin dies away quickly, so a piece tips and rests instead of rolling along the deck
      if (Math.abs(b.angularVelocity) > 1e-4) M.Body.setAngularVelocity(b, b.angularVelocity * 0.955);
    });
    M.Engine.update(engine, dt);
    pieces.forEach(function (b) {
      if (!b.mxGone && overboard(b)) { b.mxGone = true; M.Composite.remove(world, b); S.lost.push(b.mxCC); SFX.splash();
        ripples.push({ x: Math.max(-VW / 2, Math.min(VW / 2, b.position.x)), t: time }); crewDo("look", b.position.x < 0 ? -1 : 1);
        if (b.mxStow != null) deckStow.push({ id: b.mxStow, x0: b.position.x, y0: Math.min(b.position.y, DECK_Y), x1: Math.max(-deckW() / 2 + 14, Math.min(deckW() / 2 - 40, b.position.x * 0.6)), t: time }); /* it jumps clear, to the deck */ if (asked && asked.body === b && asked.answer === null) { asked = null; renderName(); $("#nameQ").textContent = "That one went overboard: nothing to name."; } toast((b.mxShow ? byCC[b.mxCC].n : "A country") + " went overboard." + (L.tut ? "" : S.lost.length > L.spare ? "" : " " + (L.spare - S.lost.length) + " more may be lost.")); renderHud(); }
    });
    if (state === "cheer") { cheerT += dt; if (cheerT > 900) lastCall(); return; }
    if (S.judged) return;
    if (state === "fall") {
      fallT += dt;
      // the piece has landed once it slows (or hits the water): thud, then the next piece is yours at once
      if (fallT > 250 && (!lastBody || lastBody.mxGone || lastBody.speed < 0.9 || fallT > 1600)) {
        if (lastBody && !lastBody.mxGone) { SFX.land(); lastBody.mxLand = time; if (lastBody.position.x > deckW() / 5) crewDo("duck"); }
        S.i++;
        if (L.name !== "none" && L.name !== "earn" && lastBody && !lastBody.mxGone) { var q = { s: dropping, answer: null, body: lastBody, lv: L.id }; if (asked && asked.answer === null) queued = q; else { asked = q; renderName(); } }
        $("#dropBtn").disabled = S.i >= L.list.length; // nothing left to load: Drop is off
        next();
      }
    }
    var h = heightKm(); S.height = h; h = lineKmNow(h); S.lone = h < L.lineKm && S.height >= L.lineKm; // tall enough, but standing on the deck
    if (S.lost.length > L.spare) { S.cause = "overboard"; endLevel(false); return; }
    // the goal: the stack must stand above the line for two seconds
    if (h >= L.lineKm && aboard() >= need() && state !== "fall" && state !== "earn") holdT += dt; else if (h < L.lineKm || state !== "fall") holdT = 0; // never while a question is open
    if (holdT >= HOLD) { endLevel(true); return; }
    if (state === "wait") { stillT = settled() ? stillT + dt : 0; if (stillT > 1200 && (h < L.lineKm || aboard() < need())) { if (S.lone) S.cause = "lone"; else if (h >= L.lineKm) S.cause = "overboard"; /* all loaded and settled: below the line, or too few left aboard */ endLevel(false); return; } }
    if ((time / (1000 / 60) | 0) % 6 === 0) renderHud();
  }
  var fpsNow = 60;
  // Leaving mid-load asks first, in the page's own style (it was the browser's confirm box, scorecard 5)
  var leaveDlg = null;
  // leaving a Daily load for the menu saves the run as it stands, the overboard count of this load included
  function leaveRun() {
    if (RUN && RUN.mode === "daily" && L && S && !S.over) { save.run = { day: dayNo, lvl: RUN.lvl, lives: RUN.lives, cleared: RUN.cleared, named: RUN.named, lost: RUN.lost, wrong: (RUN.wrong || 0) + (S.wrong || 0), marks: RUN.marks, attempt: RUN.attempt, pic: RUN.pic, loadLost: S.lost.length }; store(); }
    home();
  }
  function askLeave(msg, go) {
    if (!leaveDlg) { leaveDlg = document.createElement("dialog"); leaveDlg.className = "mx-help"; leaveDlg.id = "leaveDlg"; leaveDlg.setAttribute("aria-labelledby", "leaveT");
      leaveDlg.innerHTML = '<h2 id="leaveT">Leave this load?</h2><p id="leaveMsg"></p><button type="button" class="act" id="leaveStay">Keep loading</button><button type="button" class="act plain" id="leaveGo" style="margin-top:10px">Go to the menu</button>'; document.body.appendChild(leaveDlg); }
    if (!leaveDlg.showModal) { if (window.confirm("Leave this load? " + msg)) go(); return; }
    $("#leaveMsg").textContent = msg; $("#leaveStay").onclick = function () { leaveDlg.close(); }; $("#leaveGo").onclick = function () { leaveDlg.close(); go(); };
    leaveDlg.showModal(); $("#leaveStay").focus();
  }
  function loop(now) {
    raf = requestAnimationFrame(loop);
    var dt = Math.min(64, now - last); last = now;
    if (dt > 0) fpsNow += (1000 / dt - fpsNow) * 0.05;
    if (leaveDlg && leaveDlg.open) return; // the "leave this load?" question holds the ship still
    if (engine && !S.over) { acc += dt; while (acc >= 1000 / 60) { step(1000 / 60); acc -= 1000 / 60; if (S.over) break; } }
    draw();
  }

  // ---------- drawing ----------
  var css = function (v, d) { return getComputedStyle(document.documentElement).getPropertyValue(v).trim() || d; };
  // ---------- character (cosmetic only: nothing here touches the physics, the scores or the bot numbers) ----------
  // Flags fill a piece once it is named or placed (so a flag never gives away a name still to be asked); stowaways ride
  // on top of the pieces and jump clear to the deck when their country goes overboard; the crew react. No faces on
  // the countries. Flags: flag-icons (MIT), only where its code matches ours. Both can be switched off in the menu.
  save.look = save.look && typeof save.look === "object" ? save.look : { flags: true, stow: true };
  var FLAG = {}, ripples = [], deckStow = [], crew = { s: "watch", t: 0, side: 1 }, wobbling = false;
  function flagImg(cc) { if (!FLAG[cc]) { var im = new Image(); im.src = "ballast/flags/" + cc.toLowerCase() + ".svg"; FLAG[cc] = im; } return FLAG[cc]; }
  function crewDo(s, side) { if (reduce) return; crew.s = s; crew.t = time; crew.side = side || 1; }
  // which stowaway rides a piece: from the day (or run) and the piece's place in the load, never from the country
  function stowFor(i) { var seed = (RUN ? RUN.seed : 7) * 31 + (RUN ? RUN.lvl : 0) * 7 + i * 13; return ((seed % 6) + 6) % 6; }
  var STOW = ["ship's cat", "parrot", "crab", "rat in a scarf", "puffin", "monkey"];
  function drawStow(g, id, x, y, s, pose, t) {
    var hop = !reduce && pose === "cheer" ? Math.abs(Math.sin(t / 120)) * 4 * s : 0, wob = !reduce && pose === "wobble" ? Math.sin(t / 60) * 0.5 : 0;
    g.save(); g.translate(x, y - hop); g.rotate(wob * 0.2); g.lineWidth = 1.2 * s; g.strokeStyle = "#000"; g.lineJoin = "round";
    var body = ["#8d8d8d", "#3fa34d", "#d9472b", "#9a8f86", "#222", "#8b5a2b"][id], E = function (cx2, cy, rx, ry, f) { g.beginPath(); g.ellipse(cx2 * s, cy * s, rx * s, ry * s, 0, 0, 6.2832); g.fillStyle = f; g.fill(); g.stroke(); };
    // arms first, behind the body: up to hold on or cheer, wide to brace, waving to keep balance
    var arm = pose === "hold" || pose === "cheer" ? -1.2 : pose === "brace" ? 0.2 : -0.4 + wob;
    g.beginPath(); g.moveTo(-3 * s, -6 * s); g.lineTo(-7 * s, (-6 + 6 * arm) * s); g.moveTo(3 * s, -6 * s); g.lineTo(7 * s, (-6 + 6 * (pose === "wobble" ? -arm : arm)) * s); g.lineWidth = 1.6 * s; g.stroke(); g.lineWidth = 1.2 * s;
    if (id === 0) { E(0, -5, 4, 5, body); E(0, -12, 3.4, 3, body); g.beginPath(); g.moveTo(-3 * s, -14 * s); g.lineTo(-2 * s, -17 * s); g.lineTo(-0.5 * s, -14.5 * s); g.moveTo(3 * s, -14 * s); g.lineTo(2 * s, -17 * s); g.lineTo(0.5 * s, -14.5 * s); g.fillStyle = body; g.fill(); g.stroke(); g.beginPath(); g.moveTo(4 * s, -2 * s); g.quadraticCurveTo(9 * s, -4 * s, 8 * s, -10 * s); g.stroke(); }
    if (id === 1) { E(0, -6, 3.6, 6, body); E(0, -13, 3, 3, "#d9472b"); g.beginPath(); g.moveTo(2.6 * s, -13 * s); g.lineTo(5.5 * s, -12 * s); g.lineTo(2.6 * s, -11 * s); g.fillStyle = "#f3d98a"; g.fill(); g.stroke(); }
    if (id === 2) { E(0, -3.5, 5.5, 3.5, body); E(-6.5, -9, 1.8, 1.8, body); E(6.5, -9, 1.8, 1.8, body); }
    if (id === 3) { E(0, -5, 4, 5, body); E(0, -12, 3, 3, body); E(-2.6, -14.5, 1.4, 1.4, "#f0b8c0"); E(2.6, -14.5, 1.4, 1.4, "#f0b8c0"); g.fillStyle = "#b4237d"; g.fillRect(-3.5 * s, -9.6 * s, 7 * s, 2.2 * s); g.strokeRect(-3.5 * s, -9.6 * s, 7 * s, 2.2 * s); g.beginPath(); g.moveTo(4 * s, -1 * s); g.quadraticCurveTo(10 * s, 0, 9 * s, -6 * s); g.stroke(); }
    if (id === 4) { E(0, -6, 4, 6, body); E(0.8, -5, 2.4, 4, "#fff"); E(0, -13, 3, 3, body); g.beginPath(); g.moveTo(2.6 * s, -13.6 * s); g.lineTo(6 * s, -12.6 * s); g.lineTo(2.6 * s, -11.4 * s); g.fillStyle = "#e06a00"; g.fill(); g.stroke(); }
    if (id === 5) { E(0, -5, 4, 5, body); E(0, -12, 3.4, 3.2, body); E(0.6, -11.6, 2.2, 2, "#e8c9a0"); g.beginPath(); g.moveTo(-4 * s, -2 * s); g.quadraticCurveTo(-11 * s, -2 * s, -9 * s, -9 * s); g.stroke(); }
    g.restore();
  }
  var turtleImg = new Image(); turtleImg.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(window.MX_TURTLE_SVG || "");
  // the whole game on one screen: the sea takes whatever height the rest of the play area leaves
  function fit() {
    var play = $("#play"); if (!play || play.hidden) return;
    cv.style.height = "";
    if (window.matchMedia && matchMedia("(min-width: 900px)").matches) { cv.style.height = Math.max(360, Math.min(640, Math.floor(window.innerHeight - (play.getBoundingClientRect().top + window.scrollY) - 28))) + "px"; return; }
    var rest = play.getBoundingClientRect().height - cv.getBoundingClientRect().height, top = play.getBoundingClientRect().top + window.scrollY;
    cv.style.height = Math.max(220, Math.min(640, Math.floor(window.innerHeight - top - rest - 6))) + "px";
  }
  function resize() {
    fit();
    var w = cv.clientWidth || 360, hgt = cv.clientHeight || 520, dpr = Math.min(2, window.devicePixelRatio || 1, Math.sqrt(4e6 / Math.max(1, w * hgt))); // at most 2x and 4 million pixels (iPhone memory)
    cv.width = Math.round(w * dpr); cv.height = Math.round(hgt * dpr);
  }
  function draw() {
    if (!L || !S) return;
    var W = cv.width, H = cv.height, k = W / VW;
    // the view keeps the deck at the bottom and zooms out smoothly so the top of the stack, the line and the piece in hand all fit
    var lineY = DECK_Y - L.lineKm * S.k, room = hover ? 2 * halfHeight(hover) + 60 : 50;
    var wantTop = Math.min(stackTop(), lineY - 26) - room, target = Math.max(0.42, Math.min(1, (vhUnits() - 70) / (DECK_Y - wantTop)));
    zoom = reduce ? target : zoom + (target - zoom) * 0.07;
    var vh = H / k, top = DECK_Y + 70 - vh / zoom; // the canvas may be shorter than 520 units on small screens
    var X = function (x) { return (x * zoom + VW / 2) * k; }, Y = function (y) { return (y - top) * zoom * k; }, kz = k * zoom;
    cx.setTransform(1, 0, 0, 1, 0, 0);
    // The ship reacts to its load: it sits lower as the stack grows and lists toward the heavy side. This is drawing only
    // (the ship, its load line and the stack move together), so the physics and every score stay exactly as they were.
    var ld = Math.max(0, Math.min(1.2, S.height / L.lineKm)), mass = 0, mx = 0;
    pieces.forEach(function (b) { if (!b.mxGone && b.speed < 1.5) { mass += b.mass; mx += b.mass * b.position.x; } });
    var lean = mass ? Math.max(-1, Math.min(1, 3 * mx / mass / (deckW() / 2))) : 0, ease = reduce ? 1 : 0.04;
    listA += (0.035 * lean * Math.min(1, ld * 1.2) - listA) * ease; sinkV += (5 * ld - sinkV) * ease;
    if (inkLook()) return inkScene(W, H, k, lineY, top, target); // the standard look; what follows draws the other ones
    var pvx = X(0), pvy = Y(WATER), ca = Math.cos(listA), sa = Math.sin(listA);
    var shipFrame = function () { cx.setTransform(ca, sa, -sa, ca, pvx - pvx * ca + pvy * sa, pvy - pvx * sa - pvy * ca + sinkV * kz); }, seaFrame = function () { cx.setTransform(1, 0, 0, 1, 0, 0); };
    cx.fillStyle = css("--sea", "#ffffff"); cx.fillRect(0, 0, W, H);
    cx.strokeStyle = css("--grat", "#c9e1ec"); cx.lineWidth = 1;
    for (var gx = -VW; gx <= VW; gx += 30) { cx.beginPath(); cx.moveTo(X(gx), 0); cx.lineTo(X(gx), H); cx.stroke(); }
    for (var gy = Math.ceil(top / 30) * 30; gy < top + vh / zoom; gy += 30) { cx.beginPath(); cx.moveTo(0, Y(gy)); cx.lineTo(W, Y(gy)); cx.stroke(); }
    var font = css("--font", "sans-serif"), ink = css("--ink", "#000"), accent = css("--accent", "#b4237d");
    // the load line: dashed until the stack is over it, then solid while it holds
    shipFrame();
    var over = S.height >= L.lineKm && S.i >= need(), cleared = S.judged && S.cleared;
    cx.strokeStyle = accent; cx.lineWidth = (over || cleared ? 3.5 : 2) * k / 1.5;
    cx.setLineDash(over || cleared ? [] : [8 * k / 2, 6 * k / 2]);
    cx.beginPath(); cx.moveTo(0, Y(lineY)); cx.lineTo(W, Y(lineY)); cx.stroke(); cx.setLineDash([]);
    cx.fillStyle = accent; cx.font = "800 " + 12 * k + "px " + font;
    // a country waiting at the left, low over an empty deck, stood on this label (or its "Now" did): the label then sits at the right end until the
    // next country (never while the stack is near the line, where the right end holds the stack's own figure)
    if (!lineEnd && state === "aim" && hover && startX() < 0) { var hp = hoverPos(), hh = halfHeight(hover); if (X(hp.x - halfWidth(hover)) < 92 * k && Y(hp.y + hh) > Y(lineY) - 17 * k && Y(hp.y - hh) - 40 * k < Y(lineY) && Y(stackTop()) > Y(lineY) + 14 * k) lineEnd = 20; }
    cx.textAlign = lineEnd ? "right" : "left"; cx.fillText("Load line · " + fmt(L.lineKm) + " km", lineEnd ? W - lineEnd * k : 6 * k, Y(lineY) - 5 * k); cx.textAlign = "left";
    // the sea
    seaFrame();
    var wave = reduce ? 0 : 3 * Math.sin(time / 600);
    cx.fillStyle = css("--tint-2", "#a9d3e8");
    cx.beginPath(); cx.moveTo(0, Y(WATER + wave)); for (var sx = -VW; sx <= VW; sx += 20) cx.lineTo(X(sx), Y(WATER + wave + (reduce ? 0 : 2.5 * Math.sin(sx / 30 + time / 500)))); cx.lineTo(W, H); cx.lineTo(0, H); cx.closePath(); cx.fill();
    // the ship
    shipFrame();
    var dk = ship.parts[1]; cx.save(); cx.translate(X(dk.position.x), Y(dk.position.y)); cx.rotate(ship.angle);
    var dw = deckW() * kz, u = kz;
    cx.fillStyle = "#8a5a2b"; cx.strokeStyle = ink; cx.lineWidth = 2 * k / 1.2;
    cx.beginPath(); cx.moveTo(-dw / 2 - 10 * u, -7 * u); cx.lineTo(dw / 2 + 16 * u, -7 * u); cx.lineTo(dw / 2 - 6 * u, 34 * u); cx.lineTo(-dw / 2 + 4 * u, 34 * u); cx.closePath(); cx.fill(); cx.stroke();
    cx.fillStyle = "#c08a50"; cx.fillRect(-dw / 2, -7 * u, dw, 6 * u); cx.strokeRect(-dw / 2, -7 * u, dw, 6 * u);
    [-1, 1].forEach(function (sd) { cx.fillRect(sd * (dw / 2 - 3 * u) - 3 * u, -23 * u, 6 * u, 16 * u); cx.strokeRect(sd * (dw / 2 - 3 * u) - 3 * u, -23 * u, 6 * u, 16 * u); });
    var ct = time - crew.t, cs = crew.s; if (cs !== "watch" && ct > (cs === "cheer" ? 1400 : 700)) { crew.s = cs = "watch"; }
    if (turtleImg.complete && turtleImg.naturalWidth) {
      cx.save(); cx.translate(dw / 2 + 16 * u, -8 * u);
      if (cs === "duck") cx.scale(1.08, 0.72); // ducks as a piece lands close by
      else if (cs === "wince") { cx.translate(Math.sin(time / 30) * 1.5 * u, 0); cx.scale(0.94, 0.9); } // braces while the stack wobbles
      else if (cs === "cheer") cx.translate(0, -Math.abs(Math.sin(ct / 140)) * 10 * u); // hops at "Loaded!"
      else if (cs === "look") { cx.rotate(crew.side * 0.35); cx.translate(crew.side * 4 * u, 0); } // leans out to look overboard
      else if (hover) cx.rotate(Math.max(-0.2, Math.min(0.2, (hover.x - dw / 2 / kz) / 400))); // watches the piece in hand
      cx.drawImage(turtleImg, -14 * u, -28 * u, 28 * u, 28 * u); cx.restore();
    }
    // a gull on the left rail
    var flap = cs === "cheer" || cs === "look" || wobbling ? Math.sin(time / 70) : 0.2;
    cx.save(); cx.translate(-dw / 2 + 3 * u, -25 * u); cx.lineWidth = 1.2 * u; cx.strokeStyle = ink;
    cx.beginPath(); cx.ellipse(0, -5 * u, 6 * u, 4 * u, 0, 0, 6.2832); cx.fillStyle = "#fff"; cx.fill(); cx.stroke();
    cx.beginPath(); cx.arc(4.5 * u, -9 * u, 2.6 * u, 0, 6.2832); cx.fill(); cx.stroke();
    cx.beginPath(); cx.moveTo(6.8 * u, -9.5 * u); cx.lineTo(10 * u, -8.8 * u); cx.lineTo(6.8 * u, -8 * u); cx.fillStyle = "#e0a000"; cx.fill(); cx.stroke();
    cx.beginPath(); cx.moveTo(-2 * u, -6 * u); cx.lineTo(-9 * u, (-6 - 7 * flap) * u); cx.lineTo(2 * u, -4 * u); cx.fillStyle = "#b8c2c8"; cx.fill(); cx.stroke(); cx.restore();
    // and a deckhand crab that scuttles when something happens
    var scut = cs !== "watch" && !reduce ? Math.sin(time / 50) * 4 : 0;
    cx.save(); cx.translate(-dw / 2 + 30 * u + scut * u, -7 * u); cx.lineWidth = 1.2 * u; cx.strokeStyle = ink; cx.fillStyle = "#d9472b";
    cx.beginPath(); cx.arc(0, 0, 5 * u, Math.PI, 0); cx.closePath(); cx.fill(); cx.stroke();
    [-1, 1].forEach(function (sd) { cx.beginPath(); cx.arc(sd * 7 * u, (-5 - (cs === "cheer" ? 3 : 0)) * u, 1.8 * u, 0, 6.2832); cx.fill(); cx.stroke(); });
    cx.restore();
    cx.restore();
    function shape(out, px, py, a, fill, alpha) {
      cx.save(); cx.translate(X(px), Y(py)); cx.rotate(a);
      cx.beginPath(); out.forEach(function (v, i) { (i ? cx.lineTo : cx.moveTo).call(cx, v.x * kz, v.y * kz); }); cx.closePath();
      cx.globalAlpha = alpha == null ? 1 : alpha; cx.fillStyle = fill; cx.fill();
      cx.lineJoin = "round"; cx.strokeStyle = ink; cx.lineWidth = 1.6 * k / 1.2; cx.stroke();
      cx.restore();
    }
    function label(t, px, py) {
      cx.font = "700 " + Math.max(9, 10.5 * zoom) * k + "px " + font; cx.textAlign = "center"; cx.textBaseline = "middle";
      cx.lineWidth = 3 * k; cx.strokeStyle = css("--paper", "#fff"); cx.lineJoin = "round"; cx.strokeText(t, X(px), Y(py)); cx.fillStyle = ink; cx.fillText(t, X(px), Y(py));
      cx.textAlign = "left"; cx.textBaseline = "alphabetic";
    }
    // the stack, each country named once it has been named (or placed, where there's no question to spoil)
    var land = css("--land", "#f3d98a");
    var cleared2 = S.judged && S.cleared;
    wobbling = false; pieces.forEach(function (b) { if (!b.mxGone && !(b === lastBody && state === "fall") && b.speed > 0.6) wobbling = true; });
    if (wobbling && crew.s === "watch" && !cleared2) crewDo("wince");
    var shiv = !reduce && wobbling && !cleared2 ? 0.6 : 0;
    pieces.forEach(function (b) {
      if (b.mxGone) return;
      var jx = shiv ? Math.sin(time / 23 + b.id) * shiv : 0, sq = !reduce && b.mxLand != null && time - b.mxLand < 220 ? 1 - (time - b.mxLand) / 220 : 0;
      var im = save.look.flags && b.mxShow && !b.mxCrate ? flagImg(b.mxCC) : null;
      cx.save(); cx.translate(X(b.position.x + jx), Y(b.position.y)); cx.rotate(b.angle); if (sq) cx.scale(1 + 0.07 * sq, 1 - 0.07 * sq);
      cx.beginPath(); b.mxOutline.forEach(function (v, i) { (i ? cx.lineTo : cx.moveTo).call(cx, v.x * kz, v.y * kz); }); cx.closePath();
      if (im && im.complete && im.naturalWidth) {
        var bx = b.mxBox || (b.mxBox = b.mxOutline.reduce(function (m, v) { return [Math.min(m[0], v.x), Math.min(m[1], v.y), Math.max(m[2], v.x), Math.max(m[3], v.y)]; }, [1e9, 1e9, -1e9, -1e9]));
        var bw = (bx[2] - bx[0]) * kz, bh = (bx[3] - bx[1]) * kz, f = Math.max(bw / 4, bh / 3);
        cx.save(); cx.clip(); cx.drawImage(im, bx[0] * kz + bw / 2 - 2 * f, bx[1] * kz + bh / 2 - 1.5 * f, 4 * f, 3 * f); cx.restore();
      } else { cx.fillStyle = b.mxCrate ? "#d9c7a3" : land; cx.fill(); }
      cx.lineJoin = "round"; cx.strokeStyle = ink; cx.lineWidth = (im ? 2.2 : 1.6) * k / 1.2; cx.stroke(); cx.restore();
    });
    if (save.look.stow) {
      pieces.forEach(function (b) {
        if (b.mxGone || b.mxStow == null) return;
        var pose = b === lastBody && state === "fall" ? "hold" : cleared2 ? "cheer" : b.mxLand != null && time - b.mxLand < 400 ? "brace" : wobbling ? "wobble" : "stand";
        drawStow(cx, b.mxStow, X(b.position.x), Y(b.bounds.min.y) + 1, kz * 0.9, pose, time);
      });
      deckStow.forEach(function (d) { var f = reduce ? 1 : Math.min(1, (time - d.t) / 600), x = d.x0 + (d.x1 - d.x0) * f, y = d.y0 + (DECK_Y - 2 - d.y0) * f - (reduce ? 0 : Math.sin(f * Math.PI) * 40); drawStow(cx, d.id, X(x), Y(y), kz * 0.9, f < 1 ? "hold" : cleared2 ? "cheer" : "stand", time); });
    }
    ripples = ripples.filter(function (r) { return time - r.t < 800; });
    ripples.forEach(function (r) { var f = (time - r.t) / 800; cx.strokeStyle = ink; cx.globalAlpha = 1 - f; cx.lineWidth = 1.5; cx.beginPath(); cx.ellipse(X(r.x), Y(WATER), (6 + 30 * f) * kz, (2 + 8 * f) * kz, 0, 0, 6.2832); cx.stroke(); if (!reduce && f < 0.4) { cx.fillStyle = "#a9d3e8"; for (var dI = -2; dI <= 2; dI++) { cx.beginPath(); cx.arc(X(r.x + dI * 6), Y(WATER - 24 * Math.sin(f * 7.85) - Math.abs(dI) * -3), 2.2 * kz, 0, 6.2832); cx.fill(); } } cx.globalAlpha = 1; });
    pieces.forEach(function (b) { if (!b.mxGone && b.mxShow) label(b.mxCrate ? "crate" : byCC[b.mxCC].n, b.position.x, b.position.y); });
    // the piece in hand, its landing ghost and a guide down to it
    if (hover && (state === "aim" || state === "earn")) {
      var at = hoverPos(), o = localOutline(hover.s, S.k, hover.crate), gy = landY();
      if (state === "aim" && gy !== null && gy > at.y + 6) {
        cx.strokeStyle = css("--muted", "#6b777e"); cx.setLineDash([3 * k, 4 * k]); cx.lineWidth = 1;
        cx.beginPath(); cx.moveTo(X(at.x), Y(at.y)); cx.lineTo(X(at.x), Y(gy)); cx.stroke(); cx.setLineDash([]);
        shape(o, at.x, gy, hover.ang, accent, 0.25);
      }
      if (state === "aim" && L.tut === 1 && S.i === 0 && !touched) { // first visit: show what to grab
        var pulse = reduce ? 0.5 : 0.5 + 0.5 * Math.sin(time * 5), rad = (Math.max(halfWidth(hover), halfHeight(hover)) + 8 + 5 * pulse) * zoom * k;
        cx.strokeStyle = accent; cx.lineWidth = 3 * k; cx.setLineDash([6 * k, 5 * k]); cx.beginPath(); cx.arc(X(at.x), Y(at.y), rad, 0, 6.2832); cx.stroke(); cx.setLineDash([]);
        cx.font = "800 " + 13 * k + "px " + font; cx.textAlign = "center"; cx.fillStyle = ink; cx.fillText("Drag me, then let go", X(at.x), Y(at.y) - rad - 6 * k); cx.textAlign = "left";
      }
      shape(o, at.x, at.y, hover.ang, state === "earn" ? css("--muted", "#6b777e") : hover.crate ? "#d9c7a3" : accent, state === "earn" ? 0.55 : 0.9);
      if (state === "aim" && !(L.tut === 1 && S.i === 0 && !touched)) { cx.font = "800 " + 11 * k + "px " + font; cx.textAlign = "center"; cx.lineWidth = 3 * k; cx.strokeStyle = css("--paper", "#fff"); var ny = Math.max(13 * k, Y(at.y - halfHeight(hover)) - (save.look.stow ? 27 : 12) * k); /* above the stowaway riding the piece */ cx.strokeText("Now", X(at.x), ny); cx.fillStyle = ink; cx.fillText("Now", X(at.x), ny); cx.textAlign = "left"; } // the piece in hand (the box shows the one after)
      if (save.look.stow && state === "aim") drawStow(cx, stowFor(S.i), X(at.x), Y(at.y - halfHeight(hover)) + 1, kz * 0.9, "hold", time);
    }
    // read-outs: the stack against the line, the hold countdown, the finish
    var hk = S.judged || !engine ? S.height : shownKm(), gx0 = W - 14 * k, gh = Y(DECK_Y) - Y(lineY), frac = Math.max(0, Math.min(1, hk / L.lineKm));
    cx.fillStyle = css("--paper", "#fff"); cx.strokeStyle = ink; cx.lineWidth = 1.5 * k / 1.2;
    cx.fillRect(gx0, Y(lineY), 8 * k, gh); cx.strokeRect(gx0, Y(lineY), 8 * k, gh);
    cx.fillStyle = accent; cx.fillRect(gx0, Y(DECK_Y) - gh * frac, 8 * k, gh * frac);
    // a tick and the figure at the stack's highest point, so the reading and the drawing can be compared at a glance
    if (hk > 0 && !cleared) { var ty = Y(DECK_Y - hk * S.k); cx.strokeStyle = ink; cx.lineWidth = 1.5 * k / 1.2; cx.beginPath(); cx.moveTo(gx0 - 26 * k, ty); cx.lineTo(gx0 + 8 * k, ty); cx.stroke(); cx.fillStyle = ink; cx.font = "700 " + 10 * k + "px " + font; cx.textAlign = "right"; cx.fillText(fmt(hk) + " km", gx0 - 2 * k, ty - 3 * k); }
    seaFrame();
    cx.textAlign = "center"; cx.fillStyle = ink;
    if (cleared) { var pulse = reduce ? 1 : 1 + 0.12 * Math.sin(cheerT / 90); cx.font = "800 " + 30 * k * pulse + "px " + font; cx.fillStyle = accent; cx.fillText("Loaded!", W / 2, Y(lineY) - 22 * k); }
    else if (holdT > 0) { cx.font = "800 " + 24 * k + "px " + font; cx.fillStyle = accent; cx.fillText("Hold " + Math.max(0, (HOLD - holdT) / 1000).toFixed(1), W / 2, Y(lineY) - 22 * k); }
    else if (S.height >= L.lineKm && aboard() < need() && !S.judged) { cx.font = "800 " + 15 * k + "px " + font; cx.fillStyle = ink; cx.fillText("Load " + (need() - aboard()) + " more before the line counts", (W + (nextLeft() ? 48 : -64) * k) / 2, 26 * k); } /* at the top, clear of the stack and the next country's box */ // why it hasn't cleared
    cx.textAlign = "left";
    // the next country, small, in the corner
    var ni = S.i + (hover || state === "fall" ? 1 : 0), nx = L.list[ni] && byCC[L.list[ni]];
    if (nx && !S.judged) {
      var bw = 46 * k, bx = nextLeft() ? 10 * k : W - bw - 28 * k, by = 8 * k, sc = 34 * k / 100;
      cx.fillStyle = css("--paper", "#fff"); cx.strokeStyle = ink; cx.lineWidth = 1.5 * k / 1.2;
      cx.beginPath(); cx.rect(bx, by, bw, bw + 12 * k); cx.fill(); cx.stroke();
      cx.fillStyle = css("--ink-2", "#3d4a52"); cx.font = "700 " + 9.5 * k + "px " + font; cx.textAlign = "center"; cx.fillText("Next", bx + bw / 2, by + 11 * k); cx.textAlign = "left";
      cx.save(); cx.translate(bx + bw / 2, by + 12 * k + bw / 2);
      cx.beginPath(); nx.p.forEach(function (q, i) { (i ? cx.lineTo : cx.moveTo).call(cx, q[0] * sc, q[1] * sc); }); cx.closePath();
      cx.fillStyle = land; cx.fill(); cx.strokeStyle = ink; cx.lineWidth = 1; cx.stroke(); cx.restore();
    }
  }

  // ---------- the inked scene (0.15.92): the standard look's picture of the same game ----------
  // Drawing only: deck, rails, line, pieces and names stay exactly where draw() has them. Still parts are painted once on small
  // canvases (sc) and copied. g: where we draw; lw: the line width's factor; st: the weather, 0 to 1
  var INK = "#14110d", PALE = "#EFE6CF", RUST = "#A8442E", LAMP = "#F3C46B", BRASS = "#dab66b", SOOT = "rgba(20,17,13,", TEAL = "rgba(28,48,48,", FOAM = "rgba(239,230,207,", sc = {}, fontsIn = 0, g, lw = 1, st = 0, vk, vt;
  if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener("loadingdone", function () { fontsIn++; });
  function inkLook() { var l = document.documentElement.getAttribute("data-look"); return !l || l === "chart"; }
  // a new canvas to paint on: w by h units of z px, 0, 0 at x, y
  function sheet(w, h, z, x, y, q) { var c = document.createElement("canvas"); c.width = Math.ceil(w * z) || 1; c.height = Math.ceil(h * z) || 1; g = c.getContext("2d"); g.setTransform(z, 0, 0, z, x * z, y * z); lw = q || 1; return c; }
  function pen(w, c) { g.lineWidth = w * lw; g.strokeStyle = c || INK; g.lineCap = g.lineJoin = "round"; }
  function ln(w, c) { pen(w, c); g.stroke(); }
  function inked(p, fill, w, c) { if (typeof p === "string") p = new Path2D(p); if (fill) { g.fillStyle = fill; g.fill(p); } if (w) { pen(w, c); g.stroke(p); } }
  function dot(x, y, r, fill, w, c) { g.beginPath(); g.arc(x, y, r, 0, 6.2832); if (fill) { g.fillStyle = fill; g.fill(); } if (w) ln(w, c); }
  function box(x, y, w, h, fill, b, c) { g.fillStyle = fill; g.fillRect(x, y, w, h); if (b) { pen(b, c); g.strokeRect(x, y, w, h); } }
  function fade(s, a) { for (var i = 0; i < a.length; i += 2) s.addColorStop(a[i], a[i + 1]); g.fillStyle = s; }
  function glow(x, y, r, a) { fade(g.createRadialGradient(x, y, r / 9, x, y, r), [0, "rgba(255,210,126," + a + ")", 1, "rgba(243,196,107,0)"]); g.fillRect(x - r, y - r, 2 * r, 2 * r); }
  function mix(a, b) { for (var o = "#", i = 1; i < 7; i += 2) { var p = parseInt(a.substr(i, 2), 16); o += (256 + Math.round(p + (parseInt(b.substr(i, 2), 16) - p) * st)).toString(16).slice(1); } return o; }
  // n groups of 45 degree strokes, as on the maps
  function hatch(r, x, y, w, h, n, s, b, a) {
    g.beginPath(); while (n-- > 0) for (var u = x + r() * w, v = y + r() * h, l = s * (0.7 + r() * 0.6), m = 2 + r() * 4 | 0; m--; u += s * 0.4, v += s * 0.1, l *= 0.87) { g.moveTo(u, v); g.lineTo(u + l * 0.74, v - l * 0.67); }
    ln(b, SOOT + a + ")");
  }
  function rough(p) { // paper fibres, over a shape or over everything
    if (!sc.grain) { var c = document.createElement("canvas"), q = c.getContext("2d"), r = rng(3), i = 260; c.width = c.height = 120; while (i--) { q.fillStyle = i % 3 ? "rgba(60,44,18," + (0.05 + r() * 0.1) + ")" : "rgba(255,248,226," + (0.08 + r() * 0.12) + ")"; q.fillRect(r() * 120, r() * 120, 1 + r() * (i % 7 ? 1 : 5), 1); } sc.grain = c; }
    g.fillStyle = g.createPattern(sc.grain, "repeat"); if (p) g.fill(p); else g.fillRect(-4e3, -4e3, 8e3, 8e3);
  }
  function paper(p, fill) { g.save(); g.translate(-2.3, 2.5); inked(p, SOOT + ".6)"); g.restore(); inked(p, fill || PALE, 1.6); rough(p); }

  function paintSky(W, H, k) { // warm by the lamp at the top right
    var c = sheet(W, H, 1, 0, 0, k), r = rng(11), x = W * 0.97, y = -0.05 * H, R = Math.hypot(W, H), i, a, b, d, P = [new Path2D(), new Path2D(), new Path2D()];
    fade(g.createRadialGradient(x, y, 0, x, y, R), [0, mix("#f8e9bd", "#dfcb98"), 0.2, mix("#e2d8ae", "#b3b292"), 0.48, mix("#b5c4a8", "#84998d"), 0.78, mix("#8ca89c", "#5f7f79"), 1, mix("#789990", "#4a6867")]); g.fillRect(0, 0, W, H);
    g.fillStyle = "rgba(255,243,205," + (0.17 - 0.09 * st) + ")"; for (a = 1.68; a < 3.1; a += 0.2 + r() * 0.12) { g.beginPath(); g.moveTo(x, y); g.arc(x, y, 2 * R, a, a + 0.03 + r() * 0.06); g.fill(); }
    // level lines as on an engraving, none by the light
    for (d = 3 * k; d < H; d += 5.2 * k) for (a = -r() * 60 * k; a < W; a = b + (4 + r() * 22) * k) { b = a + (12 + r() * 58) * k; i = Math.hypot((a + b) / 2 - x, d - y) / R - 0.2 - r() * 0.16; if (i > 0) { i = P[i > 0.42 ? 2 : i > 0.2 ? 1 : 0]; i.moveTo(a, d); i.quadraticCurveTo((a + b) / 2, d + (r() - 0.5) * 2.4 * k, b, d + (r() - 0.5) * k); } }
    for (i = 0; i < 3; i++) inked(P[i], "", 0.8 + 0.1 * i, TEAL + (0.1 + 0.07 * i) + ")");
    rough(); return c;
  }
  function paintCloud(k, seed, w, h) { // round puffs on a flat base, lit from the right
    var c = sheet(w + 30, h + 20, k, 15, h + 8), r = rng(seed), P = [], n = Math.round(w / 15), i, t, q, all = new Path2D(), lit = new Path2D(), line = TEAL + (0.62 + 0.2 * st) + ")";
    for (i = 0; i < n; i++) { t = Math.sin(Math.PI * (i + 0.5) / n); q = h * (0.24 + 0.34 * t) * (0.75 + r() * 0.5); P.push(q = [w * (i + 0.5) / n + r() * 4 - 2, -q * 0.55 - (h - q * 1.6) * t * 0.55 * r(), q]); all.moveTo(q[0] + q[2], q[1]); all.arc(q[0], q[1], q[2], 0, 6.2832); lit.moveTo(q[0] + q[2], q[1]); lit.arc(q[0] + q[2] * 0.2, q[1] - q[2] * 0.2, q[2] * 0.93, 0, 6.2832); }
    q = P[n - 1]; t = P[0][0]; all.rect(t, -h * 0.3, q[0] - t, h * 0.3); lit.rect(t + 6, -h * 0.36, q[0] - t, h * 0.3);
    g.save(); g.beginPath(); g.rect(-15, -h - 20, w + 30, h + 20); g.clip(); pen(2.6, line); g.stroke(all); inked(all, mix("#a9bda9", "#5d7974")); g.clip(all); inked(lit, mix("#efe8d0", "#9fb0a3"));
    g.beginPath(); for (i = -6; i < w * 0.8; i += 3.1 + r()) if (r() > 0.16) { t = (3 + r() * 5) * (1.5 - i / w); g.moveTo(i, -1); g.lineTo(i + t * 0.74, -1 - t * 0.8); }
    P.forEach(function (q, j) { if (j % 2) { g.moveTo(q[0] + Math.cos(1.9) * q[2], q[1] + Math.sin(1.9) * q[2]); g.arc(q[0], q[1], q[2], 1.9, 3.7); } if (j * 2 < n) for (i = 2.5; i < 3.3; i += 0.25) { t = q[0] + Math.cos(i) * q[2]; g.moveTo(t, q[1] + Math.sin(i) * q[2]); g.lineTo(t + 4.4, q[1] + Math.sin(i) * q[2] - 4); } });
    ln(0.8, TEAL + ".42)"); g.restore(); inked("M" + (P[0][0] - P[0][2] * 0.9) + " 0H" + (q[0] + q[2] * 0.9) + "M" + w * 0.1 + " 3H" + w * 0.62 + "M" + w * 0.7 + " 3h9", "", 1.2, line); return c;
  }
  function paintShore(k) { // a far headland with a small light
    var c = sheet(150, 40, k, 0, 0), a = new Path2D("M0 40V22C10 18 16 20 24 17S38 10 47 13 58 20 68 21 84 25 94 29 120 36 140 40Z"), l = TEAL + ".55)";
    inked("M44.6 14L45.4 1.6H49.6L50.4 14Z", mix("#dcd9c0", "#93a69b"), 0.9, l); inked("M45 6h5M45 10h5.2", "", 1.4, "rgba(150,70,50,.55)"); inked("M45.6 1.6V-1.6H49.4V1.6ZM44.6-1.8L47.5-4 50.4-1.8Z", "#f0cf85", 0.8, l); inked(a, mix("#8fab9c", "#5d7c76"), 1, l); g.clip(a); hatch(rng(8), -4, 20, 90, 20, 16, 6, 0.8, 0.22); return c;
  }
  // one row of waves: a strip that repeats every P units
  function paintRow(o, W, z, q) {
    var r = rng(o.s), n = Math.max(4, Math.round(330 / o.l)), V = [], P = 0, i, j, x, l, a, d, e, up = o.a * 1.35 + 5, c, w, top = new Path2D(), body, lit = new Path2D(), back = new Path2D(), cap = new Path2D();
    for (i = 0; i < n; i++) { V.push([l = o.l * (0.7 + r() * 0.6), o.a * (0.65 + r() * 0.55)]); P += l; }
    w = W / z + P + 40; c = sheet(w, up + o.dn, z, 0, up, q); top.moveTo(0, 0);
    for (x = i = 0; x < w; i = (i + 1) % n, x += l) { l = V[i][0]; a = V[i][1];
      top.bezierCurveTo(x + l * 0.3, 0, x + l * 0.47, -a * 0.9, x + l * 0.64, -a); top.bezierCurveTo(x + l * 0.66, -a * 0.5, x + l * 0.78, 0, x + l, 0);
      lit.moveTo(x + l * 0.64, -a); lit.bezierCurveTo(x + l * 0.66, -a * 0.5, x + l * 0.78, 0, x + l, 0); lit.bezierCurveTo(x + l * 0.8, a * 0.3 + 0.8, x + l * 0.62, -a * 0.1, x + l * 0.64, -a);
      if (o.b) [43, -72, 52, -90, 64, -102, 67, -60, 75, -18, 90, 4, 80, 22, 75, 2, 70, 6, 67, -26, 62, -16, 59, -52, 54, -40, 51, -68, 43, -72].forEach(function (v, j, C) { if (j % 2) cap[j > 1 ? "lineTo" : "moveTo"](x + l * C[j - 1] / 100, a * v / 100); });
      for (j = 1; j < o.m; j++) { d = j * (1.7 + a * 0.16); e = 0.05 * j * l; back.moveTo(x + l * 0.16 + e, d - a * 0.1); back.bezierCurveTo(x + l * 0.36 + e * 0.5, d - a * 0.2, x + l * 0.5, d - a * 0.85, x + l * (0.61 - 0.012 * j), d - a * 0.94); }
    }
    body = new Path2D(top); body.lineTo(x, 99); body.lineTo(0, 99); inked(body, o.c); g.save(); g.clip(body); inked(lit, FOAM + o.f + ")"); g.globalAlpha = 0.55; inked(back, "", 0.9, o.i);
    for (i = 0; i < 2; i++) { g.beginPath(); for (j = 0; j < P * o.dn / 620; j++) { x = r() * P; d = o.a * 0.5 + 4 + r() * (o.dn - 6); l = 3 + r() * 5; for (; x < w; x += P) { g.moveTo(x, d); g.quadraticCurveTo(x + l * 0.5, d - l * 0.45, x + l, d); g.quadraticCurveTo(x + l * 1.5, d - l * 0.45, x + l * 2, d); } } ln(1, i ? "#c3c6b2" : o.i); } // small wave marks
    g.restore(); if (o.b) { g.globalAlpha = o.b; inked(cap, PALE, 0.8, o.i); g.globalAlpha = 1; } inked(top, "", o.w, o.i);
    return { c: c, P: P, up: up, z: z };
  }
  // the i-th porthole's x, null after the last
  function holeX(D, i) { var n = Math.max(3, Math.round((2 * D - 40) / 33)); return i < n ? -D + 24 + i * (2 * D - 52) / (n - 1) : null; }
  // the deck's top (y = -7) and the posts are the physics' own. D: half the deck; mh: the mast
  // the mast with its lantern, apart from the ship: it pales while a country is in front of it. 0, 0: the deck's left end
  function paintMast(z, q, mh) {
    var c = sheet(48, mh + 10, z, 37, mh + 6, q);
    inked("M-7.4 " + (3 - mh) + "L-13-14M-6.6 " + -mh * 0.72 + "L-1-10", "", 0.9, SOOT + ".75)"); inked("M-8.8-8L-8.1 " + -mh + "H-5.9L-5.2-8Z", "#96683a", 1.4); inked("M-7.9-9L-7.5 " + (1 - mh), "", 1, SOOT + ".45)"); inked("M-9-20h4M-9-21.6h4M-8.6 " + (9 - mh) + "h3.2", "", 0.9, "#e3d3a8"); dot(-7, -mh - 1.6, 2.1, BRASS, 1.2);
    glow(-15.5, -31, 19, 0.7); inked("M-7-41.5H-15.5V-38M-11.5-41.5L-7-37", "", 1.5); inked("M-18.5-34.6h6l.9 7.2h-7.8z", "#ffe3a1", 1.2); inked("M-16.9-38h2.8l2.2 3.4h-7.2zM-19.7-27.4h8.4v2.2h-8.4zM-15.5-34v6", "#4a3a22", 1.1); // lantern
    return { c: c, x: 37, y: mh + 6, z: z, h: mh };
  }
  function paintShip(D, z, q) {
    var c = sheet(2 * D + 80, 86, z, D + 40, 28, q), r = rng(5), i, x, y, s, n = Math.max(3, Math.round(D / 22)), d = "M" + (6 - D) + "-18";
    var from = function (x) { g.setTransform(z, 0, 0, z, (D + 40 + x) * z, 28 * z); };
    // a line along the hull, rising to bow and stern
    var at = function (x, y, up) { x /= D; return y + 1 - up * x * x * x * (x < 0 ? -3.6 : 6.4); };
    var strake = function (y, up, end) { var p = new Path2D(), x = -D - 22; p.moveTo(x, at(x, y, up)); for (; x < D + 40; x += 9) p.lineTo(x, at(x, y, up)); if (end) { p.lineTo(D + 40, 80); p.lineTo(-D - 40, 80); } return p; };
    var rope = function (d) { d = new Path2D(d); inked(d, "", 2.4); inked(d, "", 1, "#d8c69b"); g.lineCap = "butt"; g.setLineDash([0.7, 1.5]); g.strokeStyle = SOOT + ".4)"; g.stroke(d); g.setLineDash([]); };
    for (i = 1; i <= n; i++) { s = (2 * D - 12) / n; x = 6 - D + i * s; d += "Q" + (x - s / 2) + "-12.5 " + x + "-18"; if (i < n) inked("M" + x + "-7V-19", "", 2.2); } rope(d); // the far rail
    from(-D);
    inked("M-8 1L-17 4C-21 18-20 36-15 52H-2Z", "#6b4526", 1.9); inked("M-13.5 4C-16 20-15 36-11 50", "", 0.8, SOOT + ".55)"); from(0); // rudder
    var hull = new Path2D("M" + (-D - 14) + "-15Q" + (-D - 7) + "-10.5 " + -D + "-9.5V-7H" + D + "V-9.5Q" + (D + 14) + "-10.5 " + (D + 28) + "-19C" + (D + 26) + "-4 " + (D + 19) + " 20 " + (D + 3) + " 43Q" + (D - 6) + " 54 " + (D - 22) + " 54H" + (14 - D) + "C" + (-D - 2) + " 52 " + (-D - 9) + " 18 " + (-D - 14) + "-15Z");
    g.save(); g.clip(hull); // from the rail down, each strake over the last
    [[-24, 1, "#a8743e", 0], [-4.5, 1, "#9a6834", 0.9], [1.6, 0.95, "#5d3d20", 1.5], [4.8, 0.9, "#93622f", 1.5], [10.2, 0.8, "#87572a", 0.9], [15.4, 0.68, "#553718", 1.5], [18.2, 0.6, "#7a4e27", 1.5], [20.6, 0.2, "#e6d9b6", 1.1], [22.3, 0.2, "#93402b", 1.1], [28, 0.18, "#813321", 0.9], [34, 0.15, "#702a19", 0.9]].forEach(function (a) { inked(strake(a[0], a[1], 1), a[2]); if (a[3]) inked(strake(a[0], a[1]), "", a[3], SOOT + ".85)"); });
    g.beginPath(); [[-4.5, 1.6, 1], [4.8, 10.2, 0.85], [10.2, 15.4, 0.75], [22.3, 28, 0.2]].forEach(function (a, j) { for (x = -D - 8 + j * 17 % 29; x < D + 24; x += 30 + r() * 12) { y = at(x, a[0], a[2]); s = at(x, a[1], a[2] - 0.05); g.moveTo(x, y); g.lineTo(x, s); y = (y + s) / 2; g.moveTo(x - 1.7, y); g.lineTo(x - 1.7, y + 0.1); g.moveTo(x + 1.7, y); g.lineTo(x + 1.7, y + 0.1); } }); // plank ends and nails
    for (i = 0; i < 60; i++) { x = -D - 10 + r() * (2 * D + 30); y = at(x, r() * 40 - 4, 0.7); s = 5 + r() * 12; g.moveTo(x, y); g.quadraticCurveTo(x + s / 2, y + r() - 0.5, x + s, y - 0.3); } ln(0.7, SOOT + ".45)");
    fade(g.createLinearGradient(-D - 14, 0, D + 28, 0), [0, SOOT + ".5)", 0.42, SOOT + ".08)", 0.7, "rgba(255,214,140,0)", 1, "rgba(255,214,140,.3)"]); g.fillRect(-D - 20, -30, 2 * D + 60, 90); box(-D, -1, 2 * D, 2.6, SOOT + ".38)");
    hatch(r, -D - 8, 2, D * 0.8, 24, D / 7, 5.5, 0.85, 0.5); hatch(r, -D * 0.2, 14, D, 12, D / 14, 4.5, 0.8, 0.4); g.restore();
    for (i = 0; (x = holeX(D, i)) !== null; i++) { y = at(x, 10, 0.8); s = i % 5 === 3; if (!s) glow(x, y, 11, 0.6); dot(x, y, 3.9, "#c08a50", 1.4); dot(x, y, 2.5, s ? "#22302f" : "#ffdf97", 0.9); }
    inked(hull, "", 2.3); g.globalCompositeOperation = "destination-over"; g.translate(-0.9, 0.9); inked(hull, "", 2); g.globalCompositeOperation = "source-over";
    from(D); inked("M25-17C24-4 17 20 1 42", "", 2.6, "#5d3d20"); inked("M9-4V3", "", 2.6); d = "M9 4V17M5 6.4H13M2.5 12.5C3.5 17.6 7 18.4 9 18.4S14.5 17.6 15.5 12.5"; inked(d, "", 3.7); inked(d, "", 1.5, "#7f8d8b"); inked("M.6 14.4L2.4 10.4 5 13.6ZM17.4 14.4L15.6 10.4 13 13.6Z", "#5b6866", 1.2); dot(9, 2.6, 1.9, "", 1.5); rope("M-1-19Q13-13 27-20"); // stem, anchor
    from(-D); rope("M1-19Q-7-13-13-17"); from(0);
    // the deck: its top edge is where cargo lands
    fade(g.createLinearGradient(-D, 0, D, 0), [0, "#a97a45", 1, "#e0b878"]); g.fillRect(-D, -7, 2 * D, 6); g.beginPath(); for (x = 9 - D; x < D - 4; x += 11 + r() * 5) { g.moveTo(x, -6.6); g.lineTo(x, -1.4); } ln(0.8, SOOT + ".6)"); box(1 - D, -6, 2 * D - 2, 0.9, "rgba(255,240,205,.7)"); pen(1.9); g.strokeRect(-D, -7, 2 * D, 6);
    for (i = -1; i < 2; i += 2) { from(i * (D - 3)); box(-3, -23, 6, 16, "#b98449"); box(-3, -23, 2, 16, SOOT + ".34)"); box(-3, -23, 6, 2.6, "#dcb273"); inked("M-3-16.6l6 1M-3-14.6l6 1M-3-12.6l6 1", "", 1.1, "#efe0b8"); inked("M-3-20.4h6M-3-23h6v16h-6z", "", 1.7); }
    return { c: c, x: D + 40, y: 28, z: z, D: D };
  }
  function paintFoam(D, z, q) { // foam along the hull; from y = 12 the ship's shade and lamplight on the water
    var c = sheet(2 * D + 80, 34, z, D + 40, 6, q), r = rng(23), x, e, n, i; g.beginPath();
    for (x = -D - 22; x < D + 16; x += 3 + r() * 10) { g.moveTo(x, 3); for (n = 1 + r() * 5 | 0; n--; x += e) { e = 3 + r() * 5; g.quadraticCurveTo(x + e / 2, -1.6 - r() * 2.6, x + e, 0.9); } g.lineTo(x, 3); g.closePath(); }
    g.fillStyle = PALE; g.fill(); ln(1.1, SOOT + ".8)");
    g.beginPath(); for (i = 0; i < D / 2.4; i++) { x = -D - 12 + r() * (2 * D + 8); n = r(); g.moveTo(x, 13 + n * 12); g.lineTo(x + (5 + r() * 14) * (1 - n * 0.6), 13 + n * 12); } ln(1.3, SOOT + ".42)");
    g.beginPath(); for (i = 0; (x = holeX(D, i)) !== null; i++) if (i % 5 !== 3) for (e = 0; e < 4; e++) { g.moveTo(x - 4.5 + e, 12.6 + e * 2.7); g.lineTo(x + 5 - e, 12.6 + e * 2.7); } ln(1.4, "rgba(255,206,120,.75)"); return { c: c, z: z };
  }

  // ---------- cargo: a country cut from a chart, in the physics' own outline (the ink wavers less than a unit) ----------
  function coast(out, seed) {
    var r = rng(seed), p = new Path2D(), n = out.length;
    out.forEach(function (a, i) { var b = out[(i + 1) % n], u = b.x - a.x, v = b.y - a.y, d = Math.hypot(u, v) || 1, j, w; if (!i) p.moveTo(a.x, a.y); for (j = 6; j < d - 3; j += 6) { w = (r() - 0.5) * 1.5; p.lineTo(a.x + (u * j - v * w) / d, a.y + (v * j + u * w) / d); } p.lineTo(b.x, b.y); });
    p.closePath(); return p;
  }
  function span(out, c, s) { var b = [1e9, 1e9, -1e9, -1e9]; out.forEach(function (v) { var x = v.x * c - v.y * s, y = v.x * s + v.y * c; b = [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)]; }); return b; }
  var TONE = { land: ["#dfbd74", "#b88d49"], hand: ["#c25a40", "#8c2f1d"], wait: ["#a59b84", "#7b725f"], crate: ["#d9ab6c", "#a5743d"] };
  // painted as it lies, so the light stays at the top right
  function paintCargo(o, out, a, z, k, tone, im, seed) {
    var p = o.p || (o.p = coast(out, seed)), C = Math.cos(a), S = Math.sin(a), b = span(out, C, S), f = z / k, w = (b[2] - b[0]) * f, h = (b[3] - b[1]) * f, x = 5 - b[0] * f, y = 5 - b[1] * f, r = rng(seed * 7 + 1), i, u, v;
    var lie = function (d) { g.setTransform(z * C, z * S, -z * S, z * C, (x + d) * k, (y - d) * k); lw = 1 / f; }, flat = function () { g.setTransform(k, 0, 0, k, 5 * k, 5 * k); lw = 1; };
    o.c = sheet(w + 10, h + 10, k, 5, 5); o.x = x / f; o.y = y / f; o.a = a; o.z = z; o.t = tone; o.im = im;
    for (i = -3; i < 0; i++) { lie(0.95 * i); inked(p, "#1d150a"); } lie(0); g.save(); g.clip(p); b = span(out, 1, 0); u = b[2] - b[0]; v = b[3] - b[1];
    if (im) { i = Math.max(u / 4, v / 3); g.drawImage(im, b[0] + u / 2 - 2 * i, b[1] + v / 2 - 1.5 * i, 4 * i, 3 * i); }
    flat(); if (im) { box(-5, -5, w + 10, h + 10, "rgba(226,206,160,.16)"); g.globalCompositeOperation = "multiply"; } // a flag is printed on the same old paper
    fade(g.createLinearGradient(w * 0.85, 0, w * 0.15, h), im ? [0, "#fff0cf", 0.5, "#f0dcb0", 1, "#b59a6a"] : [0, TONE[tone][0], 1, TONE[tone][1]]); g.fillRect(-5, -5, w + 10, h + 10); g.globalCompositeOperation = "source-over";
    if (tone === "crate") { lie(0); g.beginPath(); for (i = 1; i < 4; i++) { g.moveTo(b[0], b[1] + v * i / 4); g.lineTo(b[2], b[1] + v * i / 4); } ln(0.9, SOOT + ".6)"); i = Math.min(u, v) * 0.17; g.beginPath(); g.rect(b[0] + i, b[1] + i, u - 2 * i, v - 2 * i); g.moveTo(b[0] + i, b[3] - i); g.lineTo(b[2] - i, b[1] + i); ln(1.3); }
    lie(1.7); inked(p, "", 6, SOOT + ".26)"); lie(-1.1); inked(p, "", 2.4, "rgba(255,246,216,.5)"); // shade lower left, light upper right
    flat(); hatch(r, -4, h * 0.2, w * 0.62, h * 0.8, Math.max(3, w * h / 620), 6, 0.95, 0.48); rough(); g.restore(); lie(0); inked(p, "", 1.9);
  }
  // ---------- the animals, 17 units tall, feet at 0: lists of [path, fill, line] ----------
  var BEAST = [
    [["M4-1.5C10-1 11.5-7 8.5-10.5", 0, 3.2], ["M4-1.5C10-1 11.5-7 8.5-10.5", 0, 1.5, "#9a958a"], ["M-5 0C-6.5-6-4.5-10.5 0-10.5S6.5-6 5 0Z", "#8f8b82", 1.1], ["M-2-.6C-3-5-1.5-8.5 0-8.5S3-5 2-.6Z", "#dcd4c2"], ["M-4.5-13L-4.5-18-1.5-16H1.5L4.5-18 4.5-13C4.5-10 2-9 0-9S-4.5-10-4.5-13Z", "#8f8b82", 1.1], ["M-1-16L-.6-14.5M1-16L.6-14.5M-.8-11.5L0-11 .8-11.5", 0, 0.7], [[-1.9, -12.9], INK], [[1.9, -12.9], INK]],
    [["M-1.5-3L-8.5 2.5-5 3 1.5-2Z", "#3f6238", 1.1], ["M-3-.4C-6.5-6-5-13 .4-15S5.5-5 3-.4Z", "#6c9150", 1.1], ["M-4.5-10C-5.5-5-2-1.5 1.5-2 .6-6-.8-9.5-4.5-10Z", "#3f6238", 0.9], ["M-3-13.5C-3-19 4.5-19 4.5-14 4.5-10.5-2.5-10-3-13.5Z", "#A8442E", 1.1], ["M4-16C7.5-16 8-12.5 6-11 6-13 5-13 4-13Z", "#dab66b", 0.9], [[2, -14.6], PALE, 0, 1.4], [[2.2, -14.6], INK]],
    [["M-5-2.5L-8.5 0M-3.5-1.5L-5.5.8M5-2.5L8.5 0M3.5-1.5L5.5.8M-2-6.5L-2.5-9.5M2-6.5L2.5-9.5", 0, 1.3], ["M-5.5-5.5C-10.5-7-11-12-7-13L-7.5-10.5-5-11.5C-4-8.5-5-6.5-5.5-5.5ZM5.5-5.5C10.5-7 11-12 7-13L7.5-10.5 5-11.5C4-8.5 5-6.5 5.5-5.5Z", "#c4573c", 1.1], ["M-7-3.5C-6.5-8.5 6.5-8.5 7-3.5 5.5-.4-5.5-.4-7-3.5Z", "#b24a31", 1.1], ["M-3.5-3Q0-2 3.5-3", 0, 0.8], [[-2.6, -9.6], INK, 0, 1], [[2.6, -9.6], INK, 0, 1]],
    [["M4-1C9 .4 12-3 9.5-7.5", 0, 2.6], ["M4-1C9 .4 12-3 9.5-7.5", 0, 1.1, "#c39a86"], ["M-5 0C-6-5.5-4-10 0-10S6-5.5 5 0Z", "#978b7a", 1.1], ["M-5-15.5a2 2 0 1 0 4.5 0a2 2 0 1 0-4.5 0M0-16a2 2 0 1 0 4.5 0a2 2 0 1 0-4.5 0", "#d3a694", 1], ["M-4-12C-4-15.5 3-16 6-12 5.5-9.5 3-9 0-9S-4-9.5-4-12Z", "#978b7a", 1.1], ["M-4.5-10C-2-8.5 2-8.5 4.5-10L4-7C1.5-6-2-6-4-7.5ZM-3.5-8L-7-3.5-4-3-2-7Z", "#A8442E", 1], [[1.4, -12.9], INK], [[5.6, -11.7], INK, 0, 0.9]],
    [["M-3 .2h2.5M.8.2h2.5", 0, 1.8, "#d9772c"], ["M-4.5 0C-7-5-6-12-1-13.5 4.5-14 6-6 4.5 0Z", "#2b3134", 1.1], ["M-1.2-.8C-3-4.5-2-10 1.2-10.5 4.5-9 5-4 3-.8Z", "#F6EEDC", 0.7], ["M-3.5-14C-3.5-19 4.5-19 4.5-14 4.5-10.5-3-10.5-3.5-14Z", "#2b3134", 1.1], ["M-.6-14C-.4-17 4-17 4-14 4-11.5-.4-11.5-.6-14Z", "#F6EEDC"], ["M3.5-16C7-16 9-14 9-13 7-12 5-11.5 3.5-12Z", "#d9772c", 0.9], ["M5.5-15.5Q6.5-13.5 5.5-12", 0, 0.7, "#dab66b"], [[1.9, -14.4], INK]],
    [["M-4-2C-11-1-12.5-9-8.5-10-5.5-11-5-7.5-7.5-7.5", 0, 2.7], ["M-4-2C-11-1-12.5-9-8.5-10-5.5-11-5-7.5-7.5-7.5", 0, 1.2, "#8a5a2b"], ["M-5 0C-6-6-4-10 0-10S6-6 5 0Z", "#8a5a2b", 1.1], ["M-2.5-.6C-3.5-5-1.5-8.5 0-8.5S3.5-5 2.5-.6Z", "#d3ac79"], ["M-7-13a2 2 0 1 0 4 0a2 2 0 1 0-4 0M3-13a2 2 0 1 0 4 0a2 2 0 1 0-4 0", "#d3ac79", 1], ["M-4.5-13C-4.5-18.5 4.5-18.5 4.5-13 4-8-4-8-4.5-13Z", "#8a5a2b", 1.1], ["M0-15C-3.5-16.5-4-12-2.5-10.5-1-9 1-9 2.5-10.5 4-12 3.5-16.5 0-15Z", "#e0bd8b"], ["M-1.2-10.5Q0-10 1.2-10.5", 0, 0.7], [[-1.5, -13], INK], [[1.5, -13], INK]],
    [["M.4-2V0M3-2V0M-.6.2h2M2 .2h2.5", 0, 1.1, "#d9772c"], ["M-12.5-4.5L-6-6.5-5.5-3Z", "#2b3134", 1], ["M-8.5-4.5C-4.5-9 .6-9.5 3-9 2.5-12.5 4.5-15 7-14.5 9.5-14.5 10.5-12.5 10-10.5 9-6 6-2 1.5-2-2.5-1.5-5.5-2.5-8.5-4.5Z", "#F6EEDC", 1.1], ["M9.5-13L13.5-11.5 9.5-11Z", "#dab66b", 0.9], [[7.4, -12.4], INK]]
  ], ARM = ["#8f8b82", "#3f6238", "#c4573c", "#978b7a", "#2b3134", "#8a5a2b"];
  function shaded(im, w, h, z) { var c = sheet(w + 4, h + 4, z, 3, 1); g.shadowColor = SOOT + ".6)"; g.shadowOffsetX = -1.4 * z; g.shadowOffsetY = 1.2 * z; g.drawImage(im, 0, 0, w, h); return c; } // a hard shadow to the lower left
  function beastOf(id) {
    var o = sc.beast[id], z = sc.bz * 0.9, c;
    if (!o) { c = sheet(30, 25, z, 15, 21, Math.pow(goal, -0.6)); BEAST[id].forEach(function (a) { if (a[0].push) dot(a[0][0], a[0][1], a[3] || 0.75, a[1]); else inked(a[0], a[1], a[2], a[3]); }); o = sc.beast[id] = { c: shaded(c, 30, 25, z), x: 18, y: 22, z: z }; g = cx; lw = 1; }
    return o;
  }
  function topAt(out, a) { // the outline's upper edge over its middle: a stowaway stands there
    var c = Math.cos(a), s = Math.sin(a), m = 0, i, p, x, y, u, v; for (i = out.length; i-- >= 0; u = x, v = y) { p = out[i < 0 ? out.length - 1 : i]; x = p.x * c - p.y * s; y = p.x * s + p.y * c; if (u > 0 !== x > 0) m = Math.min(m, v - (y - v) * u / (x - u)) || m; } return m;
  }

  // ---------- paper ----------
  // at its real size, with a dark edge and, for big words, a pale one
  function say(t, x, y, size, fill, dark, pale) {
    g.save(); g.translate(x, y); g.scale(1 / vk, 1 / vk); lw = vk; g.font = (pale ? "" : "800 ") + size * vk + "px " + (pale ? sc.title : sc.font);
    if (dark) { pen(dark, pale ? INK : "#1a1d20"); g.strokeText(t, 0, 0); } if (pale) { pen(pale, PALE); g.strokeText(t, 0, 0); } g.fillStyle = fill; g.fillText(t, 0, 0); lw = 1; g.restore();
  }
  function wide(t, size) { cx.save(); cx.font = "800 " + size * vk + "px " + sc.font; var w = cx.measureText(t).width / vk; cx.restore(); return w; }
  function slip(t, x, y, size) { var w = wide(t, size) + size * 1.3; g.save(); g.translate(x, y); paper(new Path2D("M" + -w / 2 + " " + -size * 1.2 + "h" + w + "v" + size * 1.75 + "h" + -w + "z")); g.restore(); say(t, x, y, size, INK); }
  function seed(cc) { return cc.charCodeAt(0) * 31 + cc.charCodeAt(1); }
  function paintTicket(s) { // 0, 0: its corner
    var o = {}, k = vk, c; paintCargo(o, s.p.map(function (q) { return { x: q[0] * 0.34, y: q[1] * 0.34 }; }), 0, k, k * 0.62, "land", null, seed(s.cc));
    c = sheet(62, 74, k, 10, 10); inked("M8 2V-10M38 2V-10", "", 1.2); paper(new Path2D("M0 0H46V12.4a2.6 2.6 0 0 0 0 5.2V58H0V17.6a2.6 2.6 0 0 0 0-5.2Z")); g.setLineDash([1.2, 3]); inked("M5 15H42", "", 1); g.setLineDash([]); dot(8, 3.4, 1.6, BRASS, 0.9); dot(38, 3.4, 1.6, BRASS, 0.9);
    g.textAlign = "center"; say("Next", 23, 11, 9.5, INK); g.drawImage(o.c, 23 - o.x, 35 - o.y, o.c.width / k, o.c.height / k); return c;
  }
  function paintTag(t, lit) { // 0, 0: where the words begin
    var w = wide(t, 12), c = sheet(w + 34, 30, vk, 8, 17); inked("M" + (w + 9) + "-4.6Q" + (w + 15) + "-5 " + (w + 17) + " 6", "", 1.3); paper(new Path2D("M-4.5-12.4H" + (w + 5) + "L" + (w + 12.5) + "-8.4V-.8L" + (w + 5) + " 3.2H-4.5Z"), lit && LAMP); dot(w + 9, -4.6, 1.7, "#5d3d20", 1); say(t, 0, 0, 12, lit ? INK : "#8c2f1d"); return c;
  }

  // ---------- one frame, in units of 1/360 of the width ----------
  var goal = 1; // the zoom the view is heading for: still parts are painted for that
  function px(x) { return x * zoom + 180; }
  function py(y) { return (y - vt) * zoom; }
  function ride(on) { var c = on ? Math.cos(listA) : 1, s = on ? Math.sin(listA) : 0, y = py(WATER); g.setTransform(vk * c, vk * s, -vk * s, vk * c, vk * (180 - 180 * c + y * s), vk * (y - 180 * s - y * c + (on ? sinkV * zoom : 0))); } // on: with the ship's lean and draught
  function lay(c, x, y, f) { f = (f || 1) / vk; g.drawImage(c, x, y, c.width * f, c.height * f); }
  function stamp(o, x, y, s) { s *= zoom; lay(o.c, x - o.x * s, y - o.y * s, s * vk / o.z); }
  function stale(o) { return !o || Math.abs(o.z / vk / goal - 1) > 0.04; }
  function cargo(o, x, y, a, sq) { g.save(); g.translate(px(x), py(y)); if (sq) g.scale(1 + 0.07 * sq, 1 - 0.07 * sq); if (a !== o.a) g.rotate(a - o.a); stamp(o, 0, 0, 1); g.restore(); }
  function beast(id, x, y, pose, t) { // arms live, behind the body
    var s = 0.9 * zoom, wob = !reduce && pose === "wobble" ? Math.sin(t / 60) * 0.5 : 0, arm = pose === "hold" || pose === "cheer" ? -1.2 : pose === "brace" ? 0.2 : -0.4, i, o = beastOf(id);
    g.save(); g.translate(x, y - (!reduce && pose === "cheer" ? Math.abs(Math.sin(t / 120)) * 4 * s : 0)); g.rotate(wob * 0.2); g.scale(s, s);
    if (id !== 2) { g.beginPath(); for (i = -1; i < 2; i += 2) { g.moveTo(3.4 * i, -6.6); g.quadraticCurveTo(6.6 * i, -6.4, 7.4 * i, 6 * arm - 6 - 6 * wob * i); } ln(3.3); ln(1.5, ARM[id]); }
    g.scale(1 / s, 1 / s); stamp(o, 0, 0, 0.9); g.restore();
  }
  // painted when first needed, then one part a frame
  function stillParts(W, H, lineY) {
    var sw = L.swell, wi = L.wind, k = vk, D = deckW() / 2, z = k * goal, q = Math.pow(goal, -0.6), i, o, r, n; st = Math.min(1, sw * 0.13 + wi * 0.14);
    if (sc.W !== W) sc = { W: W, grain: sc.grain, beast: {}, font: css("--font", "sans-serif"), title: css("--title", "sans-serif") };
    if (sc.H !== H || sc.st !== st) {
      sc.H = H; sc.st = st; sc.sky = paintSky(W, H, k); sc.shore = paintShore(k * 0.66); sc.cloud = []; r = rng(17); n = Math.min(5, H / k / 90 | 0);
      for (i = 0; i < n; i++) { o = 62 + r() * 58; sc.cloud.push({ c: paintCloud(k, 31 + i * 7, o, o * (0.3 + r() * 0.12)), x: (i + r() * 0.6) / n, y: (0.04 + 0.5 * ((i * 2 + 1) % n) / n + r() * 0.06) * (H / k - 70), v: 0.7 + r() * 0.6 }); }
    }
    if (sc.sw !== sw || sc.wi !== wi) {
      sc.sw = sw; sc.wi = wi; r = sc.row; sc.row = [[9, 20, 12, 0.7, 0.15, "#9db5a4", "#74908a"], [17, 30, 14, 1.3, 0.6, "#7f9f95", "#5a7a75"], [25, 42, 18, 1.8, 1, "#64877f", "#44635f"], [34, 54, 24, 2.4, 1.8, "#486965", "#2f4f4e"], [51, 72, 42, 2.9, 2.2, "#2f4f4d", "#1e3839"]].map(function (a, i) {
        return { p: r && r[i].p, old: 1, y: a[0], l: a[1] + sw * (1 + i * 1.8), dn: a[2], a: a[3] + sw * a[4], c: mix(a[5], a[6]), m: i + 1, f: 0.4 + i * 0.07, i: i > 2 ? INK : ["#5d7a74", "#3a5552", "#172423"][i], w: 0.8 + i * 0.4, b: wi && i && Math.min(1, 0.35 + wi * 0.2), s: 40 + i, v: (1.3 + wi * 4.5 + sw * 0.8) * (0.35 + i * 0.2) }; });
    }
    i = Math.round(-lineY); n = i > 87 ? 70 : i > 61 ? i - 16 : i + (wi ? 38 : 10); o = sc.mast; // the mast's top: below the flags, or on a low line behind the tag (above it in a wind)
    if (stale(o) || o.h !== n) { sc.mast = paintMast(z, q, n); if (o) return; }
    o = sc.ship; if (stale(o) || o.D !== D) { sc.ship = paintShip(D, z, q); sc.foam = paintFoam(D, z, q); if (stale(sc.bz && { z: sc.bz })) { sc.bz = z; sc.beast = {}; } if (o) return; }
    for (i = 0; i < 5; i++) { r = sc.row[i]; if (r.old || stale(r.p)) { o = r.p; r.p = paintRow(r, W, z, q); r.old = 0; if (o) return; } }
  }
  function row(i, t) { // it slides and heaves; before the hull it tips with the ship
    var o = sc.row[i], p = o.p, x = (t * 0.001 * o.v + 2.2 * Math.sin(t / 900 + i * 2)) % p.P, f = vk * zoom / p.z, w = p.P * zoom;
    ride(0); g.translate(180, py(o.y) + (0.35 + L.swell * 0.42) * Math.sin(t / 1300 + i * 1.9) * zoom); if (i > 2 && !reduce) g.rotate(ship.angle * 0.4);
    x = ((x < 0 ? x : x - p.P) - 18) * zoom - 180; do { lay(p.c, x, -p.up * zoom, f); x += w; } while (x - w + p.c.width / p.z * zoom < 200);
  }
  function flags(y, a, b, every, fill, t) { // the rope's small flags, a to b
    var w = L.wind, x, m; g.beginPath();
    for (; a < b; a += every) { x = 12 + a * 20; m = w * 1.5 + (reduce ? 0 : w * Math.sin(t / (280 - w * 40) - a * 1.1) + 0.5 * Math.sin(t / 900 + a)); g.moveTo(x, y); g.lineTo(x + 8.6, y); g.lineTo(x + 4.3 + m, y + 9.6 - m * 0.35); g.closePath(); }
    g.fillStyle = fill; g.fill(); ln(1.1);
  }
  function pennant(x, y, t, u) { // limp in a calm, straight out in a strong wind
    var w = L.wind, i, s, a, e; g.beginPath();
    for (i = -7; i < 8; i++) { s = 1 - Math.abs(i) / 7; a = [1.32, 0.5, 0.2, 0.05][w] * (0.75 + 0.35 * s); e = (i < 0 ? -1 : 1) * (5.2 * (1 - s) + 0.4) + Math.sin(s * 5.5 - t / (w ? 300 - w * 65 : 1100)) * (w ? 2.2 : 0.8) * s; g.lineTo(x + (30 * s * Math.cos(a) - e * Math.sin(a)) * u, y + (30 * s * Math.sin(a) + e * Math.cos(a)) * u); }
    g.closePath(); g.fillStyle = RUST; g.fill(); ln(1.5 * Math.max(0.7, u));
  }
  var CROWN = new Path2D("M-15 5C-15-3-19-9-22-15-16-13-12-9-10-3-10-12-11-20-7-27-4-20-3-12-1-6 1-13 3-22 8-30 9-21 8-12 8-4 11-10 16-15 22-17 19-10 15-4 15 5Z"), DASH = [[], [2.4, 3.2], [3, 5], [3.5, 4.5], [6, 7]], GUST = new Path2D("M0 0C18-5 36 4 58-1C70-4 70-14 62-13C56-12 57-5 63-7M10 6C26 3 34 8 48 5"), jenny;
  function inkScene(W, H, k, lineY, top, want) {
    var T = time + cheerT, t = reduce ? 0 : T, wi = L.wind, D = deckW() / 2, h = H / k, done = S.judged && S.cleared, over = done || S.height >= L.lineKm && S.i >= need(), hk = S.judged || !engine ? S.height : shownKm(), ly, i, j, b, o, f, x, y, s, im, busy;
    vk = k; vt = top; goal = want; ly = py(lineY); stillParts(W, H, lineY); g = cx; lw = 1; g.globalAlpha = 1; g.textAlign = "center"; g.textBaseline = "alphabetic";
    // sky, clouds, far gulls, lines for the wind
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(sc.sky, 0, 0); ride(0);
    for (i = 0; i < sc.cloud.length; i++) { o = sc.cloud[i]; x = 360 + o.c.width / k; lay(o.c, (o.x * x + t * 0.001 * o.v * (0.8 + wi * 5)) % x - x + 360, o.y); }
    g.beginPath(); for (i = 0; i < 3; i++) { s = 1 - i * 0.2; x = (78 + i * 97 + t * 0.004 * (1 + wi) * (1 + i * 0.2)) % 400 - 20; y = (0.24 + i * 0.13 % 0.3) * (h - 80) + 4 * Math.sin(t / 1700 + i); f = reduce ? 0.2 : Math.sin(t / 190 + i * 2) * Math.max(0, Math.sin(t / 1900 + i * 2)); for (j = -1; j < 2; j += 2) { g.moveTo(x, y); g.quadraticCurveTo(x + 3.4 * s * j, y - (3.8 + 1.5 * f) * s, x + 7 * s * j, y - (1 + 3 * f) * s); } } ln(1.2, TEAL + ".9)");
    for (i = 0; i < wi * 2; i++) { f = reduce ? 0.3 + i * 0.12 : (t / (5200 - wi * 900) + i * 0.39) % 1; g.save(); g.translate(f * 470 - 90, (0.12 + i * 0.37 % 0.75) * (h - 90)); if (i % 2) g.scale(1.1, -1); g.globalAlpha = 0.55 * Math.sin(f * Math.PI); pen(1.2, "#1c3030"); g.stroke(GUST); g.restore(); }
    lay(sc.shore, 5, py(11) - sc.shore.height / k + 1); row(0, t); row(1, t); row(2, t);
    // the load line; its flags light up one by one while it holds
    ride(1); j = done ? 17 : holdT > 0 ? Math.max(1, Math.round(17 * holdT / HOLD)) : 0;
    g.beginPath(); g.moveTo(-9, ly); g.lineTo(369, ly); if (over) ln(12, "rgba(255,226,150,.5)"); ln(4.8); ln(2.9, over ? LAMP : "#c2533a"); g.setLineDash(DASH[1]); pen(2.9, over ? "#f9dc95" : "#d99a7c"); g.lineCap = "butt"; g.stroke(); g.setLineDash(DASH[0]);
    flags(ly + 2, j + j % 2, 17, 2, RUST, t); flags(ly + 2, j + 1 - j % 2, 17, 2, PALE, t); if (j) flags(ly + 2, 0, j, 1, LAMP, t);
    // the gauge's pole, as high as the line or the stack
    y = Math.min(ly, py(-hk * S.k)) - 3; box(347.5, y, 5, h, "#8a5a2b", 1.4); dot(350, y, 3, BRASS, 1.4);
    // the ship and her crew
    o = ship.parts[1]; g.save(); g.translate(px(o.position.x), py(o.position.y)); g.rotate(ship.angle); s = sc.mast.h;
    // the country in hand is there to be recognised: mast, lantern and pennant pale while it is in front of them
    b = hover && state === "aim" ? hoverPos() : 0; f = b && b.x - halfWidth(hover) < 26 - D && b.y + halfHeight(hover) > o.position.y - s - 8 ? 0.16 : 1; sc.pale = reduce || !sc.pale ? f : sc.pale + (f - sc.pale) * 0.16;
    g.globalAlpha = sc.pale; if (wi || s === 70) pennant((-D - 7) * zoom, (5.5 - s) * zoom, t, zoom * Math.min(1, s / 66)); stamp(sc.mast, -D * zoom, 0, 1); g.globalAlpha = 1; stamp(sc.ship, 0, 0, 1);
    var ct = T - crew.t, cs = crew.s; if (cs !== "watch" && ct > (cs === "cheer" ? 1400 : 700)) crew.s = cs = "watch";
    if (!jenny) { jenny = new Image(); jenny.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent((window.MX_TURTLE_SVG || "").replace(/#\w{6}/g, function (c) { return { "#9fc98b": "#7d9a5a", "#ffffff": "#F6EEDC", "#dcedf5": "#E3D3A8", "#a9d3e8": "#9FB39A", "#b4237d": RUST, "#f3d98a": BRASS }[c] || INK; })); }
    if (!sc.beast.t && jenny.complete && jenny.naturalWidth) { sc.beast.t = { c: shaded(jenny, 28, 28, sc.bz), x: 17, y: 29, z: sc.bz }; g = cx; lw = 1; }
    if (sc.beast.t) { g.save(); g.translate((D + 16) * zoom, -8 * zoom);
      if (cs === "duck") g.scale(1.08, 0.72); else if (cs === "wince") { g.translate(Math.sin(T / 30) * 1.5 * zoom, 0); g.scale(0.94, 0.9); } else if (cs === "cheer") g.translate(0, -Math.abs(Math.sin(ct / 140)) * 10 * zoom); else if (cs === "look") { g.rotate(crew.side * 0.35); g.translate(crew.side * 4 * zoom, 0); } else if (hover) g.rotate(Math.max(-0.2, Math.min(0.2, (hover.x - D) / 400)));
      stamp(sc.beast.t, 0, 0, 1); g.restore(); }
    for (wobbling = false, i = pieces.length; i--;) { b = pieces[i]; if (!b.mxGone && !(b === lastBody && state === "fall") && b.speed > 0.6) wobbling = true; }
    // gull and deckhand crab
    f = cs === "cheer" || cs === "look" || wobbling ? Math.sin(T / 70) : 0.05; s = 0.8 * zoom; g.save(); g.translate((3 - D) * zoom, -23 * zoom); stamp(beastOf(6), 0, 0, 0.8); g.scale(s, s); g.beginPath(); g.moveTo(3, -7.4); g.quadraticCurveTo(-3, -9.5 - 9 * f, -11, -5 - 12 * f); g.quadraticCurveTo(-4, -2.6 - 4 * f, 3, -4.4); g.closePath(); g.fillStyle = "#93a39d"; g.fill(); ln(1.1); g.restore();
    stamp(beastOf(2), (30 - D + (cs !== "watch" && !reduce ? Math.sin(T / 50) * 4 : 0)) * zoom, (cs === "cheer" ? -7 - Math.abs(Math.sin(ct / 90)) * 5 : -7) * zoom, 0.72); g.restore();
    if (wobbling && crew.s === "watch" && !done) crewDo("wince");
    if (sc.tagL !== L || sc.tagO !== over || sc.tagF !== fontsIn) { sc.tagL = L; sc.tagO = over; sc.tagF = fontsIn; sc.tag = paintTag("Load line · " + fmt(L.lineKm) + " km", over); g = cx; }
    // a country waiting at the left, low over an empty deck, stood on this tag (or its "Now" did): until the next country the tag hangs at the right end
    if (!lineEnd && state === "aim" && hover && startX() < 0) { o = hoverPos(); f = halfHeight(hover); if (px(o.x - halfWidth(hover)) < sc.tag.width / k - 20 && py(o.y + f) > ly - 19 && py(o.y - f) - 40 < ly && py(stackTop()) > ly + 14) lineEnd = 20; }
    lay(sc.tag, lineEnd ? 347 - sc.tag.width / k : -2, ly - 22);
    // the stowaways, behind the cargo: they peep over its edge and never cover a country's outline
    if (save.look.stow) for (i = 0; i < pieces.length; i++) { b = pieces[i]; if (!b.mxGone && b.mxStow != null) beast(b.mxStow, px(b.position.x), py(b.position.y + topAt(b.mxOutline, b.angle)) + 1, b === lastBody && state === "fall" ? "hold" : done ? "cheer" : b.mxLand != null && T - b.mxLand < 400 ? "brace" : wobbling ? "wobble" : "stand", T); }
    // the cargo; what goes overboard sinks behind the front waves
    for (i = 0; i < pieces.length; i++) {
      b = pieces[i]; o = b.mxArt || (b.mxArt = {}); f = 0;
      if (b.mxGone) { if (reduce) continue; f = (T - (b.mxSank == null ? b.mxSank = T : b.mxSank)) / 1100; if (f >= 1) continue; }
      im = save.look.flags && b.mxShow && !b.mxCrate ? flagImg(b.mxCC) : null; if (im && !(im.complete && im.naturalWidth)) im = null; j = b.mxCrate ? "crate" : "land";
      if (!o.c || o.im !== im || o.t !== j || !busy && !f && (stale(o) || Math.abs(b.angle - o.a) > (b.speed < 0.3 ? 0.1 : 0.5))) { paintCargo(o, b.mxOutline, b.angle, k * goal, k, j, im, seed(b.mxCC)); g = cx; lw = 1; busy = 1; }
      cargo(o, b.position.x + (!reduce && wobbling && !done ? Math.sin(T / 23 + b.id) * 0.6 : 0), b.position.y + f * f * (62 - b.bounds.min.y), b.angle + f * (b.position.x < 0 ? -0.5 : 0.5), reduce || b.mxLand == null ? 0 : Math.max(0, 1 - (T - b.mxLand) / 220));
    }
    if (save.look.stow) {
      for (i = 0; i < deckStow.length; i++) { o = deckStow[i]; f = reduce ? 1 : Math.min(1, (T - o.t) / 600); beast(o.id, px(o.x0 + (o.x1 - o.x0) * f), py(o.y0 + (DECK_Y - o.y0) * f - (reduce ? 0 : Math.sin(f * Math.PI) * 40)), f < 1 ? "hold" : done ? "cheer" : "stand", T); }
    }
    // the front of the sea
    ride(0); for (i = ripples.length; i--;) { o = ripples[i]; f = (T - o.t) / 1500; if (f >= 1) { ripples.splice(i, 1); continue; } if (reduce) continue;
      if (f < 0.42) { s = f / 0.42; g.save(); g.translate(px(o.x), py(WATER + 9)); g.scale((0.9 + 0.5 * s) * zoom, 0.01 + 1.15 * zoom * Math.sin(Math.PI * Math.pow(s, 0.6))); inked(CROWN, PALE, 1.4); g.restore(); }
      for (s = f / 0.6, j = 0; s < 1 && j < 9; j++) dot(px(o.x + (j - 4) * (5 + 9 * s)), py(WATER + 6 - (20 + j * 7 % 5 * 7) * 4 * s * (1 - s)), (1.3 + j * 3 % 4 * 0.5) * zoom, PALE, 1.1 * zoom); }
    b = sc.foam.c; f = zoom / sc.foam.z; j = 12 * sc.foam.z; g.drawImage(b, 0, 0, b.width, j, px(-D - 40), py(26.4 + 0.8 * Math.sin(t / 700)), b.width * f, j * f); row(3, t);
    ride(0); g.drawImage(b, 0, j, b.width, b.height - j, px(-D - 40 + 0.9 * Math.sin(t / 610)), py(36.5 + 0.5 * Math.sin(t / 830)), b.width * f, (b.height - j) * f);
    for (i = 0; i < ripples.length; i++) { o = ripples[i]; f = reduce ? 0.3 : (T - o.t) / 1500; for (j = 0; j < 2; j++) { s = f - j * 0.16; if (s <= 0) continue; g.globalAlpha = 1 - f; g.beginPath(); g.ellipse(px(o.x), py(WATER + 13), (8 + 40 * s) * zoom, (2 + 6 * s) * zoom, 0, 0, 6.2832); ln(3 * zoom); ln(1.6 * zoom, PALE); } g.globalAlpha = 1; }
    row(4, t); ride(0);
    if (wi > 1 && !reduce) { g.beginPath(); for (i = 0; i < wi * 9; i++) { b = i / 6 | 0; j = i % 6; f = t / 1150 + b * 0.37 + j * 0.035; s = Math.floor(f); f -= s; x = (s * 0.382 + b * 0.29) % 1 * 360 + f * (34 + j * 9) + i % 3 * 3; y = py(29) - Math.sin(f * 3) * (7 + j * 3.4); s = i % 3 && (2 + i % 4) * (1 - f * 0.5); g.moveTo(x - s, y + s * 0.8 * Math.cos(f * 3)); g.lineTo(x, y + 0.1); } ln(2.9, TEAL + ".9)"); ln(1.3, PALE); }
    // a sign, behind the country that waits and its "Now"; names, then the piece in hand and its landing shadow
    var sign = !done && !(holdT > 0) && S.height >= L.lineKm && aboard() < need() && !S.judged && (nextLeft() ? 193 : 161);
    if (sign) slip("Load " + (need() - aboard()) + " more before the line counts", sign, 26, 15);
    ride(1); g.textBaseline = "middle"; for (i = 0; i < pieces.length; i++) { b = pieces[i]; if (!b.mxGone && b.mxShow && b.position.y < WATER) say(b.mxCrate ? "crate" : byCC[b.mxCC].n, px(b.position.x), py(b.position.y), Math.max(9, 10.5 * zoom), PALE, 3); } g.textBaseline = "alphabetic";
    if (hover && (state === "aim" || state === "earn")) {
      var at = hoverPos(), gy = landY(), first = state === "aim" && L.tut === 1 && S.i === 0 && !touched, hh = halfHeight(hover); o = hover.mxArt || (hover.mxArt = { out: localOutline(hover.s, S.k, hover.crate) }); j = state === "earn" ? "wait" : hover.crate ? "crate" : "hand"; x = px(at.x); y = py(at.y);
      if (stale(o.c && o) || o.t !== j || o.a !== hover.ang) { paintCargo(o, o.out, hover.ang, k * goal, k, j, null, seed(hover.s.cc)); g = cx; lw = 1; }
      if (state === "aim" && gy !== null && gy > at.y + 6) {
        g.beginPath(); g.moveTo(x, y); g.lineTo(x, py(gy)); g.setLineDash(DASH[2]); ln(3, FOAM + ".55)"); ln(1.4); g.setLineDash(DASH[0]);
        g.save(); g.translate(x, py(gy)); g.rotate(hover.ang); g.scale(zoom, zoom); lw = 1 / zoom; inked(o.p, "rgba(168,68,46,.3)", 3.4, FOAM + ".75)"); g.setLineDash(DASH[3]); inked(o.p, "", 1.7, "#5e1d10"); g.restore(); lw = 1;
      }
      if (first) { s = (Math.max(halfWidth(hover), hh) + 8 + 5 * (reduce ? 0.5 : 0.5 + 0.5 * Math.sin(T / 260))) * zoom; g.setLineDash(DASH[4]); dot(x, y, s, "", 4.6); ln(2.6, LAMP); g.setLineDash(DASH[0]); }
      if (save.look.stow && state === "aim") beast(stowFor(S.i), x, py(at.y + topAt(o.out, hover.ang)) + 1, "hold", T);
      cargo(o, at.x, at.y, hover.ang, 0);
      if (first) slip("Drag me, then let go", x, y - s - 8, 13); else if (state === "aim") { s = Math.max(13, py(at.y - hh) - (save.look.stow ? 27 : 12)); if (!sign || s > 44 || Math.abs(x - sign) > 108) say("Now", x, s, 11, PALE, 3); }
    }
    // the gauge's scale, in tenths
    s = py(DECK_Y) - ly; f = s * Math.max(0, Math.min(1, hk / L.lineKm)); box(343.8, ly + 2.2, 8, s, SOOT + ".55)"); box(346, ly, 8, s, PALE); box(346, ly + s - f, 8, f, over ? "#d9963a" : RUST); g.beginPath(); for (i = 1; i < 10; i++) { g.moveTo(i === 5 ? 346 : 350.4, ly + s * i / 10); g.lineTo(354, ly + s * i / 10); } ln(1); pen(1.7); g.strokeRect(346, ly, 8, s);
    if (hk > 0 && !done) { y = py(DECK_Y - hk * S.k); g.beginPath(); g.moveTo(320, y); g.lineTo(354, y); ln(3.6); ln(1.4, PALE); g.textAlign = "right"; say(fmt(hk) + " km", 344, y - 3, 10, PALE, 3); g.textAlign = "center"; }
    // the big words and the Next ticket
    ride(0); if (done) { s = 30 * (reduce ? 1 : 1 + 0.12 * Math.sin(cheerT / 90)); say("Loaded!", 180, ly - 22, s, RUST, s * 0.34, s * 0.17); } else if (holdT > 0) { g.textAlign = "left"; say("Hold " + Math.max(0, (HOLD - holdT) / 1000).toFixed(1), 142, ly - 22, 24, RUST, 8.2, 4.1); }
    o = byCC[L.list[S.i + (hover || state === "fall" ? 1 : 0)]]; if (o && !S.judged) { if (sc.nextS !== o || sc.nextF !== fontsIn) { sc.nextS = o; sc.nextF = fontsIn; sc.next = paintTicket(o); g = cx; } lay(sc.next, nextLeft() ? 14 : 276, -2); }
    g.textAlign = "left";
  }
  // today's cargo, for the menu and the shared card
  function inkShot(c2, pic, X, Y, w, h) {
    var x0 = -pic.d / 2 - 24, x1 = pic.d / 2 + 32, y0 = -40, k, q, x, y, o; pic.p.forEach(function (a) { a.forEach(function (v, i) { if (i % 2) y0 = Math.min(y0, v - 4); else { x0 = Math.min(x0, v); x1 = Math.max(x1, v); } }); });
    k = Math.min(w / (x1 - x0), h / (42 - y0)); q = Math.min(1.6, Math.max(1, 1.7 / k)); x = X + (w - (x1 - x0) * k) / 2 - x0 * k; y = Y + h - 42 * k;
    var sea = function (at, l, a, col) { var p = paintRow({ l: l, a: a, dn: 40, m: 3, s: l, c: col, f: 0.65, i: INK, w: 1.5 }, w, k, q); c2.drawImage(p.c, X - 40, y + (at - p.up) * k); }; // the card's paper is 40 wider and 30 deeper than this box
    c2.save(); c2.beginPath(); c2.rect(X - 40, Y, w + 80, h + 30); c2.clip(); sea(8, 38, 2, "#7f9f95");
    o = paintMast(k, q, Math.min(70, -y0 - 8)); c2.drawImage(o.c, x - (pic.d / 2 + o.x) * k, y + (7 - o.y) * k); o = paintShip(pic.d / 2, k, q); c2.drawImage(o.c, x - o.x * k, y + (7 - o.y) * k);
    pic.p.forEach(function (a, i) { var out = []; for (var j = 0; j < a.length; j += 2) out.push({ x: a[j], y: a[j + 1] }); paintCargo(o = {}, out, 0, k, k * q * 0.8, "land", null, i + 5); c2.drawImage(o.c, x - o.x * k, y - o.y * k); });
    sea(27, 64, 2.6, "#486965"); c2.restore(); return true;
  }

  // ---------- naming ----------
  function renderName() {
    var box = $("#nameBox");
    box.classList.remove("right", "wrong"); $("#nameSay").textContent = "";
    $("#skipName").hidden = !asked;
    if (!asked) { $("#nameQ").textContent = "Place a country, then name it for +" + nameBonus() + "."; $("#nameOpts").hidden = true; $("#nameOpts").innerHTML = ""; $("#nameType").hidden = true; return; }
    var s = asked.s;
    $("#nameQ").textContent = "Which country was that? +" + nameBonus();
    $("#nameSay").textContent = "";
    if (L.name === "pick") {
      $("#nameType").hidden = true; $("#nameOpts").hidden = false;
      var r = rng(((RUN && RUN.seed) || 7) * 131 + S.i * 17 + s.cc.charCodeAt(0) + (L.climb || 0) * 7);
      var same = SHAPES.filter(function (x) { return x.cc !== s.cc && (x.r === s.r) && x.a > 2000; });
      if (same.length < 3) same = SHAPES.filter(function (x) { return x.cc !== s.cc && x.a > 2000; });
      var six = steepRun(RUN) && RUN.lvl >= 3; // in the steeper week: six choices from level 3
      if (six && same.length < 5) same = SHAPES.filter(function (x) { return x.cc !== s.cc && x.a > 2000; });
      var opts = shuffle([s].concat(shuffle(same, r).slice(0, six ? 5 : 3)), r);
      $("#nameOpts").innerHTML = opts.map(function (o) { return '<button type="button" class="opt" data-cc="' + o.cc + '">' + o.n + "</button>"; }).join("");
    } else {
      $("#nameOpts").hidden = true; $("#nameOpts").innerHTML = ""; $("#nameType").hidden = false;
      $("#nin").value = ""; $("#nin").disabled = false; $("#nsugs").innerHTML = "";
    }
    box.classList.remove("right", "wrong");
  }
  function markName(ok, skipped, pick) { // pick: the country chosen, marked when it was wrong
    if (!asked || asked.answer !== null) return;
    asked.answer = ok; S.named.push(ok ? 1 : 0); if (!ok && !skipped) S.wrong++; $("#skipName").hidden = true; if (asked.body) asked.body.mxShow = true;
    var s = asked.s, box = $("#nameBox");
    box.classList.add(ok ? "right" : "wrong");
    var tn = (/^(United |Netherlands|Philippines|Bahamas|Gambia|Maldives|Comoros|Seychelles|Central African|Dominican|Czech Republic|Solomon|Marshall|Democratic Republic|Republic of)/.test(s.n) ? "the " : "") + s.n;
    $("#nameSay").textContent = ok ? "Right: " + tn + ". +" + nameBonus() : skipped ? "Unnamed: that was " + tn + "." : "It was " + tn + ".";
    Array.prototype.forEach.call(document.querySelectorAll("#nameOpts .opt"), function (b) { b.disabled = true; if (b.dataset.cc === s.cc) b.classList.add("is"); else if (!ok && pick && b.dataset.cc === pick) b.classList.add("no"); });
    $("#nin").disabled = true;
    if (!skipped) (ok ? SFX.right : SFX.wrong)();
    renderHud();
    if (state === "last") setTimeout(function () { if (state === "last") cont(); }, 900); // answered after the load: on to the next level
    else if (queued) setTimeout(function () { if (queued && (!asked || asked.answer !== null) && queued.body && !queued.body.mxGone && state !== "last") { asked = queued; queued = null; renderName(); } }, 900);
  }
  // ---------- voyages: each piece is earned with a question about that country ----------
  // Four choices. A right answer gives you the country; a wrong one costs nothing but gives a plain crate, about a third
  // of the size, in its place. Kinds: which country is this outline; its capital; its continent; one of its neighbours.
  var CONT = ["Africa", "Asia", "Europe", "North America", "South America", "Oceania"];
  function earnQuestion(s, r) {
    var kinds = ["shape"]; if (s.c) kinds.push("capital"); if (s.nb && s.nb.length) kinds.push("neighbour"); if (CONT.indexOf(s.r) >= 0 && L && L.list.some(function (cc) { return byCC[cc] && byCC[cc].r !== s.r; })) kinds.push("continent");
    var kind = kinds[Math.floor(r() * kinds.length)], others = SHAPES.filter(function (x) { return x.cc !== s.cc && x.a > 2000; }), q;
    if (kind === "shape") { var same = others.filter(function (x) { return x.r === s.r; }); q = { ask: "Which country is this?", right: s.n, opts: shuffle(same.length >= 3 ? same : others, r).slice(0, 3).map(function (x) { return x.n; }), why: "This is " + s.n + "." }; }
    else if (kind === "capital") { var caps = shuffle(others.filter(function (x) { return x.c && x.c !== s.c && x.r === s.r; }), r).slice(0, 3).map(function (x) { return x.c; }); q = { ask: "What is the capital of this country?", right: s.c, opts: caps, why: "The capital of " + s.n + " is " + s.c + "." }; }
    else if (kind === "continent") { q = { ask: "Which continent is this country in?", right: s.r, opts: shuffle(CONT.filter(function (c) { return c !== s.r; }), r).slice(0, 3), why: s.n + " is in " + s.r + "." }; }
    else { var nbr = byCC[s.nb[Math.floor(r() * s.nb.length)]], not = shuffle(others.filter(function (x) { return s.nb.indexOf(x.cc) < 0 && x.r === s.r; }), r).slice(0, 3).map(function (x) { return x.n; }); q = { ask: "Which of these borders this country?", right: nbr.n, opts: not, why: nbr.n + " borders " + s.n + "." }; }
    if (q.opts.length < 3) return earnQuestion(s, function () { return 0; }); // fall back to the outline question
    q.kind = kind; q.all = shuffle([q.right].concat(q.opts), r);
    return q;
  }
  var earnQ = null;
  function renderEarn() {
    earnQ = earnQuestion(hover.s, rng(S.i * 53 + hover.s.cc.charCodeAt(0) * 7 + hover.s.cc.charCodeAt(1) + LEVELS.indexOf(L) * 101));
    var box = $("#nameBox"); box.classList.remove("right", "wrong");
    $("#nameQ").textContent = "Earn this country: " + earnQ.ask; $("#nameSay").textContent = "";
    $("#nameType").hidden = true; $("#nameOpts").hidden = false;
    $("#nameOpts").innerHTML = earnQ.all.map(function (o, i) { return '<button type="button" class="opt" data-earn="' + i + '">' + o + "</button>"; }).join("");
  }
  function earn(i) {
    if (state !== "earn" || !earnQ) return;
    var ok = earnQ.all[i] === earnQ.right, box = $("#nameBox");
    S.named.push(ok ? 1 : 0); if (!ok) { S.wrong++; hover.crate = true; hover.mxArt = null; ghostKey = ""; } // drawn anew, as a crate
    box.classList.add(ok ? "right" : "wrong");
    $("#nameSay").textContent = ok ? "Right. " + hover.s.n + " is yours: drag it aboard." : "Not quite. " + earnQ.why + " A plain crate instead.";
    Array.prototype.forEach.call(document.querySelectorAll("#nameOpts .opt"), function (b, k) { b.disabled = true; if (earnQ.all[k] === earnQ.right) b.classList.add("is"); });
    (ok ? SFX.right : SFX.wrong)();
    state = "aim"; renderHud();
  }

  // a name is worth 10 points in a Daily or practice run (where the levels are the score) and 100 on a voyage
  function nameBonus() { return RUN ? 10 : 100; }
  function answer(cc) { if (!asked || asked.answer !== null || S.over) return; markName(cc === asked.s.cc, false, cc); }

  // ---------- HUD, end ----------
  function named() { return S.named.reduce(function (a, b) { return a + b; }, 0); }
  function points() { return heightKm() + 100 * named(); }
  function renderHud() {
    $("#hPieces").textContent = Math.max(0, L.list.length - S.i - (state === "fall" ? 1 : 0));
    $("#hHeight").textContent = fmt(S.judged || !engine ? S.height : shownKm()) + " of " + fmt(L.lineKm);
    $("#hNamed").textContent = named();
    $("#hLost").textContent = L.tut ? S.lost.length : S.lost.length > L.spare ? S.lost.length + ": one too many" : S.lost.length + " of " + L.spare;
    var more = need() - aboard(); $("#hNeed").textContent = S.judged ? "" : S.lone ? "rest it on another country" : more > 0 ? more + " more aboard before the line counts" : S.height >= L.lineKm ? "hold above the line" : "build up to the line";
  }
  function stars() {
    if (!S.cleared) return 0;
    return 1 + (S.lost.length === 0 ? 1 : 0) + (S.named.length > 0 && S.wrong === 0 && named() === S.named.length ? 1 : 0); // every question right
  }
  function finish() {
    S.over = true; state = "done";
    S.height = heightKm();
    if (RUN) { runStep(); return; }
    // a voyage
    var st = stars(), pts = S.height + 100 * named();
    if (!st && !L.tut && VH > 1) { VH--; SFX.fail(); turtle("peek"); toast((S.lost.length > L.spare ? "Too much overboard. " : "Below the line. ") + VH + (VH === 1 ? " heart" : " hearts") + " left: the same cargo again."); var lv0 = L; pendT = setTimeout(function () { if (L === lv0) start(lv0); }, 900); return; }
    VHid = null;
    if (st) SFX.line(); else SFX.fail();
    turtle(st ? "swim" : "peek");
    var prev = save.levels[L.id] || { stars: 0, best: 0 };
    save.levels[L.id] = { stars: Math.max(prev.stars, st), best: Math.max(prev.best, pts) }; store();
    $("#doneTitle").textContent = st ? (st === 3 ? "Three stars. A perfect load." : "Loaded to the line.") : S.lost.length > L.spare ? "Too much went overboard." : "Below the line this time.";
    $("#doneStars").hidden = false; $("#doneStars").textContent = "★".repeat(st) + "☆".repeat(3 - st);
    $("#doneStars").setAttribute("aria-label", st + " of 3 stars");
    $("#bigScore").textContent = fmt(pts); $("#bigUnit").textContent = "points";
    $("#doneLine").textContent = "Stack " + fmt(S.height) + " km (load line " + fmt(L.lineKm) + " km) · " + named() + " of " + S.named.length + " questions right · " + S.lost.length + " overboard.";
    $("#doneWhy").textContent = "Stars: hold the stack above the line; nothing overboard; every question right.";
    $("#shareText").hidden = true; $("#shareBtn").hidden = true;
    var idx = LEVELS.indexOf(L), nx = LEVELS[idx + 1];
    $("#nextLvl").hidden = !(st && nx); if (nx) $("#nextLvl").textContent = "Next voyage: " + nx.title;
    $("#retryBtn").hidden = false; $("#retryBtn").textContent = "Try this voyage again";
    showDone();
  }
  function clearToast() { clearTimeout(tT); $("#toast").classList.remove("show"); $("#toast").textContent = ""; }
  function nextVoyage() { var i = LEVELS.indexOf(L); if (LEVELS[i + 1]) start(LEVELS[i + 1]); }
  function showDone() {
    clearToast();
    $("#play").hidden = true; $("#done").hidden = false; renderChart();
    setTimeout(function () { var t = $("#doneTitle"); t.setAttribute("tabindex", "-1"); t.focus(); }, 30);
  }
  // one level of a run (daily, practice or tutorial) has ended
  function runStep() {
    var ok = S.cleared, r = RUN;
    // the picture of the day: the tallest stack that stood (a later, shorter level does not replace it)
    if (r.mode !== "tut") { var shot = stackShot(); if (!r.pic || (ok && shotH(shot) >= shotH(r.pic))) r.pic = shot; }
    r.named += named(); r.lost += S.lost.length; r.wrong = (r.wrong || 0) + (S.wrong || 0);
    if (r.mode === "tut") {
      if (ok) { SFX.line(); r.lvl++; } else { SFX.fail(); toast("Not quite: try that one again."); }
      if (r.lvl > TUTORIAL.length) {
        save.tut = 1; store(); RUN = null;
        $("#doneTitle").textContent = "That's the tutorial."; $("#doneStars").hidden = true; $("#bigScore").textContent = "5"; $("#bigUnit").textContent = "of 5 lessons";
        $("#doneLine").textContent = "You can drag, turn, name, and load against wind and swell."; $("#doneWhy").textContent = "Today's Daily Ballast is next: one run, three lives.";
        $("#shareText").hidden = $("#shareBtn").hidden = true; $("#retryBtn").hidden = true;
        var nl = $("#nextLvl"); nl.hidden = false; nl.textContent = "Play today's Daily Ballast"; nl.onclick = function () { nl.onclick = nextVoyage; startDaily(); };
        showDone(); return;
      }
      pendT = setTimeout(function () { if (RUN === r) start(TUTORIAL[r.lvl - 1]); }, ok ? 700 : 1100); return;
    }
    if (ok) { r.cleared++; r.marks.push(S.lost.length ? "\u{1F7E8}" : "\u{1F7E9}"); r.lvl++; r.attempt = 0; SFX.line(); turtle("swim"); var spare = L.list.length - S.i; toast("Level " + (r.lvl - 1) + " loaded" + (spare > 0 ? ", " + spare + " left unneeded" : "") + ". Next: level " + r.lvl + ".", true); /* a level cleared lands as a stamped seal */ }
    else { r.lives--; r.marks.push("\u{1F7E5}"); r.attempt++; SFX.fail(); turtle("peek"); if (r.lives > 0) toast((S.cause === "overboard" ? "Too many overboard. " : S.cause === "lone" ? "The tall one stood on the deck, not on another country. " : "Below the line. ") + r.lives + (r.lives === 1 ? " life" : " lives") + " left: the same cargo again for level " + r.lvl + "."); }
    if (r.mode === "daily") { save.run = { day: dayNo, lvl: r.lvl, lives: r.lives, cleared: r.cleared, named: r.named, lost: r.lost, wrong: r.wrong || 0, marks: r.marks, attempt: r.attempt, pic: r.pic }; store(); }
    if (r.lives > 0) { pendT = setTimeout(function () { if (RUN === r) start(runLevel(r)); }, 900); return; }
    endRun();
  }
  function endRun() {
    var r = RUN, pts = runPoints(r), reached = r.cleared + 1, st = save.stats;
    if (r.mode === "daily") {
      if (!save.results[dayNo]) {
        save.results[dayNo] = { score: pts, lvl: r.cleared, named: r.named, lost: r.lost, marks: r.marks.join(""), pic: r.pic }; if (r.wrong) save.results[dayNo].wrong = r.wrong;
        Object.keys(save.results).forEach(function (d) { if (+d < dayNo - 13 && save.results[d]) delete save.results[d].pic; }); // keep two weeks of pictures
        st.runs = (st.runs || 0) + 1; st.sum = (st.sum || 0) + r.cleared; st.best = Math.max(st.best || 0, r.cleared);
      }
      delete save.run;
    } else if (r.mode === "captain") {
      save.captain = save.captain || {}; if (!save.captain[dayNo]) save.captain[dayNo] = { lvl: r.cleared, score: pts };
      st.bestCaptain = Math.max(st.bestCaptain || 0, r.cleared);
    } else st.bestPractice = Math.max(st.bestPractice || 0, r.cleared);
    store();
    var res = r.mode === "daily" ? save.results[dayNo] : { score: pts, lvl: r.cleared, named: r.named, marks: r.marks.join("") }, pen = steepRun(r) ? (res.wrong || 0) : 0;
    $("#doneTitle").textContent = r.mode === "daily" ? "The stack gave out on level " + (res.lvl + 1) + "." : r.mode === "captain" ? "Captain's run over on level " + reached + "." : "Practice over on level " + reached + ".";
    $("#doneStars").hidden = true;
    $("#bigScore").textContent = res.lvl; $("#bigUnit").textContent = res.lvl === 1 ? "level cleared" : "levels cleared";
    $("#doneLine").textContent = fmt(res.score) + " points: " + res.lvl + " × 100 for the levels + " + res.named + " × 10 for the names" + (pen ? " − " + pen + " × 5 for wrong names" : "") + ".";
    $("#doneWhy").textContent = r.mode === "daily" ? statsLine() + " Endless practice and the voyages are open any time." : r.mode === "captain" ? "The Captain's run is a Sunday extra on a harder sea: it never changes your Daily Ballast or your streak. Your best: " + (st.bestCaptain || 0) + " levels. Back next Sunday." : "Practice doesn't count for your streak. Best practice run: " + (st.bestPractice || 0) + " levels.";
    var share = $("#shareText"), sb = $("#shareBtn");
    share.hidden = sb.hidden = r.mode !== "daily" && r.mode !== "captain";
    if (r.mode === "daily") share.textContent = shareText(dayNo, res);
    // the Captain's run shares too (it was the one result with nothing to post); the same marks, its own line
    else if (r.mode === "captain") share.textContent = "Mapelago Ballast Captain's run No. " + dayNo + " \u{1F422} " + fmt(res.score) + " points\n" + String(res.marks || "").replace(/\u{1F7E9}|\u{1F7E8}/gu, "\u{1F4E6}").replace(/\u{1F7E5}/gu, "\u{1F30A}") + "\nLoaded " + res.lvl + (res.lvl === 1 ? " level" : " levels") + " on the Sunday sea. Can you beat it? mapelago.com/ballast.html";
    $("#nextLvl").hidden = true; $("#retryBtn").hidden = r.mode !== "practice"; $("#retryBtn").textContent = "Another practice run";
    RUN = null;
    showDone();
  }
  // ---------- today's cargo: the stack as a small picture (outlines only, no names) ----------
  function stackShot() {
    var out = [];
    pieces.forEach(function (b) {
      if (b.mxGone || b.position.y > DECK_Y + 40) return;
      var c = Math.cos(b.angle), s = Math.sin(b.angle), row = [];
      b.mxOutline.forEach(function (v) { row.push(Math.round(b.position.x + v.x * c - v.y * s), Math.round(b.position.y + v.x * s + v.y * c - DECK_Y)); });
      out.push(row);
    });
    return { d: Math.round(deckW()), p: out };
  }
  // how tall a saved stack picture stands, in deck pixels (its y runs up from the deck as negative numbers)
  function shotH(pic) { var m = 0; ((pic && pic.p) || []).forEach(function (row) { for (var i = 1; i < row.length; i += 2) m = Math.max(m, -row[i]); }); return m; }
  function drawShot(c2, pic, x, y, w, h) {
    if (!pic || !pic.p) return false;
    if (inkLook()) return inkShot(c2, pic, x, y, w, h);
    var x0 = -pic.d / 2 - 14, x1 = pic.d / 2 + 14, y0 = -20, y1 = 26;
    pic.p.forEach(function (row) { for (var i = 0; i < row.length; i += 2) { x0 = Math.min(x0, row[i]); x1 = Math.max(x1, row[i]); y0 = Math.min(y0, row[i + 1]); } });
    var k = Math.min(w / (x1 - x0), h / (y1 - y0)), ox = x + (w - (x1 - x0) * k) / 2 - x0 * k, oy = y + h - y1 * k;
    c2.save(); c2.lineJoin = "round"; c2.lineWidth = Math.max(1.5, k * 1.6); c2.strokeStyle = "#000";
    c2.fillStyle = "#a9d3e8"; c2.fillRect(x, oy + 16 * k, w, h - (oy + 16 * k - y)); // the sea
    c2.fillStyle = "#8a5a2b"; c2.beginPath(); c2.moveTo(ox + (-pic.d / 2 - 12) * k, oy); c2.lineTo(ox + (pic.d / 2 + 12) * k, oy); c2.lineTo(ox + (pic.d / 2 - 4) * k, oy + 24 * k); c2.lineTo(ox + (-pic.d / 2 + 4) * k, oy + 24 * k); c2.closePath(); c2.fill(); c2.stroke();
    c2.fillStyle = "#f3d98a";
    pic.p.forEach(function (row) { c2.beginPath(); for (var i = 0; i < row.length; i += 2) (i ? c2.lineTo : c2.moveTo).call(c2, ox + row[i] * k, oy + row[i + 1] * k); c2.closePath(); c2.fill(); c2.stroke(); });
    c2.restore(); return true;
  }
  // the shared result card draws the stack instead of a row of marks
  window.MX_SHARE_ART = function (c2, box) { var r = save.results[dayNo]; return !!(r && r.pic) && drawShot(c2, r.pic, box.x, box.y, box.w, box.h); };
  function cargoPic() {
    var r = save.results[dayNo], c = $("#cargoPic"), fig = $("#cargoFig"); if (!c || !fig) return;
    fig.hidden = !(r && r.pic); if (fig.hidden) return;
    var g = c.getContext("2d"); g.clearRect(0, 0, c.width, c.height); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); if (inkLook()) { st = 0; g.drawImage(paintSky(c.width, c.height, 0.9), 0, 0); inkShot(g, r.pic, 0, 0, c.width, c.height); } else drawShot(g, r.pic, 8, 8, c.width - 16, c.height - 16);
  }
  // the stats line reads the saved daily results (one per day, so each finished run counts once); a first run makes no "best" claim
  function statsLine() {
    var l = Object.keys(save.results).filter(function (d) { return +d > 0 && +d <= dayNo && save.results[d] && typeof save.results[d].lvl === "number"; }).map(function (d) { return save.results[d].lvl; });
    if (!l.length) return "";
    if (l.length === 1) return "Your first Daily Ballast run: level " + l[0] + " cleared.";
    var sum = l.reduce(function (a, b) { return a + b; }, 0);
    return "Your best: level " + Math.max.apply(null, l) + " cleared. Average over " + l.length + " runs: " + (Math.round(sum / l.length * 10) / 10) + ".";
  }
  function shareText(n, res) {
    var t = "Mapelago Ballast No. " + n + " \u{1F422} " + fmt(res.score) + " points\n" + String(res.marks || "").replace(/\u{1F7E9}|\u{1F7E8}/gu, "\u{1F4E6}").replace(/\u{1F7E5}/gu, "\u{1F30A}") + "\nLoaded " + res.lvl + (res.lvl === 1 ? " level" : " levels") + " · named " + res.named + (res.named === 1 ? " country" : " countries") + "\n" + ((window.MXCOPY && MXCOPY.invite && MXCOPY.invite.ballast) || "How high can you load it?") + " mapelago.com/ballast.html#c-" + n + "-" + res.score;
    return window.MXS && MXS.beat ? MXS.beat.upgrade(t) : t;
  }
  function startDaily() {
    if (save.results[dayNo]) { home(); return; }
    var sv = save.run && save.run.day === dayNo ? save.run : null;
    RUN = newRun("daily", dayNo);
    if (sv) { RUN.lvl = sv.lvl; RUN.lives = sv.lives; RUN.cleared = sv.cleared; RUN.named = sv.named; RUN.lost = sv.lost; RUN.marks = sv.marks || []; RUN.attempt = sv.attempt || 0; RUN.pic = sv.pic || null; RUN.carryLost = sv.loadLost || 0; RUN.wrong = sv.wrong || 0; }
    start(runLevel(RUN));
  }
  // The Captain's run: on Sundays, one extra run on a harder sea (the Daily's level 5 is its level 1: swell and wind
  // from the first load). It has its own result and best; the Daily Ballast, its score and the streak are untouched.
  var CAPTAIN = 4;
  function isSunday(n) { return new Date(EPOCH + (n - 1) * 864e5).getUTCDay() === 0; }
  function runLevel(r) { return r.mode === "daily" ? dailyLevel(r.seed, r.lvl) : genLevel(r.seed, r.lvl + (r.mode === "captain" ? CAPTAIN : 0), r.attempt); }
  function startCaptain() {
    if (!isSunday(dayNo) || (save.captain && save.captain[dayNo])) { home(); return; }
    RUN = newRun("captain", dayNo * 7 + 3); start(runLevel(RUN));
  }
  function startPractice() { RUN = newRun("practice", Math.floor(Math.random() * 1e9)); start(genLevel(RUN.seed, 1, 0)); }
  function startTutorial() { RUN = newRun("tut", 0); start(TUTORIAL[0]); }
  function home() {
    stop(); clearTimeout(pendT); clearTimeout(cont.t); cont.wait = false; VHid = null; RUN = null; clearToast(); $("#lvlTitle").textContent = ""; $("#play").hidden = true; $("#done").hidden = true; $("#chart").hidden = false; renderChart();
    var r = save.results[dayNo], d = $("#dailyBtn");
    d.disabled = !!r; d.textContent = r ? "Daily Ballast done: " + r.lvl + (r.lvl === 1 ? " level" : " levels") + " cleared" : save.run && save.run.day === dayNo ? "Carry on today's Daily Ballast (level " + save.run.lvl + ")" : "Play today's Daily Ballast";
    $("#dailyNote").hidden = false;
    $("#dailyNote").textContent = (r ? "Next climb in " + untilMidnight() + ". " : cargoPreview(dayNo) + " ") + statsLine();
    $("#homeShare").hidden = !r; if (r) $("#homeShareText").textContent = shareText(dayNo, r);
    cargoPic();
    var cb = $("#captainBtn"), cr = save.captain && save.captain[dayNo];
    if (cb) { cb.hidden = !isSunday(dayNo); cb.disabled = !!cr; cb.textContent = cr ? "Captain's run done: " + cr.lvl + (cr.lvl === 1 ? " level" : " levels") + " on the harder sea" : "Sunday's Captain's run: a harder sea"; }
  }

  // ---------- the level chart ----------
  function unlocked(i) { if (i === 0) return true; var p = LEVELS[i - 1]; return !!(save.levels[p.id] && save.levels[p.id].stars) || LEVELS[i].id.slice(-1) === "1"; }
  function renderChart() {
    var total = 0;
    $("#chartList").innerHTML = REGIONS.map(function (rg) {
      return '<li class="region"><h3>' + rg + '</h3><ol class="lv">' + LEVELS.map(function (l, i) {
        if (l.region !== rg) return "";
        var s = (save.levels[l.id] || {}).stars || 0, open = unlocked(i); total += s;
        return '<li><button type="button" class="lvbtn' + (s ? " done" : "") + '" data-i="' + i + '"' + (open ? "" : " disabled") + ' aria-label="' + l.title + (open ? ", " + s + " of 3 stars" : ", locked") + '"><b>' + (LEVELS.filter(function (x, j) { return x.region === rg && j <= i; }).length) + "</b><span>" + l.title + '</span><i aria-hidden="true">' + (open ? "★".repeat(s) + "☆".repeat(3 - s) : "\u{1F512}") + "</i></button></li>";
      }).join("") + "</ol></li>";
    }).join("");
    $("#chartStars").textContent = total + " of " + LEVELS.length * 3 + " stars";
  }

  // ---------- turtle and toast ----------
  function turtle(move) {
    var t = $("#logoMascot svg"); if (!t || reduce || !t.animate) return;
    if (move === "swim") t.animate([{ transform: "translate(0,0) rotate(0)" }, { transform: "translate(6px,-5px) rotate(8deg)" }, { transform: "translate(-6px,-5px) rotate(-8deg)" }, { transform: "translate(0,0)" }], { duration: 700, iterations: 3 });
    if (move === "peek") t.animate([{ transform: "translateY(0)" }, { transform: "translateY(7px) scale(.94)" }, { transform: "translateY(0)" }], { duration: 650 });
  }
  var tT = 0;
  function toast(t, seal) { var el = $("#toast"); el.textContent = t; el.classList.toggle("mx-seal", !!seal); el.classList.add("show"); clearTimeout(tT); tT = setTimeout(function () { el.classList.remove("show"); }, 1800); }

  // ---------- input ----------
  function move(dx, dy) {
    if (state !== "aim" || !hover) return;
    if (dy) hover.y = hoverPos().y + dy;
    // by key or button, the first step from past the end of the deck brings the country in over it
    var end = deckW() / 2, out = Math.abs(hover.x) - end;
    hover.x = out > 0 && dx * hover.x < 0 ? (hover.x > 0 ? 1 : -1) * Math.min(end * 0.6, Math.abs(hover.x) - Math.abs(dx)) : hover.x + dx;
    clampHover();
  }
  function turn(d) { if (state === "aim" && hover) { hover.ang += d * Math.PI / 12; clampHover(); } } // 15 degrees a step
  // Space and Enter belong to a focused button, unless that button is switched off (an answered name choice keeps focus)
  function onLiveButton(e) { var t = e.target || {}; return t.tagName === "BUTTON" && !t.disabled; }
  function init() {
    $("#logoMascot").innerHTML = window.MX_TURTLE_SVG;
    drawMute();
    $("#soundBtn").onclick = function () { muted = !muted; try { localStorage.setItem("dailycity:sound", muted ? "off" : "on"); } catch (e) {} drawMute(); if (!muted) SFX.right(); };
    resize(); window.addEventListener("resize", function () { if (document.activeElement !== $("#nin")) resize(); });
    // Direct handling: press anywhere and drag, and the country follows the finger one for one, in both directions;
    // let go and it drops from exactly there. A tap or click without a drag turns it 15 degrees.
    var grab = null;
    cv.addEventListener("pointerdown", function (e) {
      touched = true;
      if (state !== "aim" || !hover) return;
      var at = hoverPos(); grab = { id: e.pointerId, px: e.clientX, py: e.clientY, hx: at.x, hy: at.y, moved: false };
      try { cv.setPointerCapture(e.pointerId); } catch (x) {} e.preventDefault();
    });
    cv.addEventListener("pointermove", function (e) {
      if (!grab || e.pointerId !== grab.id || state !== "aim" || !hover) return;
      var r = cv.getBoundingClientRect(), f = VW / r.width / zoom, dx = e.clientX - grab.px, dy = e.clientY - grab.py;
      if (Math.abs(dx) + Math.abs(dy) > 6) grab.moved = true;
      if (!grab.moved) return;
      hover.x = grab.hx + dx * f; hover.y = grab.hy + dy * f; clampHover();
    });
    cv.addEventListener("pointerup", function (e) { if (!grab || e.pointerId !== grab.id) return; var m = grab.moved; grab = null; if (m) drop(); else turn(1); });
    cv.addEventListener("pointercancel", function () { grab = null; });
    $("#leftBtn").onclick = function () { move(-10); };
    $("#rightBtn").onclick = function () { move(10); };
    $("#ccwBtn").onclick = function () { turn(-1); };
    $("#cwBtn").onclick = function () { turn(1); };
    $("#helpBtn").onclick = function () { var d = $("#helpDlg"); if (d.showModal) d.showModal(); else d.setAttribute("open", ""); d.scrollTop = 0; /* the browser goes to the first button, at its foot */ };
    $("#helpClose").onclick = function () { var d = $("#helpDlg"); if (d.close) d.close(); else d.removeAttribute("open"); };
    $("#dropBtn").onclick = drop; $("#contBtn").onclick = function () { if (Date.now() - lastAt > 450) cont(); }; $("#skipName").onclick = function () { if (asked && asked.answer === null) markName(false, true); };
    window.addEventListener("keydown", function (e) {
      if (/^(INPUT|TEXTAREA)$/.test((e.target || {}).tagName)) return;
      if (state === "last" && (e.key === " " || e.key === "Enter") && !onLiveButton(e)) { cont(); e.preventDefault(); return; }
      // Space never scrolls the page while a load is on screen, whatever has focus (scorecard 6)
      if (e.key === " " && !$("#play").hidden && !onLiveButton(e)) e.preventDefault();
      if (state !== "aim") return;
      if (e.key === "ArrowLeft") { move(e.shiftKey ? -3 : -8); e.preventDefault(); }
      else if (e.key === "ArrowRight") { move(e.shiftKey ? 3 : 8); e.preventDefault(); }
      else if (e.key === "ArrowUp") { move(0, e.shiftKey ? -3 : -8); e.preventDefault(); }
      else if (e.key === "ArrowDown") { move(0, e.shiftKey ? 3 : 8); e.preventDefault(); }
      else if (e.key === "q" || e.key === "Q") { turn(-1); e.preventDefault(); }
      else if (e.key === "e" || e.key === "E") { turn(1); e.preventDefault(); }
      else if ((e.key === " " || e.key === "Enter") && !onLiveButton(e)) { drop(); e.preventDefault(); }
    });
    $("#nameOpts").addEventListener("click", function (e) { var b = e.target.closest("button"); if (!b) return; if (b.dataset.earn != null) earn(+b.dataset.earn); else answer(b.dataset.cc); });
    var sel = 0, opts = [];
    function showSugs() { opts = suggest($("#nin").value); sel = 0; $("#nsugs").innerHTML = opts.map(function (cc, i) { return '<li role="option" aria-selected="' + (i === sel) + '"><button type="button" class="sug' + (i === sel ? " on" : "") + '" data-cc="' + cc + '" tabindex="-1">' + byCC[cc].n + "</button></li>"; }).join(""); }
    $("#nin").addEventListener("input", showSugs);
    $("#nin").addEventListener("keydown", function (e) {
      if (e.key === "Enter") { e.preventDefault(); var cc = sel > 0 ? opts[sel] : exact($("#nin").value) || opts[sel]; if (cc) { answer(cc); $("#nsugs").innerHTML = ""; } }
      else if (e.key === "ArrowDown" && opts.length) { sel = (sel + 1) % opts.length; showSugsMark(); e.preventDefault(); }
      else if (e.key === "ArrowUp" && opts.length) { sel = (sel - 1 + opts.length) % opts.length; showSugsMark(); e.preventDefault(); }
    });
    function showSugsMark() { Array.prototype.forEach.call($("#nsugs").children, function (li, i) { li.setAttribute("aria-selected", i === sel); li.firstChild.classList.toggle("on", i === sel); }); }
    $("#nsugs").addEventListener("click", function (e) { var b = e.target.closest("button"); if (b) { answer(b.dataset.cc); $("#nsugs").innerHTML = ""; } });
    $("#shareBtn").onclick = async function () {
      var t = $("#shareText").textContent, b = this;
      try { if (navigator.share && /Mobi|Android|iPhone|iPad/.test(navigator.userAgent)) { await navigator.share({ text: t }); return; } } catch (e) { if (e && e.name === "AbortError") return; }
      try { await navigator.clipboard.writeText(t); b.textContent = "Copied"; setTimeout(function () { b.textContent = "Copy result"; }, 1600); } catch (e) { window.prompt("Copy your result:", t); }
    };
    $("#retryBtn").onclick = function () { if (LEVELS.indexOf(L) >= 0) start(L); else startPractice(); };
    $("#nextLvl").onclick = nextVoyage;
    $("#skipTut").hidden = true;
    $("#chartBtn2").onclick = home;
    $("#chartBtn").onclick = function () { if (RUN && RUN.mode !== "tut" && L && !S.over && (S.i > 0 || RUN.lvl > 1)) return askLeave(RUN.mode === "daily" ? "Your Daily run waits for you at level " + RUN.lvl + ", but this load starts again." : "This practice run won't be saved.", leaveRun); home(); };
    $("#dailyBtn").onclick = startDaily;
    var lookBtns = function () { $("#flagBtn").textContent = "Flags: " + (save.look.flags ? "on" : "off"); $("#flagBtn").setAttribute("aria-pressed", save.look.flags ? "true" : "false"); $("#stowBtn").textContent = "Stowaways: " + (save.look.stow ? "on" : "off"); $("#stowBtn").setAttribute("aria-pressed", save.look.stow ? "true" : "false"); };
    if ($("#flagBtn")) { lookBtns(); $("#flagBtn").onclick = function () { save.look.flags = !save.look.flags; store(); lookBtns(); }; $("#stowBtn").onclick = function () { save.look.stow = !save.look.stow; store(); lookBtns(); }; }
    $("#practiceBtn").onclick = startPractice; if ($("#captainBtn")) $("#captainBtn").onclick = startCaptain;
    $("#tutBtn").onclick = startTutorial;
    $("#skipTut").onclick = function () { clearTimeout(pendT); save.tut = 1; store(); RUN = null; $("#lvlTitle").textContent = ""; startDaily(); }; // nothing of the tutorial is left waiting
    $("#homeShareBtn").onclick = async function () { var t = $("#homeShareText").textContent, b = this; try { await navigator.clipboard.writeText(t); b.textContent = "Copied"; setTimeout(function () { b.textContent = "Copy result"; }, 1600); } catch (e) { window.prompt("Copy your result:", t); } };
    // a new day while the page is open: offer it, never interrupt a run
    setInterval(function () { if (today() !== dayNo && !dm) { $("#fresh").hidden = false; } else if (!$("#chart").hidden && save.results[dayNo]) $("#dailyNote").textContent = "Next climb in " + untilMidnight() + ". " + statsLine(); }, 30000);
    if (window.MXS && MXS.newDay) MXS.newDay(function () { return !$("#play").hidden && !(RUN && RUN.mode === "daily" && RUN.lvl === 1 && S && !S.i && state === "aim"); });
    $("#chartList").addEventListener("click", function (e) { var b = e.target.closest("button[data-i]"); if (b && !b.disabled) { RUN = null; start(LEVELS[+b.dataset.i]); } });
    renderChart();
    // first visit: the tutorial; then today's run, unless it's already played
    if (!save.tut && !Object.keys(save.results).length && !Object.keys(save.levels).length) startTutorial();
    else if (save.results[dayNo]) home();
    else startDaily();
    if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) window.__ballast = {
      // test bot helpers: lay the piece flat, and run the physics until it settles, without waiting for frames
      flat: function () { if (!hover) return; var best = 0, bh = Infinity, o = localOutline(hover.s, S.k, hover.crate); for (var i = 0; i < 24; i++) { var a = i * Math.PI / 12, c = Math.cos(a), sn = Math.sin(a), lo = 0, hi = 0; o.forEach(function (v) { var y = v.x * sn + v.y * c; lo = Math.max(lo, y); hi = Math.min(hi, y); }); var h = lo * 2 + (lo - hi) * 0.3; if (h < bh) { bh = h; best = a; } } hover.ang = best; },
      // run the physics (no frames needed) until the dropped piece has landed and any hold countdown or final judging is over
      settle: function () { for (var n = 0; n < 1500 && !S.over && (state === "fall" || state === "wait" || state === "cheer" || holdT > 0); n++) step(1000 / 60); return state; },
      earn: function (right) { if (state === "earn") earn(right === false ? earnQ.all.findIndex(function (o) { return o !== earnQ.right; }) : earnQ.all.indexOf(earnQ.right)); }, earnQ: function () { return earnQ; }, hold: function () { return holdT; }, zoom: function () { return zoom; }, tag: function () { return lineEnd ? "right" : "left"; }, boxes: function () { // where the waiting country, the load line's tag and the "Next" ticket are, in 1/360 of the width: left, top, right, bottom
        var p = hover && hoverPos(), a = hover && halfWidth(hover), h = hover && halfHeight(hover), t = sc.tag && sc.tag.width / vk, x = lineEnd ? 347 - t : -2, y = py(DECK_Y - L.lineKm * S.k), n = nextLeft() ? 14 : 276;
        return { wait: p && [px(p.x - a), py(p.y - h) - (save.look.stow ? 36 : 20), px(p.x + a), py(p.y + h)], tag: t && [x + 3.5, y - 18, x + t - 9, y - 1], next: byCC[L.list[S.i + 1]] ? [n, 0, n + 46, 56] : null, pole: [343, y, 354, y + 400] }; },
      L: function () { return L; }, S: function () { return S; }, LEVELS: LEVELS, start: start, gen: genLevel, area: function (cc) { return byCC[cc].a; }, dailyLevel: dailyLevel, tallest: function (lv) { return tallest(lv); }, shotH: shotH, run: function () { return RUN; }, voyage: function (i) { RUN = null; start(LEVELS[i]); }, hover: function () { return hover ? [hover.x, hover.ang, hoverPos().y, !!hover.crate, hover.mxArt && hover.mxArt.out.length] : null; }, mast: function () { return sc.pale; }, cont: cont, asked: function () { return asked && asked.answer === null ? asked.s.cc : null; }, ghost: function () { return hover ? landY() : null; }, until: untilMidnight, tick: function (n) { for (var i = 0; i < n; i++) step(1000 / 60); }, shipAngle: function () { return ship.angle; }, fps: function () { return fpsNow; }, startDaily: startDaily, hint: function () { return state === "aim" && L.tut === 1 && S.i === 0 && !touched; }, startPractice: startPractice, startTutorial: startTutorial, home: home, TUTORIAL: TUTORIAL, drop: drop, answer: answer, move: move, aim: function (x) { if (hover) { hover.x = x; clampHover(); } }, turn: turn, state: function () { return state; }, height: heightKm, pieces: function () { return pieces; }, finish: finish, look: function () { return save.look; }, crew: function () { return [crew.s, deckStow.length, ripples.length, wobbling]; }, stowFor: stowFor, daily: dailyLevel, needs: need, list: function () { return [listA, sinkV]; }, draw: draw, captain: function () { return [isSunday(dayNo), save.captain || {}]; }, startCaptain: startCaptain, sunday: isSunday, shot: stackShot, drawShot: drawShot, save: function () { return save; } };
  }
  var dayNo = today();
  var dm = /^#day-(\d+)$/.exec(location.hash);
  if (dm && /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) dayNo = Number(dm[1]);
  init();
  if (location.protocol !== "file:" && "serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(function () {});
})();
