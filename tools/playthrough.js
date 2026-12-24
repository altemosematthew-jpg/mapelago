#!/usr/bin/env node
// Plays a Monday, a Wednesday and a Saturday of every game on its real page and prints score, guesses and time:
//   node tools/playthrough.js [45,47,50] [players] [game]        (nine players by default; about three minutes; review/playthrough.md)
// The players are modelled, not real people. What they know and how long they think is a stated guess, written out below and
// under the tables; what the game answers, scores and makes them wait for is read from the page. Needs Playwright, like the tests.
process.env.TZ = "UTC";
const fs = require("fs"), path = require("path"), R = path.join(__dirname, "..");
const { chromium } = require(require.resolve("playwright", { paths: [path.join(R, "tests"), "/opt/npm-tools"] })), start = require("../tests/server.js");
const DAYS = (process.argv[2] || "45,47,50").split(",").map(Number), PLAYERS = +process.argv[3] || 9, ONLY = process.argv[4] || "";
const read = (f) => fs.readFileSync(path.join(R, f), "utf8");
global.window = {}; (0, eval)(read("daily-data.js")); (0, eval)(read("daily-plan.js"));
const D = window.DV, P = window.DVPLAN, atlas = read("fathoms.html"), plan = read("tools/daily-plan-build.js");

// ---------- the players ----------
// A player knows a country (can find it on a map, name its neighbours and tell its outline) or doesn't: 90%, 60% or 30% likely
// by Atlas's three tiers of how well known it is. One draw for each player and country, the same in every game and on every day.
const tier = (n) => new Set(new RegExp(n + '=new Set\\("([A-Z ]+)"').exec(atlas)[1].split(" ")), K1 = tier("MxK1"), K2 = tier("MxK2");
const setOf = (n) => new Set((0, eval)(new RegExp("const " + n + " = new Set\\((\\[[^\\]]+\\])").exec(plan)[1])), SURE = setOf("SURE"), ROUGHLY = setOf("ROUGHLY");
const hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; };
const chance = (cc) => (K1.has(cc) ? 0.9 : K2.has(cc) ? 0.6 : 0.3), draw = (who, cc) => hash("player " + who + " knows " + cc), knows = (who, cc) => draw(who, cc) < chance(cc);
// A known country that fits a prompt comes to mind only some of the time: Atlas's own estimate, the one tools/difficulty.js uses
// (0.6, 0.3 and 0.1 by tier, times how easy it is to tell that a country fits such a prompt)
const recall = (cc) => (K1.has(cc) ? 0.6 : K2.has(cc) ? 0.3 : 0.1), comes = (who, cc, ease, r) => knows(who, cc) && r() < (1 - Math.exp(-ease * recall(cc))) / chance(cc);
// seconds to do each thing, the reading of it included; the game's own waits are measured and added
const TAKES = { pick: 7, type: 11, pin: 11, read: 3, pass: 4, hint: 2, slide: 0.7, drop: 4, name: 3 };
const ALL = D.C.concat(P.C), by = {}; ALL.forEach((c) => { by[c[0]] = c; });
const dice = (seed) => { let a = Math.floor(hash(seed) * 4294967296) || 1; const r = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; r.norm = () => Math.sqrt(-2 * Math.log(r() + 1e-9)) * Math.cos(6.2832 * r()); r.one = (l) => l[Math.floor(r() * l.length)]; return r; };
const rad = Math.PI / 180, go = ([lon, lat], brg, km) => { const d = km / 6371, a = lat * rad, l = lon * rad, b = brg * rad, y = Math.asin(Math.sin(a) * Math.cos(d) + Math.cos(a) * Math.sin(d) * Math.cos(b)), x = l + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(a), Math.cos(d) - Math.sin(a) * Math.sin(y)); return [((x / rad + 540) % 360) - 180, y / rad]; };
const km = ([a, b], [c, d]) => 12742 * Math.asin(Math.sqrt(Math.sin((d - b) * rad / 2) ** 2 + Math.cos(b * rad) * Math.cos(d * rad) * Math.sin((c - a) * rad / 2) ** 2));
const WIND = { north: 0, northeast: 45, east: 90, southeast: 135, south: 180, southwest: 225, west: 270, northwest: 315 };

