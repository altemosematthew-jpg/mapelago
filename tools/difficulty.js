#!/usr/bin/env node
// How hard each day of the steeper week is, measured on the site itself: node tools/difficulty.js [weeks]   (default 12)
// It opens every game for the weeks from MXS.steep on and prints, by weekday, the figures behind review/difficulty.md.
// A "typical player" is a stated guess, not data: he or she can place or name 90%, 60% or 30% of countries by three tiers
// of how well known they are (Atlas's MxK1 and MxK2). It says whether a week climbs, not what real players will score.
// Needs Playwright, like the tests (cd tests && npm install).
process.env.TZ = "UTC";
const fs = require("fs"), path = require("path"), R = path.join(__dirname, ".."), WEEKS = +process.argv[2] || 12;
const { chromium } = require(require.resolve("playwright", { paths: [path.join(R, "tests"), "/opt/npm-tools"] })), start = require("../tests/server.js");
const read = (f) => fs.readFileSync(path.join(R, f), "utf8"), DAY = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const STEEP = +/var STEEP = (\d+);/.exec(read("site.js"))[1], mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
global.window = {}; (0, eval)(read("daily-data.js")); (0, eval)(read("bigger-data.js")); (0, eval)(read("daily-plan.js"));
const D = window.DV, P = window.DVPLAN, CITY = window.BQ_DATA.city, atlas = read("fathoms.html"), tool = read("tools/daily-plan-build.js");
const tier = (n) => new Set(new RegExp(n + '=new Set\\("([A-Z ]+)"').exec(atlas)[1].split(" ")), K1 = tier("MxK1"), K2 = tier("MxK2"), known = (c) => (K1.has(c) ? 0.9 : K2.has(c) ? 0.6 : 0.3);
const setOf = (n) => new Set((0, eval)(new RegExp("const " + n + " = new Set\\((\\[[^\\]]+\\])").exec(tool)[1])), SURE = setOf("SURE"), ROUGHLY = setOf("ROUGHLY");
const ALL = D.C.concat(P.C), by = {}; ALL.forEach((c) => { by[c[0]] = c; }); const ccOf = (n) => { const a = { Turkey: "TR", "Türkiye": "TR", "Czech Republic": "CZ", "Switzerland / Italy": "CH" }[n]; if (a) return a; const c = ALL.find((x) => x[1] === n) || ALL.find((x) => n.startsWith(x[1])); return c ? c[0] : null; };
const adj = {}; D.E.forEach(([a, b]) => { (adj[a] = adj[a] || []).push(b); (adj[b] = adj[b] || []).push(a); });
// ---------- the Daily Voyage: expected points at each stop ----------
function voyage(r, t) {
  const sat = t % 7 === 5, p = D.P[r[0]], c = ccOf(p[1]), a = SURE.has(p[0]), b = ROUGHLY.has(p[0]), k = a ? 0.95 : Math.max(b ? 0.85 : 0, c ? known(c) : 0.45), own = a ? 0.8 : b ? 0.5 : 0.2, err = Math.max(60, 0.36 * Math.sqrt(c ? by[c][3] : 2e4)), pt = (d) => Math.exp(-d / (sat ? 175 : 290));
  const pin = 25 * (k * (own * pt(90) + (1 - own) * pt(err)) + (1 - k) * pt(1800));
  const v = t % 2 === 0 ? (n) => CITY.find((x) => x[0] === n)[2] : (x) => by[x][3], q = Math.max(v(r[1]), v(r[2])) / Math.min(v(r[1]), v(r[2])), pair = 25 * (0.5 + 0.5 * Math.min(1, q - 1));
  const two = (kn) => kn * 25 + (1 - kn) * (sat ? 25 / 4 : 25 / 4 + 0.25 * 12), links = adj[r[3]].filter((x) => adj[r[4]].includes(x)), cross = two(Math.min(known(r[3]), known(r[4])) * 0.6 + Math.max(...links.map(known)) * 0.3);
  let last; if (t % 3 === 2) { const m = ccOf(D.P[r[5]][1]); last = two((m ? known(m) : 0.4) * 0.75); } else if (t % 3 === 1) last = 25 * (0.5 + 0.5 * Math.min(1, Math.abs(D.F[r[5]][0] - D.F[r[6]][0]) / 60));
  else { const s = P.Q[r[5]][1].split(" ").reduce((x, y) => x + { 0.9: 0.6, 0.6: 0.3, 0.3: 0.1 }[known(y)], 0); last = (1 - Math.exp(-0.9 * s)) * (10 + 15 * 0.45); }
  return [pin, pair, cross, last];
}
(async () => {
  const srv = await start(), b = await chromium.launch(), rows = {}, put = (name, w, v) => { ((rows[name] = rows[name] || DAY.map(() => []))[w]).push(v); };
  P.S.slice(0, WEEKS * 7).forEach((r, t) => { const v = voyage(r, t); ["Daily Voyage: Bigger, of 25", "Daily Voyage: Crossing, of 25", "Daily Voyage: the stop that changes, of 25", "Daily Voyage: Pin, the last stop, of 25"].forEach((n, i) => put(n, t % 7, v[(i + 1) % 4])); put("Daily Voyage: days on which the last stop is the hardest, %", t % 7, v[0] <= Math.min(v[1], v[2], v[3]) ? 100 : 0); put("Daily Voyage: total, of 100", t % 7, v.reduce((x, y) => x + y)); });
  const page = async (f, hook) => { const c = await b.newContext(); await c.addInitScript(() => { window.__mxStay = 1; try { localStorage.setItem("dailycity:ballast:v1", '{"tut":1}'); } catch (e) {} }); const p = await c.newPage(); await p.route(/analytics|woff/, (r) => r.abort()); return { c, p, go: async (n) => { await p.goto(srv.url + f + "?d=" + n + "#day-" + n, { waitUntil: "domcontentloaded" }); await p.waitForFunction((h) => !!window[h], hook); } }; };
  const days = [...Array(WEEKS * 7).keys()].map((i) => STEEP + i), half = (k) => days.filter((_, i) => i % 2 === k);
  ["Atlas: prompts of seven a typical player can answer", "Atlas: the same for its first two and last two", "Crossings: par", "Crossings: how well known the route's countries are, %", "Mystery country: area, thousand km²", "Mystery country: how well known, %", "Mystery city: its difficulty rating in the list", "Ballast: levels 1 to 8 a plain test bot clears, %"].forEach((n) => { rows[n] = DAY.map(() => []); });
  // the games side by side, each on two pages, or it takes four minutes
  await Promise.all([0, 1].map(async (k) => {
  const x = await page("fathoms.html", "__fath"); for (const n of half(k)) { await x.go(n); const v = await x.p.evaluate(() => __fath.S().prompts.map((q) => [q.ez, q.answers.length])); put("Atlas: prompts of seven a typical player can answer", (n - STEEP) % 7, v.reduce((s, q) => s + 1 - Math.exp(-q[0]), 0)); put("Atlas: the same for its first two and last two", (n - STEEP) % 7, v.slice(0, 2).concat(v.slice(-2)).reduce((s, q) => s + 1 - Math.exp(-q[0]), 0)); } await x.c.close();
  }).concat((async () => {
  const x = await page("crossings.html", "__cross"); await x.go(STEEP);
  for (const n of days) { const v = await x.p.evaluate((n) => { const d = __cross.daily(n), X = __cross, r = []; let at = d.from; while (at !== d.to) { r.push(X.name(at)); at = X.C.map((_, i) => i).find((i) => X.dist[at][i] === 1 && X.dist[i][d.to] === X.dist[at][d.to] - 1); } r.push(X.name(d.to)); return [r.length - 2, r]; }, n); put("Crossings: par", (n - STEEP) % 7, v[0]); put("Crossings: how well known the route's countries are, %", (n - STEEP) % 7, 100 * mean(v[1].map((nm) => { const c = ccOf(nm); return c ? known(c) : 0.45; }))); } await x.c.close();
  })(), [0, 1].map(async (k) => {
  const x = await page("country.html", "__lf"); for (const n of half(k)) { await x.go(n); const cid = await x.p.evaluate(() => __lf.P.cid), c = ALL.find((y) => y[2] === cid); if (c) { put("Mystery country: area, thousand km²", (n - STEEP) % 7, c[3] / 1000); put("Mystery country: how well known, %", (n - STEEP) % 7, 100 * known(c[0])); } } await x.c.close();
  }), [0, 1].map(async (k) => {
  const x = await page("city.html", "__lf"); for (const n of half(k)) { await x.go(n); const v = await x.p.evaluate(() => __lf.P.d); if (typeof v === "number") put("Mystery city: its difficulty rating in the list", (n - STEEP) % 7, v); } await x.c.close();
  }), [0, 1].map(async (k) => {
  // Ballast: the tests' plain bot (each piece laid flat, dropped in the middle or to alternate sides) on levels 1 to 8
  const x = await page("ballast.html", "__ballast"); await x.go(STEEP);
  for (const n of half(k).filter((n) => n < STEEP + Math.min(WEEKS, 6) * 7)) { const v = await x.p.evaluate((n) => { const B = __ballast; let won = 0, tries = 0; for (let l = 1; l <= 8; l++) for (const f of [() => 0, (i) => (i % 2 ? 18 : -18)]) { tries++; const lv = B.dailyLevel(n, l); B.start(lv); for (let i = 0; i < lv.list.length && B.state() === "aim"; i++) { B.flat(); B.move(f(i)); B.drop(); B.settle(); if (B.asked()) B.answer(B.asked()); } if (B.S().cleared) won++; } return 100 * won / tries; }, n); put("Ballast: levels 1 to 8 a plain test bot clears, %", (n - STEEP) % 7, v); } await x.c.close();
  })));
  await b.close(); srv.close();
  const last = P.S.filter((r, t) => { const v = voyage(r, t); return v[0] <= Math.min(v[1], v[2], v[3]); }).length;
  console.log(`| Nos. ${STEEP} to ${STEEP + WEEKS * 7 - 1}, average by weekday | ${DAY.join(" | ")} |\n|---|${DAY.map(() => "---|").join("")}`);
  Object.keys(rows).forEach((k) => console.log(`| ${k} | ${rows[k].map((v) => (v.length ? (mean(v) >= 100 ? Math.round(mean(v)).toLocaleString("en-US") : mean(v).toFixed(/par|rating|of 25|seven|same/.test(k) ? 1 : 0)) : "-")).join(" | ")} |`));
  console.log(`\nThe last stop is the Daily Voyage's hardest on ${last} of the plan's ${P.S.length} days. The Ballast row covers Nos. ${STEEP} to ${STEEP + Math.min(WEEKS, 6) * 7 - 1}.`);
})();
