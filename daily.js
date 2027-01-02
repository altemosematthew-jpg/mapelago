// Daily Voyage: four short legs a day from Mapelago's strongest games, the same for everyone.
//   1 Pin: Dead Reckoning's rule, one place on a blank map.   2 Bigger: Bigger country?'s rule, one pair.
//   3 Crossing: Crossings' rule, the one country between two others.   4 Rotating: a Fathoms prompt or a Logbook pair.
// Each leg is worth up to 25; one score out of 100, one streak, one share card. Data: daily-data.js (the site's own tables).
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); }, D = window.DV, KEY = "dailycity:dailyvoyage:v1";
  var LOCAL = location.protocol === "file:" || /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  var m = LOCAL && /#day-(\d+)/.exec(location.hash), N = m ? +m[1] : (window.MXS ? MXS.today() : 1);
  var save = (function () { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } })(); save.results = save.results || {};
  function store() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) {} }
  function rng(a) { return function () { a |= 0; a = a + 0x6d2b79f5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  var r = rng(N * 7919 + 4243), pick = function (a) { return a[Math.floor(r() * a.length)]; };
  var W = window.MXS && MXS.weekLevel ? MXS.weekLevel(N) : { f: 1, day: "", word: "" };
  // From the steeper week the stops come from a plan made in advance (daily-plan.js, written by tools/daily-plan-build.js): every
  // place, crossing, pair, prompt and event once in 60 weeks, the easiest on Mondays and the hardest on Saturdays. Drawn at
  // random, a place came back every three days or so. The plan also brings the 13 countries daily-data.js had left out.
  var STEEP = N >= ((window.MXS && MXS.steep) || 52) && N < 1e5, DAY = STEEP && window.DVPLAN ? (N - MXS.steep) % DVPLAN.S.length : -1, PLAN = DAY >= 0 ? DVPLAN.S[DAY] : null;
  if (PLAN) { D.C = D.C.concat(DVPLAN.C); D.C.forEach(function (c) { var f = (DVPLAN.F || {})[c[0]]; if (f) c[4] = f; }); } // each country's largest city, from Atlas's table (daily-data.js has none for 40 of them)
  var byCC = {}; D.C.forEach(function (c) { byCC[c[0]] = { cc: c[0], name: c[1], cid: c[2], area: c[3], fame: c[4], cont: c[5], flag: c[6] }; });
  var THE = /^(United States|United Kingdom|United Arab Emirates|Netherlands|Philippines|Bahamas|Gambia|Maldives|Comoros|Seychelles|Central African Republic|Dominican Republic|Czech Republic|Solomon Islands|Marshall Islands|Democratic Republic of the Congo|Republic of the Congo)$/;
  var the = function (n) { return (THE.test(n) ? "the " : "") + n; };
  var byName = {}; D.C.forEach(function (c) { byName[c[1]] = { cont: c[5] }; });
  function bearing(a, b) { var R = Math.PI / 180, y = Math.sin((b[1] - a[1]) * R) * Math.cos(b[0] * R), x = Math.cos(a[0] * R) * Math.sin(b[0] * R) - Math.sin(a[0] * R) * Math.cos(b[0] * R) * Math.cos((b[1] - a[1]) * R); return (Math.atan2(y, x) / R + 360) % 360; }
  var adj = {}; D.E.forEach(function (e) { (adj[e[0]] = adj[e[0]] || []).push(e[1]); (adj[e[1]] = adj[e[1]] || []).push(e[0]); });
  function km(a, b) { var R = Math.PI / 180, x = Math.sin((b[0] - a[0]) * R / 2), y = Math.sin((b[1] - a[1]) * R / 2), h = x * x + Math.cos(a[0] * R) * Math.cos(b[0] * R) * y * y; return 12742 * Math.asin(Math.min(1, Math.sqrt(h))); }

  // ---------- the day's four legs (same for everyone) ----------
  var famous = D.C.filter(function (c) { return !c[6]; }).sort(function (a, b) { return b[4] - a[4]; }).slice(0, 120).map(function (c) { return byCC[c[0]]; });
  var LEGS = [];
  // From No. 16 (scorecard 3) every stop is tuned to the day: H runs from 0 on Monday to 1 on Saturday (Thursday and
  // Sunday in the middle). Pin: better-known cities early in the week, less-known places later, scored more strictly.
  // Bigger: closer pairs. Crossing: less-known countries. Mark: nearer wrong cities. Logbook: closer dates.
  var TUNE = N >= 16, H = Math.max(0, Math.min(1, (1.3 - W.f) / 0.5));
  // From No. 29 (scorecard 5: Saturday No. 22 scored 84-100%) Saturday is really the hardest: one try at every
  // multiple-choice stop (no second try for 12), the pin is scored more strictly (650 km, was 900), the Bigger pair is
  // closer (6% to 18% apart), the mark's wrong cities are nearer, and the Logbook dates are 5 to 15 years apart.
  var SAT = N >= 29 && N < 1e5 && W.day === "Sat";
  // In the steeper week (from MXS.steep) the stop that changes (a prompt, two events or a marked city) is a notch harder than the day itself
  var H4 = STEEP ? Math.min(1, H + 0.35) : H;
  // 1. a place: well known on Monday, less so later in the week
  var places = D.P.filter(function (p) { return W.f >= 1.1 ? p[4] === "city" : true; }), place;
  if (TUNE) { var pc = D.P.filter(function (p) { return p[4] === "city"; }), p0 = Math.floor(H * 0.6 * pc.length); places = pc.slice(p0, p0 + Math.ceil(0.4 * pc.length)); if (H >= 0.5) places = places.concat(D.P.filter(function (p) { return p[4] !== "city"; })); }
  // from No. 27 no districts of a bigger city in the pin pool (Soweto is part of Johannesburg; Ecatepec sits against Mexico City)
  if (N >= 27) places = places.filter(function (p) { return p[0] !== "Soweto" && p[0] !== "Ecatepec de Morelos"; });
  place = PLAN ? D.P[PLAN[0]] : pick(places);
  LEGS.push({ kind: "pin", name: "Pin", place: place, ask: "Where is " + place[0] + (place[1] ? ", " + place[1] : "") + "?" });
  // 2. a pair of countries: further apart on Monday, closer on Saturday
  var lo = 1 + 0.4 * W.f, hi = lo + 0.6, pair = null;
  if (TUNE) { lo = 1.06 + 0.5 * (1 - H); hi = lo + 0.25 + 0.3 * (1 - H); }
  // from No. 27 (scorecard 5) the Bigger pair is closer through the week: about 4% to 19% apart on a hard Friday
  if (TUNE && N >= 27) { lo = 1.04 + 0.45 * (1 - H); hi = lo + 0.15 + 0.3 * (1 - H); }
  if (STEEP) { lo = 1.03 + 0.22 * (1 - H); hi = lo + 0.1 + 0.15 * (1 - H); } // scorecard 6: a real choice even on easy days
  if (SAT) hi = lo + 0.12;
  if (PLAN && DAY % 2) pair = r() < 0.5 ? [byCC[PLAN[1]], byCC[PLAN[2]]] : [byCC[PLAN[2]], byCC[PLAN[1]]];
  for (var t = 0; !PLAN && t < 4000 && !pair; t++) { var a = pick(famous), b = pick(famous), q = Math.max(a.area, b.area) / Math.min(a.area, b.area); if (a !== b && q >= lo && q <= hi) pair = [a, b]; }
  if (PLAN ? !(DAY % 2) : N >= 17 && N % 2 && window.BQ_DATA) {
    // from No. 17 the Bigger stop follows Bigger?: on odd numbers a pair of cities, by the UN's urban-area figures
    var CT = BQ_DATA.city, cp = null;
    if (PLAN) { cp = [PLAN[1], PLAN[2]].map(function (n) { return CT.filter(function (c) { return c[0] === n; })[0]; }); if (r() < 0.5) cp.reverse(); }
    for (t = 0; t < 4000 && !cp; t++) { var ca = pick(CT), cb = pick(CT); if (N >= 17 && (ca[0] === "Macau" || cb[0] === "Macau")) continue; var cq = Math.max(ca[2], cb[2]) / Math.min(ca[2], cb[2]); if (ca !== cb && ca[1] !== cb[1] && cq >= lo && cq <= hi) cp = [ca, cb]; }
    LEGS.push({ kind: "pair", name: "Bigger", city: true, pair: cp.map(function (c) { return { name: c[0], cont: c[1], area: c[2] }; }), ask: "Which city has more people?" });
  } else LEGS.push({ kind: "pair", name: "Bigger", pair: pair, ask: "Which covers more land?" });
  // 3. a crossing with one country between: which one links them?
  var cross = null, cfam = famous;
  if (TUNE) { var f160 = D.C.filter(function (c) { return !c[6]; }).sort(function (a, b) { return b[4] - a[4]; }).slice(0, 160).map(function (c) { return byCC[c[0]]; }), c0 = Math.floor(H * 90); cfam = f160.slice(c0, c0 + 70); }
  for (t = 0; t < 4000 && !cross; t++) {
    var A, B, nbA;
    if (PLAN) { var ab = r() < 0.5 ? [PLAN[3], PLAN[4]] : [PLAN[4], PLAN[3]]; A = byCC[ab[0]]; B = byCC[ab[1]]; nbA = adj[A.cc]; }
    else {
      A = pick(cfam); nbA = adj[A.cc] || []; if (!nbA.length) continue;
      var mid = byCC[pick(nbA)]; if (!mid) continue; var nbM = (adj[mid.cc] || []).filter(function (x) { return x !== A.cc && nbA.indexOf(x) < 0 && byCC[x]; }); if (!nbM.length) continue;
      B = byCC[pick(nbM)];
    }
    var links = nbA.filter(function (x) { return (adj[B.cc] || []).indexOf(x) >= 0 && byCC[x]; });
    var wrong = nbA.concat(adj[B.cc] || []).filter(function (x) { return links.indexOf(x) < 0 && x !== A.cc && x !== B.cc && byCC[x]; });
    wrong = wrong.filter(function (x, i) { return wrong.indexOf(x) === i; });
    if (wrong.length < 3) continue;
    // in the steeper week the wrong options must all border one of the two ends, and an easy day needs four or more of them
    if (STEEP && !PLAN && wrong.length < (H < 0.5 ? 4 : 3)) continue;
    var opts = [links[0]]; while (opts.length < 4) { var w = pick(wrong); if (opts.indexOf(w) < 0) opts.push(w); }
    for (var i = 3; i > 0; i--) { var j = Math.floor(r() * (i + 1)), tmp = opts[i]; opts[i] = opts[j]; opts[j] = tmp; }
    cross = { a: A, b: B, links: links, opts: opts };
  }
  LEGS.push({ kind: "cross", name: "Crossing", cross: cross, ask: "Which country lies between " + the(cross.a.name) + " and " + the(cross.b.name) + "?" });
  // 4. rotating: a Fathoms prompt on odd days, a Logbook pair on even days; from No. 17 three in turn, the third being
  //    Voyage's best question (Voyage itself retires): which city is at the mark?
  var ROT = PLAN ? ["deep", "first", "mark"][DAY % 3] : N >= 17 ? ["deep", "first", "mark"][N % 3] : N % 2 ? "deep" : "first";
  if (ROT === "mark") {
    var cities = D.P.filter(function (p) { return p[4] === "city"; }), at = PLAN ? D.P[PLAN[5]] : pick(cities), near = [];
    var far = cities.filter(function (p) { var d = km([p[2], p[3]], [at[2], at[3]]); return d > (SAT ? (STEEP ? 600 : 300) : TUNE ? 1500 - 900 * H4 : 1500) && d < (SAT ? 1500 : TUNE ? 7000 - 4000 * H4 : 7000) && p[1] !== at[1]; });
    while (near.length < 3 && far.length) { var c3 = far.splice(Math.floor(r() * far.length), 1)[0]; if (near.every(function (x) { return km([x[2], x[3]], [c3[2], c3[3]]) > (SAT ? 150 : TUNE ? 800 - 500 * H4 : 800); })) near.push(c3); }
    // in the steeper week, when the window holds fewer than three other cities (Melbourne, Brisbane, some Saturdays), the nearest
    // cities in other countries fill in, at least 600 km from the mark and 150 km from each other (0.15.88 review: No. 89
    // and others had empty choices); no random draw, so the stops after this one are unchanged
    if (STEEP && near.length < 3) { var rest = cities.filter(function (p) { return p !== at && p[1] !== at[1] && near.indexOf(p) < 0; }).sort(function (x, y) { return km([x[2], x[3]], [at[2], at[3]]) - km([y[2], y[3]], [at[2], at[3]]); });
      for (var ri = 0; ri < rest.length && near.length < 3; ri++) { var c4 = rest[ri]; if (km([c4[2], c4[3]], [at[2], at[3]]) > 600 && near.every(function (x) { return km([x[2], x[3]], [c4[2], c4[3]]) > 150; })) near.push(c4); } }
    var mopts = [at].concat(near); for (var mi = 3; mi > 0; mi--) { var mj = Math.floor(r() * (mi + 1)), mt = mopts[mi]; mopts[mi] = mopts[mj]; mopts[mj] = mt; }
    LEGS.push({ kind: "mark", name: "Voyage", ask: "Which city is at the mark?", at: at, opts: mopts });
  } else if (ROT === "deep") {
    var NEW9 = STEEP && N >= ((window.MXS && MXS.nine) || 59); // ranked as Atlas ranks: how often each country's Wikipedia page is read (MXREAD, site.js)
    var fam = PLAN ? [DVPLAN.Q[PLAN[5]][0], DVPLAN.Q[PLAN[5]][1].split(" ")] : pick(D.FAM), ans = fam[1].filter(function (c) { return byCC[c]; }).sort(function (x, y) { return NEW9 ? MXREAD.c[y] - MXREAD.c[x] : byCC[y].fame - byCC[x].fame; });
    // as in Fathoms from No. 16: the ten smallest countries sit halfway down, not at the bottom
    if (TUNE && !NEW9) { var TINY = ["VA", "MC", "NR", "TV", "SM", "LI", "MH", "KN", "MV", "MT"], tn = ans.filter(function (c) { return TINY.indexOf(c) >= 0; }), rest = ans.filter(function (c) { return TINY.indexOf(c) < 0; }); if (tn.length && rest.length) ans = rest.slice(0, rest.length >> 1).concat(tn, rest.slice(rest.length >> 1)); }
    LEGS.push({ kind: "deep", name: "Atlas", ask: fam[0], answers: ans });
  } else {
    var F = D.F.map(function (f, i) { return f ? [f[0], f[1], f[2], i] : null; }).filter(function (f) { return f && !(STEEP && f[2]); }), e1, e2; // in the steeper week only events with one agreed date
    if (PLAN) { e1 = D.F[PLAN[5]]; e2 = D.F[PLAN[6]]; }
    for (t = 0; t < 2000 && !e2; t++) { e1 = pick(F); var c2 = pick(F), gap = Math.abs(e1[0] - c2[0]); if (SAT ? (STEEP ? gap >= 2 && gap <= 8 : gap >= 5 && gap <= 15) /* in the steeper week Saturday's pair is the closest of the week */ : STEEP ? gap >= Math.round(12 - 8 * H4) && gap <= Math.round(60 - 48 * H4) : TUNE && N >= 27 ? gap >= Math.round(20 - 14 * H) && gap <= Math.round(90 - 70 * H) : TUNE ? gap >= Math.round(25 - 17 * H) && gap <= Math.round(120 - 90 * H) : gap >= (e1[2] || c2[2] ? 25 : 18) && gap <= 120) e2 = c2; }
    LEGS.push({ kind: "first", name: "Logbook", ask: "Which came first?", ev: r() < 0.5 ? [e1, e2] : [e2, e1] });
  }
  // Scorecard 6: "the last stop is the hardest". That is the pin, on 402 of the plan's 420 days (tools/difficulty.js), so from
  // MXS.steep the voyage opens with a choice of two and ends on the map. Moved after every draw, so no stop's puzzle changes.
  if (STEEP) LEGS.push(LEGS.shift());
  // From MXS.nine (scorecard 7: four unrelated questions, and one tap worth 25) it is one voyage to one place. The place is named
  // at the start; each of the first three stops you get right narrows the search for it on the last map, and is worth 15 (8 on a
  // second try), so the pin they all lead to is worth 55. SEARCH: how far from the place the search can reach, in km, for
  // nought to three stops won.
  var NINE = STEEP && N >= ((window.MXS && MXS.nine) || 59), MAX = NINE ? [15, 15, 15, 55] : [25, 25, 25, 25], SEARCH = [0, 3200, 1800, 900], HALF = NINE ? 8 : 12;
  function won() { return G.pts.slice(0, 3).filter(function (p) { return p > 0; }).length; }
  // the middle of the search is off the place by up to six tenths of its reach, the same for everyone, or its centre would be the answer
  function search(k) { var w = k == null ? won() : k; if (!NINE || !w) return null; var R = SEARCH[w], q = rng(N * 104729 + 59), a = q() * 2 * Math.PI, d = (0.25 + 0.35 * q()) * R / 6371, la = LEGS[3].place[2] * Math.PI / 180, lo = LEGS[3].place[3] * Math.PI / 180; return { at: off(la, lo, a, d), r: R }; }
  // the part of the map to open on, w by h pixels: the ring fills it and looks round (a degree across is as long as it is at that latitude)
  function around(g, w, h) { var c = Math.max(.4, Math.cos(g.at[0] * Math.PI / 180)), q = w / h / c, zh = Math.min(140, 360 / q, g.r / 111 * 2.4 * Math.max(1, 1 / (q * c))), zw = zh * q, l = Math.max(-180, Math.min(180 - zw, g.at[1] - zw / 2)), a = Math.min(82, Math.max(zh - 58, g.at[0] + zh / 2)); return { lon0: l, lon1: l + zw, lat0: a, lat1: a - zh }; }
  function off(la, lo, a, d) { var y = Math.asin(Math.sin(la) * Math.cos(d) + Math.cos(la) * Math.sin(d) * Math.cos(a)), x = lo + Math.atan2(Math.sin(a) * Math.sin(d) * Math.cos(la), Math.cos(d) - Math.sin(la) * Math.sin(y)); return [y * 180 / Math.PI, ((x * 180 / Math.PI + 540) % 360) - 180]; }
  function share(p, i) { return p / MAX[i] * 25; } // a stop's points as if it were worth 25: what the three marks go by

  // ---------- state ----------
  // A voyage counts from its fourth answer, even if the page is closed before "See the voyage" (0.15.90; it used to be lost,
  // and the streak with it). Results that a reload in the middle had made too long are cut back to four stops.
  function book(g) { var p = g.pts.slice(0, 4); save.results[g.n] = { score: p.reduce(function (s, x) { return s + x; }, 0), pts: p }; if (g.km != null) save.results[g.n].km = g.km; }
  Object.keys(save.results).forEach(function (k) { var q = save.results[k]; if (q && q.pts && q.pts.length > 4) { book({ n: k, pts: q.pts }); store(); } });
  if (save.game && save.game.pts && save.game.pts.length >= 4) { if (!save.results[save.game.n]) book(save.game); delete save.game; store(); }
  var G = save.game && save.game.n === N ? save.game : { n: N, at: 0, pts: [], tries: 0 };
  G.at = G.pts.length; // reloaded after an answer: on to the next stop (the same one was asked again, and both answers counted)
  function keep() { if (save.results[N]) return; save.game = G; store(); }
  function total() { return G.pts.reduce(function (s, x) { return s + x; }, 0); }
  function mark(p) { return p >= 20 ? "⚓" : p >= 8 ? "\u{1F9ED}" : "\u{1F30A}"; }

  // ---------- the chart: four stops on a short voyage ----------
  // In the standard look it is a strip of sea chart (0.15.92): an island and a mark for each stop, and a ship that sails on with
  // you. The other looks keep the dotted line below.
  var ISLES = ["M-12 1C-14-4-10-9-4-8S3-11 8-9S13-5 17-4S20 3 16 4S11 8 6 8S-2 10-7 8S-12 4-12 1Z", "M-12-1C-12-6-8-9-3-9S4-10 9-9S12-5 16-4S20 1 17 3S12 5 8 7S0 8-4 9S-12 5-12-1Z"];
  var SIGHTS = [/* a town, hills, a palm, a lighthouse */'<path d="M9 1.5V-2.5L11-5L13-2.5V1.5ZM13 1.5V-.5L15-2.5L16.5-.5V1.5Z" fill="#F6EEDC"/><path d="M8.4-2.2L11-5.4L13.8-2.2" fill="none" stroke="#8c2f1d" stroke-width="1.5"/>', '<path d="M8.4 1.6L12-5.2L14.4-1L15.4-2.6L18 1.6ZM10.6 1L12-1.6M12.6 1.2L13.4-.4" fill="#8C6B30"/>', '<path d="M12.6 2.6C13.2-.4 13-2.6 12.2-5" fill="none" stroke-width="1.5"/><path d="M8-5.2Q10-8.5 12.2-5Q13-9.5 16.2-7.6M12.2-5Q16-6 16.8-2.4" fill="none" stroke="#4f6b38" stroke-width="1.7"/>', '<path d="M11 2.4L11.8-5.2H14.4L15.2 2.4Z" fill="#F6EEDC"/><path d="M11.5-2.6H14.7L15-.2H11.2Z" fill="#A8442E" stroke="none"/><path d="M11.6-5.2L13-8L14.6-5.2Z" fill="#F3C46B"/>'];
  var SIGNS = ['<path d="M-5.4 2.6C-4.6-2.6-.2-4.6 2.6-2.4C4.4-.9 3.2 1.4 1.4.6M-5.8 4.4C-3.6 2.8-2 2.8 0 4.2S3.8 5.4 5.8 3.8" fill="none"/>', '<path d="M0-5.6L2.1 0L0 5.6L-2.1 0ZM-5.6 0H-4.4M4.4 0H5.6" fill="none" stroke-width="1.2"/><path d="M0-5.6L2.1 0L0 5.6Z" fill="#14110d" stroke="none"/>', '<path d="M0-2.6V5M-2.7-1.4H2.7M-5 1.4C-4.4 4-2.4 5 0 5S4.4 4 5 1.4M0-5.6A1.5 1.5 0 1 1 0-2.6A1.5 1.5 0 1 1 0-5.6" fill="none"/>'], SEA = ["#b7cbbd", "#EFE6CF", "#F3C46B"];
  var ship = null, inked = function () { return !!(window.MXS && MXS.inkOn && MXS.inkOn()); };
  function coin(c) { var o = 'a7.4 7.4 0 1 1 14.8 0a7.4 7.4 0 1 1-14.8 0Z" fill="'; return '<path d="M-8.2 1' + o + '#14110d"/><path d="M-7.4 0' + o + c + '" stroke-width="1.3"/>'; }
  function seal(p) { var k = p >= 20 ? 2 : p >= 8 ? 1 : 0; return coin(SEA[k]) + '<g stroke-width="1.5">' + SIGNS[k] + "</g>"; }
  function badge(p, w) { return '<svg class="seal" width="' + w + '" height="' + w + '" viewBox="-9 -8.5 18 18" stroke="#14110d" stroke-linecap="round" stroke-linejoin="round" role="img" aria-label="' + mark(p) + '">' + seal(p) + "</svg>"; }
  var SHIP = '<path d="M-10 5C-9 8-7.5 10-5.5 10H6C8.5 9 10 6.5 11.5 4L8 5H-7.5Z" fill="#7a5230"/><path d="M-8 7.2H8.4" stroke="#c08a50" stroke-width=".9"/><path d="M-4 5V-9M4 5V-12" fill="none" stroke-width="1.3"/><path d="M-8.4-6.5Q-4-5-.8-6.5Q.6-2-.8 2.4Q-5 4-8.8 2Q-6.8-2-8.4-6.5ZM.2-9Q5-7 9-9Q11-4 9 1.2Q4.4 3 .8 1.2Q2.6-4 .2-9Z" fill="#F6EEDC"/><path d="M4-12L9.5-13.6L4-15.4Z" fill="#A8442E"/><path d="M-13 11.5q2.2-1.8 4.4 0t4.4 0t4.4 0t4.4 0t4.4 0" fill="none" stroke-opacity=".8"/>';
  function isle(i, top) { var p = '<path d="' + ISLES[i % 2] + '" transform="', lie = "scale(1 " + (i < 2 ? 1 : -1) + ')" '; return p + lie + 'fill="none" stroke="#dfe8d6" stroke-opacity=".38" stroke-width="5.6"/>' + p + "translate(-1.1 1.3) " + lie + 'fill="#5e4520"/>' + p + lie + 'fill="#C9A257" stroke-width="1.2"/><g stroke-width="1">' + SIGHTS[i] + "</g>" + top; }
  function lane(x) { return 21.5 + 2.6 * Math.sin(x / 24.5 + 1.2); }
  function strip() {
    var over = !$("#done").hidden, at = over ? 301.5 : 18.5 + 77 * G.at, was = ship; ship = at;
    var way = function (a, b) { for (var d = "", x = a; x <= b; x += 4) d += (d ? "L" : "M") + x + " " + lane(x).toFixed(1); return d; };
    var svg = '<svg viewBox="0 0 320 54" aria-hidden="true" data-ink-copy="1"><defs><linearGradient id="dvSea" x1="1" y1="0" x2="0" y2=".5"><stop stop-color="#a5bba6"/><stop offset="1" stop-color="#6b8a84"/></linearGradient></defs>'
      + '<path d="M0 4H317V54H0Z" fill="#000"/><path d="M1 1.6L318.6.8L319.4 51L.4 51.4Z" fill="#EFE6CF"/><path d="M5 5H315V37.5H5Z" fill="url(#dvSea)" stroke="#14110d" stroke-width="1.2"/><path d="M5 3.6H315M5 39H315" stroke="#14110d" stroke-width="1.5" stroke-dasharray="15.5 15.5" fill="none"/>'
      + '<path d="M76.5 5V37.5M153.5 5V37.5M230.5 5V37.5M5 21H315" stroke="#14110d" stroke-opacity=".16" stroke-width=".7" stroke-dasharray="4 3" fill="none"/>'
      + '<path d="M64 31q2-1.8 4 0t4 0M138 11q2-1.8 4 0t4 0M166 32q2-1.8 4 0t4 0M244 32q2-1.8 4 0t4 0M88 9.5q2-1.8 4 0t4 0M297 10q2-1.8 4 0t4 0" stroke="#1c2a2a" stroke-opacity=".5" stroke-width=".9" fill="none" stroke-linecap="round"/>'
      + '<path d="' + way(over ? 312 : at + 16, 308) + '" fill="none" stroke="#1c2a2a" stroke-opacity=".7" stroke-width="1.7" stroke-linecap="round" stroke-dasharray=".1 4.6"/><path d="' + way(8, at - 9) + '" fill="none" stroke="#8c2f1d" stroke-width="2.1" stroke-dasharray="6 3.6"/>';
    LEGS.forEach(function (l, i) {
      var x = 38 + 77 * i, y = lane(x), p = share(G.pts[i], i), done = i < G.pts.length, now = i === G.at && !save.results[N];
      svg += '<g transform="translate(' + x + " " + y.toFixed(1) + ')" stroke="#14110d" stroke-linejoin="round" stroke-linecap="round">' + isle(i, done ? '<g class="mk">' + seal(p) + "</g>" : coin(now ? "#A8442E" : "#EFE6CF") + '<text y="4.3" text-anchor="middle" stroke="none" style="fill:' + (now ? "#F6EEDC" : "#14110d") + '">' + (i + 1) + "</text>") + "</g>"
        + '<text class="lab' + (now ? " here" : "") + '" x="' + x + '" y="48" text-anchor="middle">' + l.name + "</text>";
    });
    svg += '<g class="ship" transform="translate(' + at + " " + lane(at).toFixed(1) + ')" stroke="#14110d" stroke-linejoin="round" stroke-linecap="round" stroke-width="1">' + SHIP + "</g>";
    $("#route").innerHTML = svg + "</svg>";
    var el = $("#route .ship"); if (was === null || was === at || !el.animate || (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches)) return;
    for (var f = [], i = 0; i <= 20; i++) { var x = was + (at - was) * i / 20; f.push({ transform: "translate(" + x.toFixed(1) + "px," + lane(x).toFixed(1) + "px) rotate(" + (i && i < 20 ? 3 * Math.sin(i * 1.1) : 0).toFixed(1) + "deg)" }); }
    el.animate(f, { duration: 950, easing: "ease-in-out" });
  }
  // the share picture (site.js inkCard) is the same sea, larger, with the ship at the end (0.15.92)
  window.MX_SEA = { at: [[118, 372], [306, 190], [474, 330], [634, 196]], svg: function (marks) {
    return '<svg xmlns="http://www.w3.org/2000/svg" width="860" height="602" stroke="#14110d" stroke-linejoin="round" stroke-linecap="round"><path d="M0 0H860V602H0Z" fill="#EFE6CF" stroke="none"/><path d="M26 26H834V576H26Z" fill="#8ba394" stroke-width="5"/><path d="M26 15H834M26 587H834M15 26V576M845 26V576" stroke-width="8" stroke-linecap="butt" stroke-dasharray="67.33 67.33"/>'
      + '<path d="M228 26V576M430 26V576M632 26V576M26 163H834M26 301H834M26 438H834" stroke-opacity=".17" stroke-width="3" stroke-dasharray="16 12"/><path d="M80 110q9-8 18 0t18 0M560 420q9-8 18 0t18 0M250 470q9-8 18 0t18 0M420 90q9-8 18 0t18 0M350 540q9-8 18 0t18 0" stroke-opacity=".5" stroke-width="4" fill="none"/>'
      + '<path d="M26 470C70 470 84 420 118 372S220 190 306 190S414 330 474 330S550 196 634 196S790 150 834 104" fill="none" stroke="#8c2f1d" stroke-width="10" stroke-linecap="butt" stroke-dasharray="28 17"/>'
      + marks.map(function (m, i) { return '<g transform="translate(' + MX_SEA.at[i] + ') scale(4.7)">' + isle(i, coin({ "\u2693": SEA[2], "\u{1F9ED}": SEA[1] }[m] || SEA[0])) + "</g>"; }).join("") + '<g transform="translate(772 128) scale(4.2)">' + SHIP + "</g></svg>";
  } };
  function chart() {
    if (inked()) { strip(); $("#score").textContent = total(); return; }
    var svg = '<svg viewBox="0 0 320 56" aria-hidden="true"><path d="M20 34 C70 8 110 46 160 26 S250 10 300 30" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="5 5"/>';
    [[20, 34], [113, 31], [207, 20], [300, 30]].forEach(function (p, i) {
      var done = i < G.pts.length, now = i === G.at && !save.results[N];
      svg += '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="' + (now ? 11 : 9) + '" class="' + (done ? "done" : now ? "now" : "") + '"/>';
      svg += '<text x="' + p[0] + '" y="' + (p[1] + 4) + '" text-anchor="middle">' + (done ? mark(share(G.pts[i], i)) : i + 1) + "</text>";
      svg += '<text class="lab" x="' + p[0] + '" y="52" text-anchor="middle">' + LEGS[i].name + "</text>";
    });
    $("#route").innerHTML = svg + "</svg>";
    $("#score").textContent = total();
  }

  // ---------- a blank world map for the pin leg ----------
  var feats = null;
  function decode() {
    if (feats || !window.__WORLD) return; var Wd = window.__WORLD, Tr = Wd.transform;
    var arcs = Wd.arcs.map(function (a) { var x = 0, y = 0; return a.map(function (q) { x += q[0]; y += q[1]; return [x * Tr.scale[0] + Tr.translate[0], y * Tr.scale[1] + Tr.translate[1]]; }); });
    var ring = function (ix) { var o = []; ix.forEach(function (i, n) { var a = i < 0 ? arcs[~i].slice().reverse() : arcs[i]; o = o.concat(n ? a.slice(1) : a); }); return o; };
    feats = Wd.objects.countries.geometries.map(function (g) { return wrap(g.type === "Polygon" ? [g.arcs.map(ring)] : g.type === "MultiPolygon" ? g.arcs.map(function (p) { return p.map(ring); }) : []); });
  }
  // A shape that crosses the 180th meridian (Russia's far east, Fiji) was drawn as one band across the map at about
  // 70 N (scorecard 6). Such a polygon is unwrapped to run past 180 and drawn twice, once shifted a world to the west;
  // the canvas edge clips whatever falls outside.
  function wrap(polys) {
    var out = [];
    polys.forEach(function (p) {
      var cross = p.some(function (rg) { return rg.some(function (q, i) { return i && Math.abs(q[0] - rg[i - 1][0]) > 180; }); });
      // a shape that reaches the pole (Antarctica) already closes round the map and is drawn as it is
      if (!cross || p.some(function (rg) { return rg.some(function (q) { return q[1] < -85; }); })) { out.push(p); return; }
      var east = p.map(function (rg) { return rg.map(function (q) { return [q[0] < 0 ? q[0] + 360 : q[0], q[1]]; }); });
      out.push(east, east.map(function (rg) { return rg.map(function (q) { return [q[0] - 360, q[1]]; }); }));
    });
    return out;
  }
  function drawMap(cv, pin, ans, moving) { drawMap0(cv, pin, ans, moving); ring(cv); }
  function ring(cv) {
    var box = cv.parentNode, el = box && box.querySelector(".dvring"), g = cv.mxRing, V = cv.mxV; if (!g || !V || !box.classList.contains("dvmap")) { if (el) el.remove(); return; }
    if (!el) { cv.insertAdjacentHTML("afterend", '<svg class="dvring" aria-hidden="true"><path/><path/></svg>'); el = box.querySelector(".dvring"); }
    var w = cv.clientWidth, h = cv.clientHeight, d = "", la = g.at[0] * Math.PI / 180, lo = g.at[1] * Math.PI / 180, last = null;
    for (var i = 0; i <= 90; i++) { var q = off(la, lo, i / 90 * 2 * Math.PI, g.r / 6371), x = q[1]; while (last !== null && x - last > 180) x -= 360; while (last !== null && last - x > 180) x += 360; last = x; d += (i ? "L" : "M") + ((x - V.lon0) / (V.lon1 - V.lon0) * w).toFixed(1) + " " + ((V.lat0 - q[0]) / (V.lat0 - V.lat1) * h).toFixed(1); }
    el.setAttribute("viewBox", "0 0 " + w + " " + h); var sh = 360 / (V.lon1 - V.lon0) * w, back = (g.at[1] > 0 ? -sh : sh);
    [].forEach.call(el.children, function (p, k) { p.setAttribute("d", d); p.setAttribute("transform", k ? "translate(" + back.toFixed(1) + " 0)" : ""); }); // once more a world away, for a ring over the date line
  }
  function drawMap0(cv, pin, ans, moving) {
    // turn the phone, or change the window, and the map has another size: it is painted for that one, with its pins where they belong
    cv.mxFor = cv.clientWidth; cv.mxAgain = function () { drawMap(cv, pin, ans, true); };
    if (!cv.mxSees && window.ResizeObserver) { cv.mxSees = new ResizeObserver(function () { var w = cv.clientWidth; if (w && w !== cv.mxFor) cv.mxAgain(); }); cv.mxSees.observe(cv); }
    if (seaChart(cv, pin, ans, moving)) return; // the standard look, once chart.js is here (0.15.92)
    decode(); var w = cv.clientWidth, h = cv.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1, Math.sqrt(4e6 / Math.max(1, w * h))); /* at most 2x and 4 million pixels (iPhone memory) */ cv.width = w * dpr; cv.height = h * dpr;
    var g = cv.getContext("2d"), cs = getComputedStyle(document.documentElement), col = function (v, d) { return cs.getPropertyValue(v).trim() || d; };
    var V = cv.mxV || (cv.mxV = { lon0: -180, lon1: 180, lat0: 82, lat1: -58 }); // the part of the world in view (zoom)
    var P = function (lat, lon) { return [(lon - V.lon0) / (V.lon1 - V.lon0) * w, (V.lat0 - lat) / (V.lat0 - V.lat1) * h]; };
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = col("--sea", "#dcedf5"); g.fillRect(0, 0, w, h);
    g.strokeStyle = col("--grat", "#c9e1ec"); g.lineWidth = 1; for (var lo = -150; lo <= 150; lo += 30) { var a = P(0, lo); g.beginPath(); g.moveTo(a[0], 0); g.lineTo(a[0], h); g.stroke(); } for (var la = -30; la <= 60; la += 30) { var b = P(la, 0); g.beginPath(); g.moveTo(0, b[1]); g.lineTo(w, b[1]); g.stroke(); }
    if (feats) feats.forEach(function (f) { g.beginPath(); f.forEach(function (p) { p.forEach(function (rg) { rg.forEach(function (q, i) { var s = P(q[1], q[0]); if (i) g.lineTo(s[0], s[1]); else g.moveTo(s[0], s[1]); }); g.closePath(); }); }); g.fillStyle = col("--land", "#f3d98a"); g.fill(); g.strokeStyle = col("--land-line", "#6f5d22"); g.lineWidth = 0.5; g.stroke(); });
    var dot = function (p, c) { var s = P(p[0], p[1]); g.beginPath(); g.arc(s[0], s[1], 6, 0, 6.2832); g.fillStyle = c; g.fill(); g.lineWidth = 2; g.strokeStyle = col("--ink", "#000"); g.stroke(); return s; };
    if (pin && ans) { var s1 = P(pin[0], pin[1]), s2 = P(ans[0], ans[1]); g.setLineDash([4, 4]); g.beginPath(); g.moveTo(s1[0], s1[1]); g.lineTo(s2[0], s2[1]); g.strokeStyle = col("--ink", "#000"); g.stroke(); g.setLineDash([]); }
    if (pin) dot(pin, col("--accent", "#b4237d")); if (ans) dot(ans, "#1a7f37");
    if (cv.mxMark) { var mk = P(cv.mxMark[0], cv.mxMark[1]); g.lineWidth = 3; g.strokeStyle = col("--accent", "#b4237d"); g.beginPath(); g.arc(mk[0], mk[1], 9, 0, 6.2832); g.stroke(); g.beginPath(); g.moveTo(mk[0] - 14, mk[1]); g.lineTo(mk[0] - 5, mk[1]); g.moveTo(mk[0] + 5, mk[1]); g.lineTo(mk[0] + 14, mk[1]); g.moveTo(mk[0], mk[1] - 14); g.lineTo(mk[0], mk[1] - 5); g.moveTo(mk[0], mk[1] + 5); g.lineTo(mk[0], mk[1] + 14); g.stroke(); }
    cv.mxP = function (x, y) { return [V.lat0 - y / h * (V.lat0 - V.lat1), V.lon0 + x / w * (V.lon1 - V.lon0)]; };
  }

  // 0.15.92: the inked sea chart (chart.js). The pins stand over it in a small SVG, so a tap only moves the pin
  // on the pin's map the zoom buttons lie in the south-east Pacific, bottom left, the one corner where no place is ever asked; the
  // compass rose stands in the North Pacific instead, and the serpent swims off Peru
  var PINSEA = { rose: ["rose", -151, 37, 19], serpent: ["serpent", -118, -8, 14] };
  function seaChart(cv, pin, ans, moving) {
    var X = window.MXChart, m = cv.mxMark, at = function (p) { var V = cv.mxV; return p && [(p[1] - V.lon0) / (V.lon1 - V.lon0) * cv.clientWidth, (V.lat0 - p[0]) / (V.lat0 - V.lat1) * cv.clientHeight]; };
    cv.mxV = cv.mxV || { lon0: -180, lon1: 180, lat0: 82, lat1: -58 };
    if (!X || !X.live(cv, function () { return { V: cv.mxV, deco: m ? [] : X.sea.map(function (d) { return PINSEA[d[0]] || d; }), put: m ? [["mark"].concat(at(m), 47.5)] : [] }; }, moving)) return false;
    cv.mxP = function (x, y) { var V = cv.mxV; return [V.lat0 - y / cv.clientHeight * (V.lat0 - V.lat1), V.lon0 + x / cv.clientWidth * (V.lon1 - V.lon0)]; };
    if (!m) X.pins(cv, X.pair(at(pin), at(ans), cv.mxPin === pin ? "" : "mx-drop")); cv.mxPin = pin; return true;
  }

  // ---------- the legs ----------
  function cap(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
  // a typed country: its name or a usual other one, accents and "the" aside, then the start of one name, then a near miss
  var ALSO = { "usa": "US", "us": "US", "america": "US", "united states of america": "US", "uk": "GB", "britain": "GB", "great britain": "GB", "england": "GB", "uae": "AE", "emirates": "AE", "drc": "CD", "dr congo": "CD", "congo kinshasa": "CD", "congo": "CG", "congo brazzaville": "CG", "turkey": "TR", "czech republic": "CZ", "burma": "MM", "cote d ivoire": "CI", "cape verde": "CV", "swaziland": "SZ", "macedonia": "MK", "timor leste": "TL", "east timor": "TL", "czechia": "CZ", "cabo verde": "CV", "ivory coast": "CI", "holland": "NL", "korea": "KR", "bosnia": "BA", "vatican": "VA", "holy see": "VA", "car": "CF", "n korea": "KP", "s korea": "KR", "bosnia herzegovina": "BA", "nz": "NZ", "png": "PG", "saint kitts": "KN", "saint vincent": "VC" };
  var NOW = { "congo": "Congo", "burma": "Burma", "cote d ivoire": "Côte d'Ivoire", "east timor": "East Timor" }; // second names in use today: right for their own letter, as in Atlas
  var TWO = { "congo": ["CG", "CD"], "korea": ["KR", "KP"] }; // one name, two countries: whichever is right counts (not where the prompt asks for a letter)
  function plain(t) { return String(t).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/&/g, " and ").replace(/\./g, "").replace(/[^a-z ]+/g, " ").replace(/\bthe\b/g, " ").replace(/\bst\b/g, "saint").replace(/\s+/g, " ").trim(); } // U.K. is uk, St. Lucia is Saint Lucia
  function apart(a, b) { if (Math.abs(a.length - b.length) > 2) return 9; var p = [], i, j; for (j = 0; j <= b.length; j++) p[j] = j; for (i = 1; i <= a.length; i++) { var q = [i]; for (j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = q; } return p[b.length]; }
  function findCountry(t) {
    // before the steeper week a name is taken as it always was: that table lacks 13 countries, and "North Korea" would be read as South Korea
    if (!PLAN) { var low = String(t).trim().toLowerCase(); return D.C.filter(function (c) { return c[1].toLowerCase() === low; })[0] || null; }
    var v = plain(t); if (!v) return null;
    var hit = D.C.filter(function (c) { return plain(c[1]) === v; }); if (!hit.length && ALSO[v]) hit = D.C.filter(function (c) { return c[0] === ALSO[v]; });
    if (!hit.length && v.length >= 4) hit = D.C.filter(function (c) { return plain(c[1]).indexOf(v) === 0; });
    if (!hit.length && v.length >= 5) { var near = D.C.map(function (c) { return [apart(plain(c[1]), v), c]; }).filter(function (x) { return x[0] <= (v.length >= 8 ? 2 : 1); }).sort(function (x, y) { return x[0] - y[0]; }); if (near.length && (near.length < 2 || near[0][0] < near[1][0])) hit = [near[0][1]]; }
    return hit.length === 1 ? hit[0] : null;
  }
  function asCountry(c) { return { cc: c[0], name: c[1], area: c[3], continent: c[5] }; }
  function sized(name) { var c = D.C.filter(function (x) { return x[1] === name; })[0]; return c && asCountry(c); }
  // would a naming prompt take this country if it lay in that continent? (Armenia, Azerbaijan and Kazakhstan are the landlocked ones on the edge)
  function fitsIn(ask, c, cont) {
    var m, o; if (ask.indexOf(" in " + cont) < 0 || /landlocked/.test(ask) && ["AM", "AZ", "KZ"].indexOf(c[0]) < 0) return false;
    if ((m = /starts with (.)\.$/.exec(ask))) return c[1].charAt(0) === m[1];
    if ((m = /covers (more|less) land than (?:the )?(.+)\.$/.exec(ask))) { o = sized(m[2]); return !!o && (m[1] === "more" ? c[3] > o.area : c[3] < o.area); }
    return true;
  }
  var busy = false;
  function say(t) { $("#say").textContent = t; }
  // The ten smallest countries score halfway in every naming prompt, as in Atlas, or Monaco would win half of them
  var TEN = ["VA", "MC", "NR", "TV", "SM", "LI", "MH", "KN", "MV", "MT"]; function half(L, cc) { return PLAN && !NINE && TEN.indexOf(cc) >= 0 && L.answers.some(function (x) { return TEN.indexOf(x) < 0; }); }
  function finishLeg(p, why, names) {
    G.pts.push(p); G.tries = 0; busy = true; var left3 = NINE && G.pts.length < 4, w3 = won(); say(why + " +" + p + (left3 ? "." + (p > 0 ? " That narrows the search for " + LEGS[3].place[0] + "." : " So the search for " + LEGS[3].place[0] + " gets no narrower.") : ""));
    if (G.pts.length >= 4 && !save.results[N]) { book(G); delete save.game; store(); ping("done"); } else keep();
    chart();
    var at = G.pts.length; if (names && names.length && window.MXMAP) MXMAP.load(function () { if (busy && G.pts.length === at) MXMAP.show($("#say"), names.join(" ")); }); // where the answer is, unless the player has sailed on before the map file came
    $("#next").hidden = false; setTimeout(function () { var nb = $("#next"), rc = nb && nb.getBoundingClientRect(); if (rc && rc.bottom > innerHeight && nb.scrollIntoView) nb.scrollIntoView({ block: "nearest" }); }, 60); $("#next").textContent = G.pts.length < 4 ? (NINE && G.pts.length === 3 ? "Sail on to " + LEGS[3].place[0] : "Sail on to stop " + (G.pts.length + 1)) : "See the voyage";
    $("#next").focus({ preventScroll: true });
  }
  function show() {
    busy = false; $("#next").hidden = true; say(""); chart();
    var mm = document.querySelector("#play canvas.mx-mini"); if (mm) mm.hidden = true;
    if (save.results[N] || G.at >= 4) return done();
    var L = LEGS[G.at], box = $("#leg"); $("#ask").textContent = L.ask.replace("\\u00b2", "\u00b2"); $("#kind").textContent = "Stop " + (G.at + 1) + " of 4 · " + L.name;
    if (L.kind === "pin") {
      box.innerHTML = '<div class="dvmap"><canvas id="pinmap" tabindex="0" role="application" aria-label="Blank world map. Tap where you think the place is, or move the pin with the arrow keys, then lock it in. The plus and minus buttons zoom; drag to move the map once zoomed in."></canvas><div class="dvzoom"><button type="button" id="zin" aria-label="Zoom in">+</button><button type="button" id="zout" aria-label="Zoom out">\u2212</button></div></div><button class="act" id="lock" disabled>Lock in my pin</button>';
      var cv = $("#pinmap"), pin = null, go = function () { drawMap(cv, pin, cv.mxAns); };
      cv.mxRing = search(); // the part of the world the first three stops have narrowed it to
      if (NINE) $("#ask").textContent = L.ask + (cv.mxRing ? " Your " + (won() === 1 ? "clue puts" : won() + " clues put") + " it inside the ring." : " No clues won: it could be anywhere.");
      if (cv.mxRing) { cv.mxV = around(cv.mxRing, cv.clientWidth || 3, cv.clientHeight || 2); if (cv.mxV.lon1 - cv.mxV.lon0 < 360) cv.style.touchAction = "none"; }
      // zoom: halves or doubles the view around your pin (or the middle), from the whole world down to an eighth of it
      var zoom = function (f) { var V = cv.mxV || (cv.mxV = { lon0: -180, lon1: 180, lat0: 82, lat1: -58 }), cl = pin ? pin[1] : (V.lon0 + V.lon1) / 2, ca = pin ? pin[0] : (V.lat0 + V.lat1) / 2;
        var lw = Math.max(NINE ? 14 : 45, Math.min(360, (V.lon1 - V.lon0) * f)), lh = NINE && cv.mxV && lw < 360 ? Math.min(140, lw * (V.lat0 - V.lat1) / (V.lon1 - V.lon0)) : lw * 140 / 360;
        var l0 = Math.max(-180, Math.min(180 - lw, cl - lw / 2)), a0 = Math.min(82, Math.max(-58 + lh, ca + lh / 2));
        cv.mxV = { lon0: l0, lon1: l0 + lw, lat0: a0, lat1: a0 - lh }; cv.style.touchAction = lw < 360 ? "none" : ""; drawMap(cv, pin, cv.mxAns, true); };
      // once zoomed in, drag the map to move it (a drag never drops the pin)
      var drag = null;
      cv.onpointerdown = function (e) { drag = { x: e.clientX, y: e.clientY, V: cv.mxV || { lon0: -180, lon1: 180, lat0: 82, lat1: -58 }, moved: false }; };
      cv.onpointermove = function (e) { if (!drag) return; var dx = e.clientX - drag.x, dy = e.clientY - drag.y, V = drag.V, lw = V.lon1 - V.lon0, lh = V.lat0 - V.lat1; if (lw >= 360 || (!drag.moved && Math.abs(dx) + Math.abs(dy) < 8)) return; drag.moved = true;
        var l0 = Math.max(-180, Math.min(180 - lw, V.lon0 - dx / cv.clientWidth * lw)), a0 = Math.min(82, Math.max(-58 + lh, V.lat0 + dy / cv.clientHeight * lh)); cv.mxV = { lon0: l0, lon1: l0 + lw, lat0: a0, lat1: a0 - lh }; drawMap(cv, pin, cv.mxAns, true); };
      cv.onpointerup = cv.onpointercancel = function () { setTimeout(function () { drag = null; }, 0); };
      // by keyboard, as on Dead Reckoning's own page: the arrows move the pin (Shift: further), Enter locks it in
      cv.onkeydown = function (e) { var a = { ArrowLeft: [0, -1], ArrowRight: [0, 1], ArrowUp: [1, 0], ArrowDown: [-1, 0] }[e.key], V = cv.mxV || { lon0: -180, lon1: 180, lat0: 82, lat1: -58 }; if (busy) return;
        if (e.key === "Enter" && pin) { e.preventDefault(); $("#lock").click(); } else if (a) { e.preventDefault(); var s = (V.lon1 - V.lon0) / (e.shiftKey ? 24 : 120); pin = pin || [(V.lat0 + V.lat1) / 2, (V.lon0 + V.lon1) / 2]; pin = [Math.max(V.lat1, Math.min(V.lat0, pin[0] + a[0] * s)), Math.max(V.lon0, Math.min(V.lon1, pin[1] + a[1] * s))]; drawMap(cv, pin); $("#lock").disabled = false; } };
      $("#zin").onclick = function () { zoom(0.5); }; $("#zout").onclick = function () { zoom(2); };
      var land = function () { go(); if (window.MXS && MXS.chart) MXS.chart(go); };
      if (window.__WORLD) land(); else { var sc = document.createElement("script"); sc.src = document.querySelector('script[src*="daily.js"]').src.replace("daily.js", "world-lite.js"); sc.onload = land; document.head.appendChild(sc); go(); }
      cv.onclick = function (e) { if (busy || (drag && drag.moved)) return; var rc = cv.getBoundingClientRect(); pin = cv.mxP(e.clientX - rc.left, e.clientY - rc.top); drawMap(cv, pin); $("#lock").disabled = false; };
      $("#lock").onclick = function () { if (busy || !pin) return; var ans = [L.place[2], L.place[3]], d = km(pin, ans), p = Math.round(MAX[3] * Math.exp(-d / (STEEP ? (SAT ? 175 : 290) : SAT ? 650 : TUNE ? 1200 * (1.15 - 0.4 * H) : 1200))); /* in the steeper week 200 km off is about half marks (120 km on Saturday), as Matthew set it */ $("#lock").disabled = true; $("#lock").hidden = true; /* used: out of the way, so Sail on sits on the first screen */ cv.mxAns = ans; if (!NINE || !cv.mxRing || d > cv.mxRing.r * 2) cv.mxV = null; if (NINE) G.km = Math.round(d); drawMap(cv, pin, ans);
        var dir = ["north", "northeast", "east", "southeast", "south", "southwest", "west", "northwest"][Math.round(bearing(pin, ans) / 45) % 8], co = byName[L.place[1]];
        finishLeg(p, Math.round(d).toLocaleString("en-US") + " km off" + (d > 50 ? ": " + L.place[0] + " is to the " + dir + " of your pin." : ". Spot on.") + " It's in " + the(L.place[1] || L.place[0]) + (co ? ", " + co.cont : "") + ".");
        $("#say").insertAdjacentHTML("beforeend", ' <a href="https://en.wikipedia.org/w/index.php?search=' + encodeURIComponent(L.place[0] + (L.place[1] ? ", " + L.place[1] : "")) + '" target="_blank" rel="noopener">Read about ' + L.place[0] + "</a>"); };
    } else if (L.kind === "pair") {
      box.innerHTML = L.pair.map(function (c, i) { return '<button class="opt big" data-i="' + i + '"><b>' + c.name + "</b><span>" + c.cont + "</span></button>"; }).join("");
      box.onclick = function (e) { var bt = e.target.closest(".opt"); if (!bt || busy) return; var i = +bt.dataset.i, w = L.pair[0].area > L.pair[1].area ? 0 : 1, ok = i === w, q = L.pair[w].area / L.pair[1 - w].area;
        box.querySelectorAll(".opt").forEach(function (o, k) { o.disabled = true; o.classList.add(k === w ? "right" : k === i ? "wrong" : "other"); o.querySelector("span").textContent = Math.round(L.pair[k].area).toLocaleString("en-US") + (L.city ? " people" : " km²"); });
        finishLeg(ok ? MAX[0] : 0, (ok ? "Right: " : "No: ") + the(L.pair[w].name) + " is " + (q >= 1.995 ? q.toFixed(1) + " times" : Math.round((q - 1) * 100) + "%") + (L.city ? " bigger by people (urban areas, UN 2025)." : " bigger."), L.city ? [L.pair[0].cont, L.pair[1].cont] : [L.pair[0].name, L.pair[1].name]); box.onclick = null; };
    } else if (L.kind === "cross") {
      box.innerHTML = L.cross.opts.map(function (cc) { return '<button class="opt" data-cc="' + cc + '">' + byCC[cc].name + "</button>"; }).join("");
      box.onclick = function (e) { var bt = e.target.closest(".opt"); if (!bt || busy || bt.disabled) return; var ok = L.cross.links.indexOf(bt.dataset.cc) >= 0; bt.disabled = true;
        if (ok) { bt.classList.add("right"); box.querySelectorAll(".opt").forEach(function (o) { o.disabled = true; }); finishLeg(G.tries ? HALF : MAX[0], "Right: " + the(byCC[bt.dataset.cc].name) + " borders both.", [L.cross.a.name, byCC[bt.dataset.cc].name, L.cross.b.name]); box.onclick = null; }
        else if (!G.tries && !SAT) { bt.classList.add("wrong"); G.tries = 1; keep(); say(cap(the(byCC[bt.dataset.cc].name)) + " doesn't border both. One more try."); }
        else { bt.classList.add("wrong"); box.querySelectorAll(".opt").forEach(function (o) { o.disabled = true; if (L.cross.links.indexOf(o.dataset.cc) >= 0) o.classList.add("right"); }); finishLeg(0, "It was " + the(byCC[L.cross.links[0]].name) + ".", [L.cross.a.name, byCC[L.cross.links[0]].name, L.cross.b.name]); box.onclick = null; } };
    } else if (L.kind === "mark") {
      box.innerHTML = '<canvas id="pinmap" role="img" aria-label="A world map with one city marked"></canvas>' + L.opts.map(function (p, i) { return '<button class="opt" data-i="' + i + '">' + p[0] + ", " + p[1] + "</button>"; }).join("");
      var mcv = $("#pinmap"); mcv.mxMark = [L.at[2], L.at[3]];
      if (PLAN) { var mh = Math.min(140, (NINE ? 95 : 157) * mcv.clientHeight / Math.max(1, mcv.clientWidth)), ml = Math.max(-180, Math.min(NINE ? 72 : 0, L.at[3] - (NINE ? 54 : 90))), ma = Math.min(82, Math.max(mh - 58, L.at[2] + mh / 2)); mcv.mxV = { lon0: ml, lon1: ml + (NINE ? 108 : 180), lat0: ma, lat1: ma - mh }; } // half the world, around the mark: the whole of it gives a phone one pixel for 130 km
      var mgo = function () { drawMap(mcv); }, mland = function () { mgo(); if (window.MXS && MXS.chart) MXS.chart(mgo); };
      if (window.__WORLD) mland(); else { var ms = document.createElement("script"); ms.src = document.querySelector('script[src*="daily.js"]').src.replace("daily.js", "world-lite.js"); ms.onload = mland; document.head.appendChild(ms); mgo(); }
      box.onclick = function (e) { var bt = e.target.closest(".opt"); if (!bt || busy || bt.disabled) return; var p = L.opts[+bt.dataset.i], ok = p === L.at; bt.disabled = true;
        if (ok) { bt.classList.add("right"); box.querySelectorAll(".opt").forEach(function (o) { o.disabled = true; }); finishLeg(G.tries ? HALF : MAX[0], "Right: that's " + L.at[0] + "."); box.onclick = null; }
        else if (!G.tries && !SAT) { bt.classList.add("wrong"); G.tries = 1; keep(); say("Not " + p[0] + ". One more try."); }
        else { bt.classList.add("wrong"); box.querySelectorAll(".opt").forEach(function (o) { o.disabled = true; if (L.opts[+o.dataset.i] === L.at) o.classList.add("right"); }); finishLeg(0, "It was " + L.at[0] + ", " + L.at[1] + "."); box.onclick = null; } };
    } else if (L.kind === "deep") {
      box.innerHTML = (NINE ? '<p class="dvrule">Any right answer scores. The less known the country, the more: it goes by how often its Wikipedia page is read.</p>' : PLAN ? '<p class="dvrule">Any right answer scores. The smaller the country\'s biggest city, the more it scores; the ten smallest countries score halfway.</p>' : "") + '<input id="din" list="dlist" autocomplete="off" autocapitalize="words" spellcheck="false" enterkeyhint="done" aria-label="Type a country" placeholder="Type a country"><datalist id="dlist">' + D.C.map(function (c) { return "<option value=\"" + c[1] + "\">"; }).join("") + '</datalist><p id="dwhy" aria-live="polite"></p><button class="act" id="dgo">Answer</button>';
      var ask2 = function (t) { $("#dwhy").textContent = t; }; // asked again: said right under the box, where a phone's keyboard doesn't cover it
      var go2 = function () { if (busy) return; var c = findCountry($("#din").value); if (!c) { ask2(!$("#din").value.trim() ? "Type a country first." : PLAN ? "No country matches that. Check the spelling." : "Pick a country from the list."); return; }
        var two = PLAN && !/starts with/.test(L.ask) && (TWO[plain($("#din").value)] || []).filter(function (x) { return L.answers.indexOf(x) >= 0; })[0]; if (two) c = D.C.filter(function (x) { return x[0] === two; })[0];
        var k = L.answers.indexOf(c[0]);
        // No trick prompts: an answer that turns on a technicality, a dispute or the edge of a continent costs nothing (the reasons are in site.js)
        var why = k < 0 && PLAN && window.MXS && MXS.nearly ? MXS.nearly(L.ask, asCountry(c), function (t) { return fitsIn(L.ask, c, t); }, sized) : "";
        // the name typed starts with the letter asked for, but the games use another one (Swaziland, Korea): asked again too
        var let1 = /starts with ([A-Z])\.$/.exec(L.ask), in1 = /country in ([A-Za-z ]+?) that starts/.exec(L.ask), first = plain($("#din").value), letter = PLAN && k < 0 && let1 && first.charAt(0) === let1[1].toLowerCase() && (!in1 || c[5].indexOf(in1[1]) >= 0), other = letter && !!NOW[first];
        if (letter && !other && !why) why = "Here it goes by " + the(c[1]) + ".";
        if (other) why = "";
        if (why) { $("#din").value = ""; ask2(why + " Try another."); $("#din").focus({ preventScroll: true }); return; }
        ask2(""); $("#din").disabled = true; $("#dgo").hidden = true;
        // a second name in use today counts for its letter too (Congo, Burma ...), at the place its city gives it
        if (other) { var kk = L.answers.filter(function (x) { return NINE ? MXREAD.c[x] >= MXREAD.c[c[0]] : byCC[x].fame >= c[4]; }).length; finishLeg(Math.round((10 + 15 * kk / L.answers.length) * MAX[0] / 25), NOW[first] + " fits, by its other name."); return; }
        var odd = /exactly one land neighbour/.test(L.ask) && { CA: ": it also meets Denmark, on Hans Island", DK: ": it also meets Canada, on Hans Island", MA: ": it also meets Spain, at Ceuta and Melilla" }[c[0]] || "";
        if (k < 0) finishLeg(0, cap(the(c[1])) + " doesn't fit" + odd + ". The deepest was " + the(byCC[L.answers[L.answers.length - 1]].name) + ".");
        else if (half(L, c[0])) finishLeg(18, cap(the(c[1])) + " fits: one of the ten smallest countries, so halfway. The deepest was " + the(byCC[L.answers[L.answers.length - 1]].name) + ".");
        else { var p = Math.round((10 + 15 * (L.answers.length > 1 ? k / (L.answers.length - 1) : 1)) * MAX[0] / 25); var n = L.answers.length, low = ". The deepest was " + the(byCC[L.answers[n - 1]].name) + "."; finishLeg(p, cap(the(c[1])) + " fits, " + (k === n - 1 ? "and nothing goes deeper." : k === 0 ? (NINE ? "but it's the best known of the " : "but it's the most obvious of the ") + n + low : "deeper than " + k + " of the other " + (n - 1) + low)); } };
      $("#dgo").onclick = go2; $("#din").onkeydown = function (e) { if (e.key === "Enter") { e.preventDefault(); /* or the same key press lands on "See the voyage", which has just taken the focus, and the answer is never seen */ go2(); } };
    } else {
      box.innerHTML = L.ev.map(function (ev, i) { return '<button class="opt" data-i="' + i + '">' + ev[1] + "</button>"; }).join("");
      box.onclick = function (e) { var bt = e.target.closest(".opt"); if (!bt || busy) return; var i = +bt.dataset.i, w = L.ev[0][0] < L.ev[1][0] ? 0 : 1, ok = i === w;
        box.querySelectorAll(".opt").forEach(function (o, k) { o.disabled = true; o.classList.add(k === w ? "right" : k === i ? "wrong" : "other"); o.insertAdjacentHTML("beforeend", " <b>" + L.ev[k][0] + "</b>"); });
        var yrs = Math.abs(L.ev[0][0] - L.ev[1][0]), when = yrs === 0 ? " the same year" : " " + yrs + (yrs === 1 ? " year" : " years") + " earlier";
        finishLeg(ok ? MAX[0] : 0, (ok ? "Right: " : "No: ") + L.ev[w][1] + " came first, in " + L.ev[w][0] + "," + when + "."); box.onclick = null; };
    }
  }
  // after Sail on, the new question comes into view at the top (scorecard 6: it stayed below the fold on a phone)
  $("#next").onclick = function () { G.at = G.pts.length; keep(); show(); var k = $("#kind"); if (k && k.scrollIntoView && k.getBoundingClientRect().top < 0) k.scrollIntoView({ block: "start" }); };

  // ---------- the finish ----------
  function shareText() { var res = save.results[N], off3 = res.km != null ? Math.round(res.km).toLocaleString("en-US") + " km" : ""; return "Mapelago Daily Voyage No. " + N + " \u{1F422} " + res.score + " of 100\n" + res.pts.map(function (p, i) { return mark(share(p, i)); }).join("") + "\n" + (NINE ? (off3 ? off3 + " from " + LEGS[3].place[0] : "To " + LEGS[3].place[0]) + " \u00B7 " + res.pts.slice(0, 3).filter(function (p) { return p > 0; }).length + " of 3 clues won" : LEGS.map(function (l, i) { return l.name + " " + mark(res.pts[i] || 0); }).join(" · ")) + "\nFour stops, one voyage. mapelago.com/daily.html"; }
  function done() {
    if (!save.results[N]) { book(G); delete save.game; store(); ping("done"); }
    // one streak with the retired Voyage's days in it (site.js counts them for the Daily Voyage)
    var res = save.results[N], mine = window.MXS && MXS.info ? MXS.info().filter(function (x) { return x.game.id === "daily"; })[0] : null, st = mine || (window.MXS ? MXS.streak(save.results, N) : { cur: 1, best: 1 });
    G.pts = res.pts.slice(0, 4); $("#play").hidden = true; $("#done").hidden = false; chart(); // a finished day opened again shows its marks on the route
    $("#big").textContent = res.score; $("#grid").textContent = res.pts.map(function (p, i) { return mark(share(p, i)); }).join(" "); var gk = $("#gridKey"); if (!gk) { gk = document.createElement("p"); gk.id = "gridKey"; gk.className = "note"; $("#grid").insertAdjacentElement("afterend", gk); } gk.textContent = NINE ? "\u2693 nearly all of a stop's points \u00B7 \u{1F9ED} a third or more \u00B7 \u{1F30A} less" : "\u2693 20 to 25 points \u00B7 \u{1F9ED} 8 to 19 \u00B7 \u{1F30A} under 8";
    if (inked()) { $("#grid").innerHTML = res.pts.map(function (p, i) { return badge(share(p, i), 33); }).join(""); gk.innerHTML = badge(20, 15) + (NINE ? " nearly all of a stop's points \u00B7 " : " 20 to 25 points \u00B7 ") + badge(8, 15) + (NINE ? " a third or more \u00B7 " : " 8 to 19 \u00B7 ") + badge(0, 15) + (NINE ? " less" : " under 8"); } // the strip's own marks (0.15.92)
    $("#legs").innerHTML = res.pts.map(function (p, i) { return '<li style="--p:' + Math.round(p / MAX[i] * 100) + '%">' + LEGS[i].name + ": " + p + " of " + MAX[i] + "</li>"; }).join("");
    $("#shareText").textContent = shareText();
    var best = Math.max.apply(null, Object.keys(save.results).map(function (k) { return save.results[k].score; })), y = save.results[N - 1];
    $("#streak").textContent = "Daily Voyage streak: " + st.cur + (st.cur === 1 ? " day" : " days") + ". Your best: " + best + "." + (y ? (res.score > y.score ? " Beat yesterday's " + y.score + "." : " Yesterday: " + y.score + ".") : "") + (window.MXS && MXS.untilNext ? " Next voyage in " + MXS.untilNext() + "." : "");
  }
  $("#imgBtn").onclick = function () { if (window.MXS && MXS.shareCard) MXS.shareCard(); };
  $("#shareBtn").onclick = function () { var t = shareText(); if (navigator.clipboard) navigator.clipboard.writeText(t).then(function () { say("Copied."); $("#shareBtn").textContent = "Copied"; }, function () {}); };
  // visit counting: a start and a finish each load a tiny counted page (mapelago.com only; see analytics.js)
  function ping(what) { if (location.hostname !== "mapelago.com" && location.hostname !== "www.mapelago.com") return; var f = document.createElement("iframe"); f.hidden = true; f.src = "daily-" + what + ".html"; document.body.appendChild(f); }
  if (!save.results[N] && !G.pts.length) { var started = false; document.addEventListener("click", function () { if (!started) { started = true; ping("start"); } }, { once: true, capture: true }); }
  $("#num").textContent = "No. " + N + (W.word ? " · " + W.day + " · " + W.word : "");
  if (SAT) { var ld = document.querySelector(".lede"); if (ld) ld.textContent = "Saturday's voyage is the hardest: one try at each choice" + (STEEP ? "." : ", a stricter pin."); }
  if (NINE) { var l9 = document.querySelector(".lede"); if (l9) l9.textContent = "Today's voyage is to " + LEGS[3].place[0] + (LEGS[3].place[1] ? ", " + LEGS[3].place[1] : "") + ". Each of the first three stops you get right narrows the search for it on the last map." + (SAT ? " It's Saturday: one try at each." : ""); }
  show();
  // the map of the last stop (and of the reveals) is fetched while the first stop is on screen, so the pin never waits for it
  if (STEEP && !save.results[N]) setTimeout(function () { if (window.__WORLD || document.querySelector('script[src*="world-lite.js"]')) return; var wl = document.createElement("script"); wl.async = true; wl.src = document.querySelector('script[src*="daily.js"]').src.replace("daily.js", "world-lite.js"); document.head.appendChild(wl); }, 1200);
  if (window.MXS && MXS.newDay) MXS.newDay(function () { return !save.results[N] && G.pts.length > 0; });
  // kept for offline play like the other games, once the page itself has loaded and the map file is in (its share of a slow line first)
  if (location.protocol !== "file:" && "serviceWorker" in navigator) window.addEventListener("load", function () { var n = 0, t = setInterval(function () { if (!window.__WORLD && !save.results[N] && ++n < 20) return; clearInterval(t); navigator.serviceWorker.register("sw.js").catch(function () {}); }, 500); });
  if (LOCAL) window.__dv = { N: N, search: search, around: around, km: km, LEGS: LEGS, find: findCountry, plan: PLAN, G: function () { return G; }, total: total, save: function () { return save; } };
})();