// ---------- the games ----------
// Each plays one day on its page, as a player does, and returns { score, guesses, secs, own } (own: the game's own waits)
const GAMES = {
  "Daily Voyage": { file: "daily.html", hook: "__dv", max: 100, unit: "answers", async play(p, who, n, r, T) {
    let guesses = 0;
    for (let s = 0; s < 4; s++) {
      const L = await p.evaluate(() => { const l = __dv.LEGS[__dv.G().at]; return { kind: l.kind, place: l.place, size: l.pair && l.pair.map((c) => c.area), ends: l.cross && [l.cross.a.cc, l.cross.b.cc], links: l.cross && l.cross.links, opts: l.cross ? l.cross.opts : l.opts, at: l.at, answers: l.answers, years: l.ev && l.ev.map((e) => e[0]) }; });
      const ccOf = (name) => (ALL.find((c) => c[1] === name) || ALL.find((c) => String(name).startsWith(c[1])) || [""])[0], tap = (sel) => p.evaluate((sel) => { const e = document.querySelector(sel); e.click(); }, sel);
      if (L.kind === "pin") { // a famous city is found more often than its country; a known one is placed 90 km off, or by guessing where in the country it lies
        const c = ccOf(L.place[1]), a = SURE.has(L.place[0]), b = ROUGHLY.has(L.place[0]), k = draw(who, c) < Math.max(a ? 0.95 : b ? 0.85 : 0, chance(c)), own = r() < (a ? 0.8 : b ? 0.5 : 0.2);
        const off = (k ? (own ? 90 : Math.max(60, 0.36 * Math.sqrt(by[c] ? by[c][3] : 2e4))) : 1800) * Math.exp(0.5 * r.norm()), at = go([L.place[3], L.place[2]], r() * 360, off);
        for (let z = 0; z < 4; z++) { await p.evaluate(([lon, lat]) => { const cv = document.querySelector("#pinmap"), V = cv.mxV || { lon0: -180, lon1: 180, lat0: 82, lat1: -58 }, q = cv.getBoundingClientRect(); cv.dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: q.left + (lon - V.lon0) / (V.lon1 - V.lon0) * q.width, clientY: q.top + (V.lat0 - Math.max(-57.9, Math.min(81.9, lat))) / (V.lat0 - V.lat1) * q.height })); }, at); if (z < 3) await tap("#zin"); }
        await tap("#lock"); T.pin++; guesses++;
      } else if (L.kind === "pair") { const q = Math.max(...L.size) / Math.min(...L.size), right = r() < 0.5 + 0.5 * Math.min(1, q - 1), big = L.size[0] > L.size[1] ? 0 : 1; await tap(`.opt[data-i="${right ? big : 1 - big}"]`); T.pick++; guesses++; }
      else if (L.kind === "first") { const g = Math.abs(L.years[0] - L.years[1]), right = r() < 0.5 + 0.5 * Math.min(1, g / 60), w = L.years[0] < L.years[1] ? 0 : 1; await tap(`.opt[data-i="${right ? w : 1 - w}"]`); T.pick++; guesses++; }
      else if (L.kind === "cross" || L.kind === "mark") { // known countries are picked or ruled out; the rest is a guess, with the second try where the day gives one
        const cross = L.kind === "cross", cc = cross ? L.opts : L.opts.map((o) => ccOf(o[1])), good = cc.map((c, i) => (cross ? L.links.includes(c) : L.opts[i][0] === L.at[0])), end = !cross || L.ends.some((c) => knows(who, c)), left = new Set(cc.map((_, i) => i));
        cc.forEach((c, i) => { if (!good[i] && end && knows(who, c)) left.delete(i); });
        while (await p.evaluate(() => document.querySelector("#next").hidden)) { const sure = [...left].find((i) => good[i] && end && knows(who, cc[i])), i = sure != null ? sure : r.one([...left]); left.delete(i); await tap(cross ? `.opt[data-cc="${cc[i]}"]` : `.opt[data-i="${i}"]`); T.pick++; guesses++; }
      } else { // the naming stop: of the right answers that come to mind, one of middling depth; with none, a wrong one
        const mine = L.answers.filter((c) => comes(who, c, 0.9, r)), c = mine.length ? mine[Math.floor(mine.length / 2)] : ALL.map((x) => x[0]).find((x) => knows(who, x) && !L.answers.includes(x)); await p.evaluate((t) => { document.querySelector("#din").value = t; document.querySelector("#dgo").click(); }, by[c][1]); T.type++; guesses++;
        if (await p.evaluate(() => document.querySelector("#next").hidden)) { await p.evaluate((t) => { document.querySelector("#din").value = t; document.querySelector("#dgo").click(); }, "Brazil"); T.type++; guesses++; } }
      T.read++; await p.wait(() => !document.querySelector("#next").hidden); await tap("#next");
    }
    return { score: await p.evaluate((n) => __dv.save().results[n].score, n), guesses };
  } },
  "Crossings": { file: "crossings.html", hook: "__cross", max: 1000, unit: "guesses", async play(p, who, n, r, T) {
    // from the end reached so far, the known neighbour nearest the far side (one time in six another one); with none left, a hint
    const X = await p.evaluate(() => ({ cc: __cross.C.map((c) => c[0]), dist: __cross.dist, P: __cross.P() })), near = (i) => X.cc.map((_, k) => k).filter((k) => X.dist[i][k] === 1), tried = new Set([X.P.from]); let guesses = 0, at = X.P.from;
    for (let k = 0; k < 30; k++) {
      const open = near(at).filter((i) => !tried.has(i) && i !== X.P.to && knows(who, X.cc[i]) && X.dist[i][X.P.to] <= X.dist[at][X.P.to]).sort((a, b) => X.dist[a][X.P.to] - X.dist[b][X.P.to] || by[X.cc[b]][4] - by[X.cc[a]][4]);
      if (open.length) { const i = open.length > 1 && r() < 1 / 6 ? open[1] : open[0]; tried.add(i); await p.evaluate((i) => { const e = document.querySelector("#cin"); e.value = __cross.name(i); e.dispatchEvent(new Event("input")); document.querySelector("#cgo").click(); }, i); guesses++; T.type++; }
      else { await p.evaluate(() => document.querySelector("#hintBtn").click()); T.hint++; }
      T.read++; const g = await p.evaluate(() => ({ over: __cross.G().over, on: __cross.G().steps.filter((s) => __cross.heat(s.i) === 0).map((s) => s.i) })); g.on.forEach((i) => tried.add(i)); if (g.over) break;
      let now = X.P.from, more = true; while (more) { const nx = g.on.find((i) => X.dist[now][i] === 1 && X.dist[i][X.P.to] < X.dist[now][X.P.to]); if (nx == null) more = false; else now = nx; } at = now;
    }
    return { score: await p.evaluate((n) => { const v = JSON.parse(localStorage.getItem("dailycity:crossings:v1")).results[n]; return v && v.won === false ? 0 : v.score; }, n), guesses, hints: T.hint };
  } },
  "Mystery city, Quick": { file: "city.html", hook: "__lf", max: 1000, unit: "pins", store: { "dailycity:mode": "quick" }, play: (p, who, n, r, T) => mystery(p, who, r, T, false, false) },
  "Mystery country, Quick": { file: "country.html", hook: "__lf", max: 1000, unit: "pins", store: { "dailycity:country:mode": "quick" }, play: (p, who, n, r, T) => mystery(p, who, r, T, true, false) },
  "Mystery city, Tiles": { file: "city.html", hook: "__lf", max: 1000, unit: "pins", store: { "dailycity:mode": "tiles" }, play: (p, who, n, r, T) => mystery(p, who, r, T, false, true) },
  "Mystery country, Tiles": { file: "country.html", hook: "__lf", max: 1000, unit: "pins", store: { "dailycity:country:mode": "tiles" }, play: (p, who, n, r, T) => mystery(p, who, r, T, true, true) },
  "Atlas": { file: "fathoms.html", hook: "__fath", max: 7000, unit: "answers", async play(p, who, n, r, T) {
    let guesses = 0; // of the right answers that come to mind, the deepest two times in three (the day's rule is on the page), else any of them; with none, a pass
    for (let i = 0; i < 7; i++) {
      const { q, ez } = await p.evaluate((i) => { const P = __fath.S().prompts[i]; return { q: P.answers.map((c) => [c, __fath.name(i, c), __fath.depth(i, c)]), ez: P.ez }; }, i), ease = ez / q.reduce((s, a) => s + recall(a[0]), 0);
      const mine = q.filter((a) => comes(who, a[0], ease, r)).sort((a, b) => b[2] - a[2]), pick = mine[r() < 2 / 3 ? 0 : Math.floor(r() * mine.length)];
      if (mine.length) { await p.evaluate((t) => { const e = document.querySelector("#fin"); e.value = t; e.dispatchEvent(new Event("input", { bubbles: true })); document.querySelector("#fgo").click(); }, pick[1]); T.type++; guesses++; } else { await p.evaluate(() => document.querySelector("#fpass").click()); T.pass++; }
      T.read++; await p.wait(() => { const b = document.querySelector("#fnext"); return b && b.offsetParent !== null; }); await p.evaluate(() => document.querySelector("#fnext").click());
    }
    return { score: await p.evaluate(() => __fath.S().total), guesses };
  } },
  "Ballast": { file: "ballast.html", hook: "__ballast", max: 0, unit: "countries", store: { "dailycity:ballast:v1": '{"tut":1,"results":{},"levels":{}}' }, async play(p, who, n, r, T) {
    // each country laid flat over the middle of the deck, give or take 11 units (level 1's deck is 190 to 230 wide), turned round half the time;
    // named when the player knows it, guessed when the choice is down to two, else skipped
    const known = ALL.map((c) => c[0]).filter((c) => knows(who, c)); let steps = 0, drops = 0, names = 0;
    await p.evaluate(() => { if (!__ballast.run()) __ballast.startDaily(); });
    for (let load = 0; load < 60; load++) {
      const v = await p.evaluate(({ known, dice }) => { const B = __ballast, K = new Set(known); let k = 0, t = 0, d = 0, m = 0; const roll = () => dice[k++ % dice.length];
        const until = () => { while (!B.S().over && (B.state() === "fall" || B.state() === "wait" || B.state() === "cheer") && t < 60 * 600) { B.tick(2); t += 2; } };
        const tell = () => { const cc = B.asked(); if (!cc) return; m++; const o = [...document.querySelectorAll("#nameOpts .opt")].map((e) => e.dataset.cc).filter((c) => c === cc || !K.has(c)); if (K.has(cc)) B.answer(cc); else if (o.length === 2) B.answer(o[roll() < 0.5 ? 0 : 1]); else if (B.state() === "last") document.querySelector("#contBtn").click(); else document.querySelector("#skipName").click(); };
        while (B.state() === "aim") { B.flat(); if (roll() < 0.5) B.turn(12); const e = Math.sqrt(-2 * Math.log(roll() + 1e-9)) * Math.cos(6.2832 * roll()) * 11; B.aim(e); B.drop(); d++; until(); tell(); }
        return { t, d, m, state: B.state() }; }, { known, dice: Array.from({ length: 120 }, () => r()) });
      steps += v.t; drops += v.d; names += v.m; const over = () => p.evaluate((n) => { const s = JSON.parse(localStorage.getItem("dailycity:ballast:v1")); return s.results[n] || null; }, n);
      let res = null, w = 0; while (w < 5000 && !(res = await over()) && (await p.evaluate(() => __ballast.state())) !== "aim") { await p.clock.runFor(100); w += 100; } p.own += w; if (res) { T.drop += drops; T.name += names; p.own += steps / 60 * 1000; return { score: res.score, guesses: drops, level: res.lvl, named: res.named }; }
    }
    return { score: NaN, guesses: drops };
  } },
};
// Mystery. The first pin goes on a known country that fits the open clues, larger ones more often; a player who knows none that
// fits guesses among all those in the right quarter, continent and coast (what a map shows). After a miss the player goes the
// way and distance the game says, 12% out, and settles on a known country near there that fits the clues so far. With the
// outline open, a player who knows the country pins inside it.
let WORLD = null;
async function mystery(p, who, r, T, isCountry, tiles) {
  const ans = await p.evaluate(() => { const P = __lf.P; return { lat: P.lat, lon: P.lon, cid: P.cid }; }), home = WORLD.find((c) => c.cid === ans.cid), T0 = await p.evaluate(() => __lf.S().pins.length); let at = null, pins = T0, slides = 0;
  if (tiles) { const dir = ["left", "up", "right", "down"]; for (let i = 0; i < 160; i++) { const s = await p.evaluate((d) => { const a = __lf.S().swipes; __lf.move(d); const s = __lf.S(); return { moved: s.swipes > a, clues: document.querySelectorAll("#clues .clue").length, storm: s.storm, n: s.swipes }; }, dir[i % 4]); slides = s.n; if (s.clues >= 4 || s.storm) break; if (i % 8 === 7) await p.clock.runFor(200); } }
  for (let k = 0; k < 5; k++) {
    const clues = await p.evaluate(() => document.querySelectorAll("#clues .clue").length), lies = (c) => Math.sign(c.lat) === Math.sign(ans.lat) && Math.sign(c.lon) === Math.sign(ans.lon) && (clues < 2 || c.continent === home.continent) && (!isCountry || clues < 3 || (c.coast === "landlocked") === (home.coast === "landlocked")), fits = (c) => lies(c) && (clues < 4 || c.langs.some((l) => home.langs.includes(l)));
    const mine = WORLD.filter((c) => knows(who, c.cc) && fits(c));
    if (!at) { const from = mine.length ? mine : WORLD.filter(lies); let w = r() * from.reduce((s, c) => s + Math.sqrt(c.area), 0); const c = from.find((c) => (w -= Math.sqrt(c.area)) < 0) || from[0]; at = [c.lon, c.lat]; }
    else {
      const m = /([\d,]+) km off, head (\w+)/.exec(await p.evaluate(() => document.querySelector("#mapHint").textContent + " " + document.querySelector("#toast").textContent)), d = m ? +m[1].replace(/,/g, "") : 500, brg = m ? WIND[m[2]] : 0;
      let to = go(at, brg + 6 * r.norm(), d * Math.exp(0.12 * r.norm()));
      const close = mine.map((c) => [km(to, [c.lon, c.lat]), c]).filter(([x, c]) => x < 0.35 * d + 0.5 * Math.sqrt(c.area)).sort((a, b) => a[0] - b[0])[0];
      if (isCountry && close && d > 150) to = [close[1].lon, close[1].lat];
      else if (!isCountry && clues >= 5 && knows(who, home.cc)) { const c = [home.lon, home.lat], out = km(to, c), rr = 0.5 * Math.sqrt(home.area); if (out > rr) to = [c[0] + (to[0] - c[0]) * rr / out, c[1] + (to[1] - c[1]) * rr / out]; }
      at = to;
    }
    await p.evaluate((ll) => { const m = document.querySelector("#mapModal"); if (m.hidden) document.querySelector("#pinBtn").click(); __lf.confirmAt(ll); }, at); pins++; T.pin++; T.read++;
    const s = await p.evaluate(() => { const s = __lf.S(); return { done: s.done, score: s.score, won: s.won }; });
    if (s.done) { await p.wait(() => !document.querySelector("#endModal").hidden); T.slide += slides; return { score: s.score, guesses: pins, slides, won: s.won }; }
    await p.wait((k) => new RegExp("^Pin " + (k + 1) + " ").test(document.querySelector("#mapTitle").textContent), pins);
  }
  return { score: NaN, guesses: pins };
}

