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
  function regionOf(s) { return /America/.test(s.r) ? "Americas" : s.r === "Europe and Asia" ? "Asia" : s.r; }
  // From No. 17 Oceania sails with Asia: on its own it has only three countries big enough to load, so its cargo never changed.
  var GEN2 = ["Europe", "Africa", "Asia and Oceania", "Americas"];
  function region2(s) { var r = regionOf(s); return r === "Asia" || r === "Oceania" ? "Asia and Oceania" : r; }
  // kept on the shape once worked out: every load since the game began is worked out on opening, so it is asked for very often
  function longness(s) { if (s.lg) return s.lg; var x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; s.p.forEach(function (q) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }); var w = x1 - x0, h = y1 - y0; return s.lg = Math.max(w, h) / Math.max(1, Math.min(w, h)); }
  function genLevel(seed, n, attempt, variant) {
    // a retry is the same level (same cargo, same line); "variant" is how the Daily steps past a cargo an earlier day had
    var v2 = seed >= 17, r = rng(seed * 7919 + n * 104729 + (variant || 0) * 977), order = shuffle(v2 ? GEN2.slice() : GEN_REGIONS.slice(0, 5), rng(seed * 13 + 5));
    var region = v2 ? (n % 5 === 0 ? "World" : order[(n - 1) % 4]) : n % 6 === 0 ? "World" : order[(n - 1) % 5];
    var pool = SHAPES.filter(function (s) { return s.a >= 15000 && (region === "World" || (v2 ? region2(s) : regionOf(s)) === region); });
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
  var NR = 17, NRL = 12, nrUsed = {}, nrAt = NR - 1, nrPick = {};
  function dailyVariant(day, n) {
    if (day < NR || n > NRL) return 0;
    for (; nrAt < day;) { nrAt++; for (var l = 1; l <= NRL; l++) { for (var v = 0; v < 40; v++) { var k = genLevel(nrAt, l, 0, v).list.slice().sort().join(""); if (!nrUsed[k]) { nrUsed[k] = 1; nrPick[nrAt + ":" + l] = v; break; } } } }
    return nrPick[day + ":" + n] || 0;
  }
  // The weekly arc (from No. 17): the same cargo, with the load line a little lower on Monday and a little higher on Saturday.
  function arc(day) { return day >= NR && window.MXS && MXS.weekLevel ? MXS.weekLevel(day) : null; }
  // From No. 16 (scorecard 3: one tall piece could clear a level). From level 2 no piece reaches the line on its own, by its area and shape: a
  // piece whose long side comes within 10% of it is swapped for the country nearest its size whose long side sits well under the line, from the same
  // region (where the region has none, the line is raised to just above that piece instead). And the line climbs steadily: it is a share of the cargo (the sum of the pieces' sizes) that grows 7% a level.
  var LINE_FROM = 16, lineMemo = {};
  function longSide(cc) { var s = byCC[cc]; return Math.sqrt(s.a * longness(s)); }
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
    var lv = genLevel(day, n, 0, variant === undefined ? dailyVariant(day, n) : variant), a = arc(day), af = a ? 1 + (1 - a.f) * 0.2 : 1;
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
    R("t1", "Tutorial", "1 of 5: Drop", ["FR", "ES", "DE"], { tip: "Drag the country, let go to drop it, and hold the stack above the dashed line for 2 seconds.", name: "none", line: 0, lineKm: 900, endAtLine: true, tut: 1 }),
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
  function lastCall() { // the load is over: one last chance to name the final country, then Continue
    hover = null;
    if (asked && asked.answer === null && L.name !== "none" && L.name !== "earn") { // the question stays open: answer it or skip it, then on
      state = "last"; $("#dropBtn").hidden = true; $("#contBtn").hidden = false; renderHud(); return;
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
    var h = heightKm(); S.height = h;
    if (S.lost.length > L.spare) { S.cause = "overboard"; endLevel(false); return; }
    // the goal: the stack must stand above the line for two seconds
    if (h >= L.lineKm && aboard() >= need() && state !== "fall" && state !== "earn") holdT += dt; else if (h < L.lineKm || state !== "fall") holdT = 0; // never while a question is open
    if (holdT >= HOLD) { endLevel(true); return; }
    if (state === "wait") { stillT = settled() ? stillT + dt : 0; if (stillT > 1200 && (h < L.lineKm || aboard() < need())) { if (h >= L.lineKm) S.cause = "overboard"; /* all loaded and settled: below the line, or too few left aboard */ endLevel(false); return; } }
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
    var inkd = (function () { var l = document.documentElement.getAttribute("data-look"); return !l || l === "chart"; })();
    if (inkd) { // Ink & Lantern: the water gets inked wave strokes at fixed places, so nothing flickers
      cx.save(); cx.strokeStyle = "rgba(20,17,13,.45)"; cx.lineWidth = 1.4; cx.lineCap = "round";
      for (var wi = 0; wi < 26; wi++) { var wx = ((wi * 97) % 100) / 100 * W, wy = Y(WATER + wave) + 10 + ((wi * 53) % 100) / 100 * Math.max(10, H - Y(WATER + wave) - 14), wl = 10 + (wi * 31) % 16;
        cx.beginPath(); cx.moveTo(wx, wy); cx.quadraticCurveTo(wx + wl / 2, wy - 4, wx + wl, wy); cx.stroke(); }
      cx.restore(); }
    // the ship
    shipFrame();
    var dk = ship.parts[1]; cx.save(); cx.translate(X(dk.position.x), Y(dk.position.y)); cx.rotate(ship.angle);
    var dw = deckW() * kz, u = kz;
    cx.fillStyle = "#8a5a2b"; cx.strokeStyle = ink; cx.lineWidth = 2 * k / 1.2;
    cx.beginPath(); cx.moveTo(-dw / 2 - 10 * u, -7 * u); cx.lineTo(dw / 2 + 16 * u, -7 * u); cx.lineTo(dw / 2 - 6 * u, 34 * u); cx.lineTo(-dw / 2 + 4 * u, 34 * u); cx.closePath(); cx.fill(); cx.stroke();
    if (inkd) { // planks, and hatching on the shadow side (the lantern is top right), with a heavier line
      cx.save(); cx.clip(); cx.strokeStyle = "rgba(20,17,13,.5)"; cx.lineWidth = 1.2;
      for (var pk = 1; pk < 4; pk++) { cx.beginPath(); cx.moveTo(-dw / 2 - 10 * u, (-7 + pk * 10) * u); cx.lineTo(dw / 2 + 16 * u, (-7 + pk * 10) * u); cx.stroke(); }
      for (var hh = 0; hh < 14; hh++) { var hx = -dw / 2 + (hh * 0.37 % 1) * dw * 0.45, hy = (-2 + (hh * 0.61 % 1) * 34) * u; cx.beginPath(); cx.moveTo(hx, hy); cx.lineTo(hx + 7 * u, hy - 5 * u); cx.stroke(); }
      cx.restore(); cx.lineWidth = 3 * k / 1.2; cx.stroke(); }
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
    // Ink & Lantern: each piece casts a hard shadow to the lower left (the lantern is top right)
    var inked = (function () { var l = document.documentElement.getAttribute("data-look"); return !l || l === "chart"; })();
    if (inked) pieces.forEach(function (b) {
      if (b.mxGone) return;
      cx.save(); cx.translate(X(b.position.x) - 2.2, Y(b.position.y) + 2.2); cx.rotate(b.angle);
      cx.beginPath(); b.mxOutline.forEach(function (v, i) { (i ? cx.lineTo : cx.moveTo).call(cx, v.x * kz, v.y * kz); }); cx.closePath();
      cx.fillStyle = "rgba(20,17,13,.75)"; cx.fill(); cx.restore();
    });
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
      if (inked) {
        // hand-placed hatching, drawn once per piece (its own angles and lengths), kept inside the outline
        if (!b.mxHatch) {
          var hb = b.mxOutline.reduce(function (m, v) { return [Math.min(m[0], v.x), Math.min(m[1], v.y), Math.max(m[2], v.x), Math.max(m[3], v.y)]; }, [1e9, 1e9, -1e9, -1e9]);
          var hs = b.id * 9301 + 49297, hr = function () { hs = (hs * 9301 + 49297) % 233280; return hs / 233280; };
          b.mxHatch = []; for (var hi = 0; hi < 14; hi++) { var ha = -0.7 + (hr() - 0.5) * 0.4, hl = 0.06 + hr() * 0.08, hx = hb[0] + hr() * (hb[2] - hb[0]) * 0.6, hy = hb[1] + (0.35 + hr() * 0.65) * (hb[3] - hb[1]); b.mxHatch.push([hx, hy, Math.cos(ha) * hl * (hb[2] - hb[0]), Math.sin(ha) * hl * (hb[2] - hb[0])]); }
        }
        cx.save(); cx.clip(); cx.strokeStyle = "rgba(20,17,13,.45)"; cx.lineWidth = 1; cx.beginPath();
        b.mxHatch.forEach(function (h) { cx.moveTo(h[0] * kz, h[1] * kz); cx.lineTo((h[0] + h[2]) * kz, (h[1] - h[3]) * kz); }); cx.stroke(); cx.restore();
      }
      cx.lineJoin = "round"; cx.strokeStyle = ink; cx.lineWidth = (im ? 2.2 : 1.6) * k / 1.2 * (inked ? 1.35 : 1); cx.stroke(); cx.restore();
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
    else if (S.height >= L.lineKm && aboard() < need() && !S.judged) { cx.font = "800 " + 15 * k + "px " + font; cx.fillStyle = ink; cx.fillText("Load " + (need() - aboard()) + " more before the line counts", (W - 64 * k) / 2, 26 * k); } /* at the top, clear of the stack and the next country's box */ // why it hasn't cleared
    cx.textAlign = "left";
    // the next country, small, in the corner
    var ni = S.i + (hover || state === "fall" ? 1 : 0), nx = L.list[ni] && byCC[L.list[ni]];
    if (nx && !S.judged) {
      var bw = 46 * k, bx = W - bw - 28 * k, by = 8 * k, sc = 34 * k / 100;
      cx.fillStyle = css("--paper", "#fff"); cx.strokeStyle = ink; cx.lineWidth = 1.5 * k / 1.2;
      cx.beginPath(); cx.rect(bx, by, bw, bw + 12 * k); cx.fill(); cx.stroke();
      cx.fillStyle = css("--ink-2", "#3d4a52"); cx.font = "700 " + 9.5 * k + "px " + font; cx.textAlign = "center"; cx.fillText("Next", bx + bw / 2, by + 11 * k); cx.textAlign = "left";
      cx.save(); cx.translate(bx + bw / 2, by + 12 * k + bw / 2);
      cx.beginPath(); nx.p.forEach(function (q, i) { (i ? cx.lineTo : cx.moveTo).call(cx, q[0] * sc, q[1] * sc); }); cx.closePath();
      cx.fillStyle = land; cx.fill(); cx.strokeStyle = ink; cx.lineWidth = 1; cx.stroke(); cx.restore();
    }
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
  function markName(ok, skipped) {
    if (!asked || asked.answer !== null) return;
    asked.answer = ok; S.named.push(ok ? 1 : 0); if (!ok && !skipped) S.wrong++; $("#skipName").hidden = true; if (asked.body) asked.body.mxShow = true;
    var s = asked.s, box = $("#nameBox");
    box.classList.add(ok ? "right" : "wrong");
    var tn = (/^(United |Netherlands|Philippines|Bahamas|Gambia|Maldives|Comoros|Seychelles|Central African|Dominican|Czech|Solomon|Marshall|Democratic Republic|Republic of)/.test(s.n) ? "the " : "") + s.n;
    $("#nameSay").textContent = ok ? "Right: " + tn + ". +" + nameBonus() : skipped ? "Unnamed: that was " + tn + "." : "It was " + tn + ".";
    Array.prototype.forEach.call(document.querySelectorAll("#nameOpts .opt"), function (b) { b.disabled = true; if (b.dataset.cc === s.cc) b.classList.add("is"); });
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
    S.named.push(ok ? 1 : 0); if (!ok) { S.wrong++; hover.crate = true; ghostKey = ""; }
    box.classList.add(ok ? "right" : "wrong");
    $("#nameSay").textContent = ok ? "Right. " + hover.s.n + " is yours: drag it aboard." : "Not quite. " + earnQ.why + " A plain crate instead.";
    Array.prototype.forEach.call(document.querySelectorAll("#nameOpts .opt"), function (b, k) { b.disabled = true; if (earnQ.all[k] === earnQ.right) b.classList.add("is"); });
    (ok ? SFX.right : SFX.wrong)();
    state = "aim"; renderHud();
  }

  // a name is worth 10 points in a Daily or practice run (where the levels are the score) and 100 on a voyage
  function nameBonus() { return RUN ? 10 : 100; }
  function answer(cc) { if (!asked || asked.answer !== null || S.over) return; markName(cc === asked.s.cc); }

  // ---------- HUD, end ----------
  function named() { return S.named.reduce(function (a, b) { return a + b; }, 0); }
  function points() { return heightKm() + 100 * named(); }
  function renderHud() {
    $("#hPieces").textContent = Math.max(0, L.list.length - S.i - (state === "fall" ? 1 : 0));
    $("#hHeight").textContent = fmt(S.judged || !engine ? S.height : shownKm()) + " of " + fmt(L.lineKm);
    $("#hNamed").textContent = named();
    $("#hLost").textContent = L.tut ? S.lost.length : S.lost.length > L.spare ? S.lost.length + ": one too many" : S.lost.length + " of " + L.spare;
    var more = need() - aboard(); $("#hNeed").textContent = S.judged ? "" : more > 0 ? more + " more aboard before the line counts" : S.height >= L.lineKm ? "hold above the line" : "build up to the line";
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
    else { r.lives--; r.marks.push("\u{1F7E5}"); r.attempt++; SFX.fail(); turtle("peek"); if (r.lives > 0) toast((S.cause === "overboard" ? "Too many overboard. " : "Below the line. ") + r.lives + (r.lives === 1 ? " life" : " lives") + " left: the same cargo again for level " + r.lvl + "."); }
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
    var g = c.getContext("2d"); g.clearRect(0, 0, c.width, c.height); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); drawShot(g, r.pic, 8, 8, c.width - 16, c.height - 16);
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
    $("#helpBtn").onclick = function () { var d = $("#helpDlg"); if (d.showModal) d.showModal(); else d.setAttribute("open", ""); };
    $("#helpClose").onclick = function () { var d = $("#helpDlg"); if (d.close) d.close(); else d.removeAttribute("open"); };
    $("#dropBtn").onclick = drop; $("#contBtn").onclick = cont; $("#skipName").onclick = function () { if (asked && asked.answer === null) markName(false, true); };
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
      earn: function (right) { if (state === "earn") earn(right === false ? earnQ.all.findIndex(function (o) { return o !== earnQ.right; }) : earnQ.all.indexOf(earnQ.right)); }, earnQ: function () { return earnQ; }, hold: function () { return holdT; }, zoom: function () { return zoom; },
      L: function () { return L; }, S: function () { return S; }, LEVELS: LEVELS, start: start, gen: genLevel, area: function (cc) { return byCC[cc].a; }, dailyLevel: dailyLevel, tallest: function (lv) { return tallest(lv); }, shotH: shotH, run: function () { return RUN; }, voyage: function (i) { RUN = null; start(LEVELS[i]); }, hover: function () { return hover ? [hover.x, hover.ang, hoverPos().y, !!hover.crate] : null; }, cont: cont, asked: function () { return asked && asked.answer === null ? asked.s.cc : null; }, ghost: function () { return hover ? landY() : null; }, until: untilMidnight, tick: function (n) { for (var i = 0; i < n; i++) step(1000 / 60); }, shipAngle: function () { return ship.angle; }, fps: function () { return fpsNow; }, startDaily: startDaily, hint: function () { return state === "aim" && L.tut === 1 && S.i === 0 && !touched; }, startPractice: startPractice, startTutorial: startTutorial, home: home, TUTORIAL: TUTORIAL, drop: drop, answer: answer, move: move, aim: function (x) { if (hover) { hover.x = x; clampHover(); } }, turn: turn, state: function () { return state; }, height: heightKm, pieces: function () { return pieces; }, finish: finish, look: function () { return save.look; }, crew: function () { return [crew.s, deckStow.length, ripples.length, wobbling]; }, stowFor: stowFor, daily: dailyLevel, needs: need, list: function () { return [listA, sinkV]; }, draw: draw, captain: function () { return [isSunday(dayNo), save.captain || {}]; }, startCaptain: startCaptain, sunday: isSunday, shot: stackShot, drawShot: drawShot, save: function () { return save; } };
  }
  var dayNo = today();
  var dm = /^#day-(\d+)$/.exec(location.hash);
  if (dm && /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) dayNo = Number(dm[1]);
  init();
  if (location.protocol !== "file:" && "serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(function () {});
})();