(async () => {
  const srv = await start(), b = await chromium.launch(), out = {}, wd = (n) => ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][(n + 5) % 7], errs = [];
  const open = async (g, n) => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); await ctx.addInitScript((s) => { window.__mxStay = 1; if (sessionStorage.__t) return; sessionStorage.__t = 1; for (const k in s) localStorage.setItem(k, s[k]); }, { "dailycity:coach": "1", "dailycity:v2": '{"games":{},"results":{},"seenHelp":true}', "dailycity:country:v1": '{"games":{},"results":{},"seenHelp":true}', "dailycity:crossings:v1": '{"results":{},"seenHelp":true}', ...(g.store || {}) });
    const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(g.file + " No. " + n + ": " + e.message)); await p.route(/analytics|woff/, (q) => q.abort()); await p.clock.install({ time: new Date(Date.UTC(2026, 10, 13 + n, 12)) });
    await p.goto(srv.url + g.file + "#day-" + n, { waitUntil: "load" }); await p.waitForFunction((h) => !!window[h], g.hook, { polling: 50 });
    await p.clock.pauseAt(new Date(Date.UTC(2026, 10, 13 + n, 12, 1))); await p.clock.runFor(600); p.own = 0; // from here time moves only when the player lets it, so a run repeats exactly
    p.wait = async (ready, arg) => { for (let t = 0; t < 8000; t += 100) { if (await p.evaluate(ready, arg)) return; await p.clock.runFor(100); p.own += 100; } throw new Error(g.file + " No. " + n + ": the page never got ready"); };
    return { ctx, p };
  };
  { const { ctx, p } = await open(GAMES["Mystery country, Quick"], DAYS[0]); WORLD = await p.evaluate(() => Object.values(MXA.byCid).map((c) => ({ cc: c.cc, cid: c.cid, lat: c.lat, lon: c.lon, area: c.area, continent: c.continent, coast: c.coast, langs: c.langs || [] }))); await ctx.close(); }
  const todo = []; for (const name of Object.keys(GAMES)) if (!ONLY || name.startsWith(ONLY)) for (const n of DAYS) for (let who = 1; who <= PLAYERS; who++) todo.push([name, n, who]);
  todo.sort((x, y) => (y[0] === "Ballast") - (x[0] === "Ballast")); // the longest first
  await Promise.all([1, 2, 3, 4].map(async () => { for (let t; (t = todo.shift()); ) {
    const [name, n, who] = t, g = GAMES[name], T = Object.fromEntries(Object.keys(TAKES).map((k) => [k, 0])), { ctx, p } = await open(g, n);
    try { const v = await g.play(p, who, n, dice(name + n + "/" + who), T); v.own = p.own / 1000; v.secs = v.own + Object.keys(TAKES).reduce((s, k) => s + T[k] * TAKES[k], 0); ((out[name] = out[name] || {})[n] = out[name][n] || []).push(v); } catch (e) { errs.push(name + " No. " + n + ", player " + who + ": " + e.message.split("\n")[0]); }
    await ctx.close();
  } }));
  await b.close(); srv.close();
  const mid = (l) => { const s = l.filter((v) => v === v).sort((x, y) => x - y); return s.length ? (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2 : NaN; }, f = (v) => Math.round(v).toLocaleString("en-US"), clock = (s) => Math.floor(Math.round(s) / 60) + ":" + String(Math.round(s) % 60).padStart(2, "0"), one = (v) => (Number.isInteger(v) ? String(v) : v.toFixed(1));
  const span = (l) => (l.length ? f(Math.min(...l)) + " to " + f(Math.max(...l)) : "-");
  console.log(`| Game | ${DAYS.map((n) => wd(n) + ", No. " + n + ": score | guesses | time").join(" | ")} |\n|---|${DAYS.map(() => "---|---|---|").join("")}`);
  for (const name of Object.keys(GAMES)) if (out[name]) console.log(`| ${name}${GAMES[name].max ? ", of " + f(GAMES[name].max) : ", points"} | ` + DAYS.map((n) => { const l = out[name][n] || [], s = l.map((v) => v.score); return `**${f(mid(s))}** (${span(s)}) | ${one(mid(l.map((v) => v.guesses)))} ${mid(l.map((v) => v.guesses)) === 1 ? GAMES[name].unit.replace(/s$/, "") : GAMES[name].unit}${name === "Crossings" ? ", " + l.filter((v) => v.hints).length + " of " + l.length + " took a hint" : name === "Ballast" ? ", " + one(mid(l.map((v) => v.level))) + " levels" : /Tiles/.test(name) ? ", " + one(mid(l.map((v) => v.slides))) + " slides" : ""} | ${clock(mid(l.map((v) => v.secs)))}`; }).join(" | ") + " |");
  console.log(`\n${PLAYERS} players a day. Seconds to do each thing: ${Object.entries(TAKES).map(([k, v]) => k + " " + v).join(", ")}.`);
  if (errs.length) { console.log("\nERRORS\n" + [...new Set(errs)].join("\n")); process.exit(1); }
})();
