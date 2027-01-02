// Mapelago browser tests. Run: cd tests && npm install && npx playwright install chromium && npm test
// They use the games' localhost-only test hooks (#day-N, window.__lf and friends), which do nothing on the live site.
process.env.TZ = "UTC"; // the tests count days in UTC, whatever the machine's own timezone (set before the browser starts)
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const start = require("./server.js");
const UPDATE = process.argv.includes("--update-golden");
const GOLDEN = path.join(__dirname, "golden.json");
const GAMES = { city: "city.html", country: "country.html", bigger: "bigger-city.html", biggercountry: "bigger-country.html", voyage: "voyage.html", fathoms: "fathoms.html", stamps: "stamps.html", crossings: "crossings.html", daily: "daily.html", ballast: "ballast.html" };
// every day before the steeper week (it starts at No. 52) is frozen, and a few after it
const DAYS = [...Array(51).keys()].map((i) => i + 1).concat([52, 53, 57, 60, 100, 200, 365]);
const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
const DESKTOP = { viewport: { width: 1280, height: 800 } };
let passed = 0; const failed = [];
function check(ok, name, detail) { if (ok) passed++; else { failed.push(name + (detail ? ` (${detail})` : "")); console.error("FAIL " + name); } } // said at once too: a crash later on would lose the list

// What "the puzzle" is for each game, read from its test hook.
const PUZZLE = {
  city: () => __lf.P.city,
  country: () => __lf.P.city,
  bigger: () => __big.S().pairs.map((p) => p.map((x) => x.name).join(" | ")),
  biggercountry: () => __big.S().pairs.map((p) => p.map((x) => x.name).join(" | ")),
  voyage: () => __voy.S().qs.map((q) => q.ask + " = " + q.options[q.answer]),
  fathoms: () => __fath.S().prompts.map((p) => p.ask + " = " + p.answers.join(",")),
  stamps: () => Object.entries(__stamp.S().q).map(([k, qs]) => k + ": " + qs.map((q) => q.ask + " = " + q.options[q.answer]).join(" / ")),
  daily: () => __dv.LEGS.map((l) => [l.kind, l.ask, l.place && l.place[0], l.pair && l.pair.map((c) => c.name).join(" | "), l.cross && l.cross.opts.join(), l.opts && l.opts.map((o) => o[0]).join(), l.answers && l.answers.join(), l.ev && l.ev.map((x) => x[0] + x[1]).join(" | ")]),
  ballast: () => { const n = +location.hash.slice(5); return [1, 2, 3, 4, 5, 6, 7, 8].map((l) => { const L = __ballast.dailyLevel(n, l); return [L.list.join(), L.deck, L.lineKm, L.swell, L.wind, L.spare]; }); },
  crossings: () => { const P = __cross.P(); return __cross.name(P.from) + " > " + __cross.name(P.to) + " par " + P.par; },
};

async function page(b, url, opts = {}) {
  const ctx = await b.newContext({ ...(opts.desktop ? DESKTOP : PHONE), ...(opts.ctx || {}) });
  if (opts.storage) await ctx.addInitScript((s) => { if (!sessionStorage.__t) { for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); sessionStorage.__t = 1; } }, opts.storage);
  const p = await ctx.newPage(); p.errs = [];
  p.on("pageerror", (e) => p.errs.push(e.message));
  // Script errors fail a test; a missing outside resource (no network in CI) does not.
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) p.errs.push(m.text()); });
  if (opts.clock) await p.clock.install({ time: opts.clock });
  await p.goto(url, { waitUntil: "domcontentloaded" }); await p.waitForTimeout(opts.wait || 500);
  return { ctx, p };
}

(async () => {
  const srv = await start(); const U = srv.url;
  const b = require("./stay.js")(await chromium.launch(), { stall: 240 });
  try {
    // 1. every page loads cleanly at phone and desktop size
    for (const f of ["city.html", "country.html", "bigger.html", "bigger-city.html", "bigger-country.html", "voyage.html", "fathoms.html", "stamps.html", "crossings.html", "history.html", "dead-reckoning.html", "ballast.html", "hints.html", "about/", "how-to-play/", "privacy/", "games/", "offline.html", "404.html"])
      for (const desktop of [false, true]) {
        const { ctx, p } = await page(b, U + f, { desktop, wait: 800 });
        check(!p.errs.length, `loads cleanly: /${f} ${desktop ? "desktop" : "phone"}`, p.errs.join("; "));
        await ctx.close();
      }

    // 1b. a release bumps the cache and every script address together, so returning players get it on their next visit
    {
      const sw = fs.readFileSync(path.join(__dirname, "../sw.js"), "utf8"), v = /const C = "mapelago-([^"]+)"/.exec(sw)[1];
      for (const f of ["index.html", "country.html", "bigger.html", "bigger-city.html", "bigger-country.html", "voyage.html", "fathoms.html", "stamps.html", "crossings.html", "history.html", "dead-reckoning.html", "ballast.html", "privacy/index.html", "shapes.js", "sw.js"]) {
        const s = fs.readFileSync(path.join(__dirname, "..", f), "utf8");
        const tags = [...s.matchAll(/["'](?:\.\.\/|\.\/|vendor\/)?(?:matter\.min|decomp\.min|ballast|ballast-data|site|chart|extras|shapes|world|copy|analytics|history|history-data)\.js(\?v=[^"']*)?["']/g)].map((m) => m[1] || "");
        check(tags.length > 0 && tags.every((t) => t === "?v=" + v), `script addresses carry the cache version ${v}: ${f}`, tags.join(" "));
      }
      check(fs.readFileSync(path.join(__dirname, "../CNAME"), "utf8").trim() === "mapelago.com", "CNAME still says mapelago.com");
    }

    // 1c. Ink & Lantern, the standard look: dark page, hand-set title, "Episode N", inked panels, rust main button,
    // and land on the maps with its shadow rim and hatching; another look turns all of it off
    {
      const { ctx, p } = await page(b, U + "crossings.html", { wait: 1500 });
      const k = await p.evaluate(() => ({ bg: getComputedStyle(document.body).backgroundColor, letters: document.querySelectorAll(".top .word .ink-l").length, num: document.querySelector("#num").textContent,
        frames: document.querySelectorAll(".ink-frame").length, sea: (() => { const c = document.querySelector("#map canvas.mx-sea"); if (!c || c.width < c.clientWidth) return null; const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data, n = { land: 0, sea: 0, shallows: 0, coast: 0 }; for (let i = 0; i < d.length; i += 4) { const [r, g, b] = [d[i], d[i + 1], d[i + 2]]; if (r < 70 && g < 60 && b < 50) n.coast++; else if (r > 150 && r - b > 50) n.land++; else if (g > r && g > 175) n.shallows++; else if (g >= r) n.sea++; } for (const k in n) n[k] = Math.round(n[k] / d.length * 4000) / 10; return n; })(), css: !!document.querySelector('link[href^="ink.css?v="]') }));
      check(k.css && k.bg === "rgb(16, 19, 22)" && k.letters >= 9 && /^No\. \d+/.test(k.num) && k.frames >= 2 && k.sea && k.sea.land > 5 && k.sea.sea > 1 && k.sea.shallows > 0.5 && k.sea.coast > 0.5, "ink: the standard look is Ink & Lantern (dark page, hand-set title, Episode N, inked panels, and since 0.15.92 the map as an inked sea chart: land, sea, shallows and a dark coast, in percent)", JSON.stringify(k));
      check(!p.errs.length, "ink: no errors", p.errs.join("; "));
      await ctx.close();
      const o = await page(b, U + "bigger-city.html#day-14", { storage: { "dailycity:look": "night" }, wait: 1200 });
      const n = await o.p.evaluate(() => ({ letters: document.querySelectorAll(".top .word .ink-l").length, frames: document.querySelectorAll(".ink-frame").length, num: document.querySelector("#num").textContent }));
      check(!n.letters && !n.frames && /^No\. \d+/.test(n.num), "ink: another look (Night watch) is left exactly as it was", JSON.stringify(n));
      await o.ctx.close();
    }

    // 1d. Bigger? (from No. 17): one game for cities and countries, one streak that keeps both old histories
    {
      const old = { "dailycity:bigger:v1": JSON.stringify({ results: { 12: { score: 7, picks: [] }, 13: { score: 8, picks: [] } } }), "dailycity:bigcountry:v1": JSON.stringify({ results: { 14: { score: 6, picks: [] }, 15: { score: 9, picks: [] }, 16: { score: 5, picks: [] } } }) };
      const { ctx, p } = await page(b, U + "bigger.html", { storage: old, clock: new Date("2026-11-30T12:00:00"), wait: 800 });
      const d = await p.evaluate(() => { const s = __big.S(); return { n: s.n, kinds: s.pairs.map((x) => x[0].t).join(""), r: s.pairs.map((x) => Math.max(x[0].pop, x[1].pop) / Math.min(x[0].pop, x[1].pop)), ask: document.querySelector("#ask").textContent }; });
      check(d.n === 17 && d.kinds === "citycountrycitycountrycitycountrycitycountrycitycountry" && d.r.every((x) => x >= 1.15) && d.r[0] > d.r[9] && d.ask === "Which city has more people?", "bigger?: No. 17 deals ten pairs, cities and countries in turn, closing up", JSON.stringify(d));
      for (let i = 0; i < 10; i++) { await p.click("#pick0"); await p.waitForTimeout(60); await p.click("#next"); await p.waitForTimeout(300); }
      const r = await p.evaluate(() => ({ save: JSON.parse(localStorage.getItem("dailycity:bigger:v1")).results, share: document.querySelector("#shareText").textContent, info: MXS.info().map((s) => [s.game.id, s.cur, s.played]) }));
      const big = r.info.find((x) => x[0] === "daily"); // a Daily Voyage stop from 0.15.78: its days count for the Daily Voyage
      check(r.save[17] && r.save[17].picks.length === 10 && r.save[17].bq === 1 && r.save[12] && /^Mapelago Bigger\? No\. 17 \u{1F422} \d+\/10\n[\u{1F3D9}\u{1F5FA}️⬜]+\nCity or country, which is bigger\? mapelago\.com\/bigger\.html#/u.test(r.share), "bigger?: the result is saved beside Bigger city?'s history, with its share line", r.share);
      check(big && big[1] === 6 && big[2] === 6 && !r.info.some((x) => x[0] === "bigcountry" || x[0] === "bigger"), "bigger?: both old games' days (Nos. 12 to 17 run on) count for the Daily Voyage streak (0.15.78)", JSON.stringify(r.info));
      const src = await p.evaluate(() => { const bad = []; for (let d = 17; d <= 60; d++) __big.deal(d).forEach((pr) => { const [x, y] = pr; if (x.t === "country" && ((MXAREA[x.cc] != null && MXAREA[x.cc] !== x.v) || (MXAREA[y.cc] != null && MXAREA[y.cc] !== y.v) || MXAclose({ area: x.v, szr: x.szr }, { area: y.v, szr: y.szr }))) bad.push(d + ":" + x.name + "/" + y.name); if (x.t === "city" && x.sub === y.sub) bad.push(d + ":" + x.name + "/" + y.name); }); return bad; });
      check(!src.length, "bigger?: Nos. 17 to 60 use the UN areas, never two cities of one country, never a pair too close to call", src.slice(0, 5).join(" "));
      check(!p.errs.length, "bigger?: no errors", p.errs.join("; "));
      await ctx.close();
      const pre = await page(b, U + "bigger.html#day-13", { wait: 600 });
      check(await pre.p.isVisible("#before") && !(await pre.p.isVisible("#play")) && (await pre.p.$$eval("#before a", (a) => a.map((x) => x.getAttribute("href")).join())) === "bigger-city.html,bigger-country.html", "bigger?: an archive day before No. 14 points to the two old games");
      await pre.ctx.close();
      const oldDay = await page(b, U + "bigger.html", { storage: { "dailycity:bigger:v1": JSON.stringify({ results: { 14: { score: 7, picks: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] } } }) }, clock: new Date("2026-11-27T12:00:00"), wait: 800 });
      const od = await oldDay.p.evaluate(() => ({ play: !document.querySelector("#play").hidden, done: !document.querySelector("#done").hidden, listed: MXS.info().find((x) => x.game.id === "daily").doneToday, streak: MXS.info().find((x) => x.game.id === "daily").cur }));
      check(od.play && !od.done && !od.listed && od.streak === 1, "bigger?: No. 14 is Bigger?; a round finished on the old page today counts for the (Daily Voyage) streak, and a stop does not mark the Daily Voyage done", JSON.stringify(od));
      await oldDay.ctx.close();
      const red = await page(b, U + "bigger-country.html", { clock: new Date("2026-11-30T12:00:00"), wait: 900 });
      check(/\/daily\.html$/.test(red.p.url()), "bigger?: the old pages send you to the Daily Voyage (0.15.79)", red.p.url());
      await red.ctx.close();
    }

    // 1e. Mystery: one game with a City and a Country switch, one streak that keeps both histories
    {
      const old = { "dailycity:v2": JSON.stringify({ results: { 12: { won: true, score: 700 } }, games: {} }), "dailycity:country:v1": JSON.stringify({ results: { 13: { won: true, score: 600 }, 14: { won: true, score: 650 } }, games: {} }) };
      for (const f of ["city.html", "country.html"]) {
        const { ctx, p } = await page(b, U + f, { storage: old, clock: new Date("2026-11-27T12:00:00"), wait: 900 });
        const m = await p.evaluate(() => ({ word: document.querySelector("#brandName").textContent.trim(), tabs: [...document.querySelectorAll(".mx-find a")].map((a) => a.textContent.replace(/[^A-Za-z]/g, "") + ">" + a.getAttribute("href") + (a.getAttribute("aria-current") ? "*" : "")).join(" "),
          info: MXS.info().map((s) => [s.game.id, s.game.name, s.cur, s.played]), today: [...document.querySelectorAll(".mx-today a b, .mx-today b")].map((x) => x.textContent).filter((t) => /Mystery/.test(t)) }));
        const my = m.info.find((x) => x[0] === "city");
        check(m.word === "Mystery" && m.tabs === (f === "city.html" ? "City>city.html* Country>country.html" : "City>city.html Country>country.html*"), `mystery: ${f} is Mystery with a City / Country switch`, JSON.stringify(m));
        check(my && my[1] === "Mystery" && my[2] === 3 && my[3] === 3 && !m.info.some((x) => x[0] === "country"), `mystery: ${f} shows one streak and stats from both modes (Nos. 12 to 14)`, JSON.stringify(m.info));
        check(!p.errs.length, `mystery: ${f} no errors`, p.errs.join("; "));
        await ctx.close();
      }
    }

    // 1f. Voyage retires on No. 17: its best question is a Daily Voyage stop, its days count for the Daily Voyage streak
    {
      const kinds = {};
      for (const d of [15, 16, 18, 19, 20]) { const t = await page(b, U + "daily.html?k=" + d + "#day-" + d, { wait: 300 }); kinds[d] = await t.p.evaluate(() => __dv.LEGS[3].kind); await t.ctx.close(); }
      check(JSON.stringify(kinds) === '{"15":"deep","16":"first","18":"deep","19":"first","20":"mark"}', "daily voyage: stop 4 keeps its rule to No. 16, then Fathoms, Logbook and Voyage's city at the mark in turn", JSON.stringify(kinds));
      const { ctx, p } = await page(b, U + "daily.html#day-20", { storage: { "dailycity:dailyvoyage:v1": JSON.stringify({ results: {}, game: { n: 20, at: 3, pts: [25, 25, 25], tries: 0 } }) }, wait: 900 });
      const m = await p.evaluate(() => { const L = __dv.LEGS[3]; return { ask: document.querySelector("#ask").textContent, n: document.querySelectorAll("#leg .opt").length, right: L.opts.indexOf(L.at), mark: !!document.querySelector("#pinmap").mxMark }; });
      await p.click(`#leg .opt[data-i="${m.right}"]`); await p.waitForTimeout(200);
      const after = await p.evaluate(() => __dv.G().pts);
      check(m.ask === "Which city is at the mark?" && m.n === 4 && m.mark && JSON.stringify(after) === "[25,25,25,25]", "daily voyage: the Voyage stop marks a city on the map, four choices, 25 for the right one first time", JSON.stringify([m, after]));
      check(!p.errs.length, "daily voyage: no errors", p.errs.join("; "));
      await ctx.close();
      const st = { "dailycity:voyage:v1": JSON.stringify({ results: { 14: { score: 300 }, 15: { score: 400 }, 16: { score: 500 } } }) };
      const red = await page(b, U + "voyage.html", { storage: st, clock: new Date("2026-11-30T12:00:00"), wait: 900 });
      const r = await red.p.evaluate(() => ({ url: location.pathname, info: MXS.info().map((s) => [s.game.id, s.cur, s.played]) }));
      check(r.url === "/daily.html" && !r.info.some((x) => x[0] === "voyage") && JSON.stringify(r.info.find((x) => x[0] === "daily")) === '["daily",3,3]', "voyage: from No. 17 it opens the Daily Voyage, and its days carry the streak there (Nos. 14 to 16, today still open)", JSON.stringify(r));
      await red.ctx.close();
      const old = await page(b, U + "voyage.html#day-14", { clock: new Date("2026-11-30T12:00:00"), wait: 900 });
      check(/voyage\.html$/.test(old.p.url().split("#")[0]) && (await old.p.evaluate(() => !!window.__voy)), "voyage: a link to an earlier number still opens Voyage");
      await old.ctx.close();
    }

    // 1g. the five strongest games: a first-time player can move at once, and the result card is worth posting
    {
      for (const [f, first] of [["daily.html", "#pinmap, #leg .opt"], ["crossings.html", "#cin"], ["dead-reckoning.html", ".mapwrap"], ["ballast.html", "#sea"], ["fathoms.html", "input"]]) {
        const { ctx, p } = await page(b, U + f, { ctx: { viewport: { width: 375, height: 667 } }, wait: 300 });
        const t0 = Date.now(); await p.waitForSelector(first, { state: "visible" }); const ms = Date.now() - t0 + 300;
        const r = await p.evaluate((first) => ({ dialogs: [...document.querySelectorAll(".modal:not([hidden]), dialog[open]")].filter((e) => e.offsetParent || e.open).length, top: Math.round(document.querySelector(first).getBoundingClientRect().top),
          words: ((document.querySelector(".lede") || {}).textContent || "").trim().split(/\s+/).length }), first);
        check(!r.dialogs && r.top < 667 && r.words <= 20 && ms < 10000, `first visit: ${f} opens straight onto the game (no dialog, the first control on the first screen, a short instruction)`, JSON.stringify([r, ms]));
        await ctx.close();
      }
      const T = { daily: "Mapelago Daily Voyage No. 20 \u{1F422} 78 of 100\n⚓\u{1F9ED}⚓\u{1F30A}\nPin ⚓ · Bigger \u{1F9ED} · Crossing ⚓ · Voyage \u{1F30A}\nFour stops, one voyage. mapelago.com/daily.html",
        crossings: "Mapelago Crossings No. 20 \u{1F422} 850 points\n\u{1F9ED}\u{1F97E}\u{1F9ED}\nLatvia to Saudi Arabia · par 4 countries · 3 guesses\nCan you cross it? mapelago.com/crossings.html",
        reckoning: "Mapelago Dead Reckoning No. 20 \u{1F422} 742 of 1,000\n\u{1F3AF}\u{1F4CD}\u{1F9ED}⛵\u{1F3AF}\nFive pins on a blank map. How close can you get? mapelago.com/dead-reckoning.html",
        fathoms: "Mapelago Fathoms No. 20 \u{1F422} 5,420 fathoms\n\u{1F7E9}\u{1F7E8}\u{1F41F}\u{1F7E5}\u{1F419}\u{1F7E7}\u{1F7E8}\nHow deep can you go? mapelago.com/fathoms.html",
        bigger: "Mapelago Bigger? No. 20 \u{1F422} 7/10\n\u{1F3D9}️\u{1F5FA}️⬜\u{1F3D9}️\u{1F5FA}️⬜\u{1F3D9}️\u{1F5FA}️⬜\u{1F5FA}️\nCity or country, which is bigger? mapelago.com/bigger.html" };
      const { ctx, p } = await page(b, U + "fathoms.html", { wait: 800 });
      const cards = await p.evaluate(async (T) => { const out = {}; for (const id of Object.keys(T)) { const c = await MXS.card(T[id], id), g = c.getContext("2d"), d = g.getImageData(150, 520, 1, 1).data; out[id] = [c.width, c.height, d[0], d[1], d[2]]; } return out; }, T);
      const paper = (v) => v[0] === 1080 && v[1] === 1350 && v[2] > 170 && v[3] > 150 && v[4] > 100 && v[4] < 190, night = (v) => v[0] === 1080 && v[1] === 1350 && v[2] < 70 && v[3] > 30 && v[4] > 30; // Atlas: the night sky over its own sea (0.15.92)
      check(Object.keys(cards).every((id) => (id === "fathoms" ? night : paper)(cards[id])), "result cards: each of the five draws its own picture, four on chart paper and Atlas over the deep (from the share line, never the answers)", JSON.stringify(cards));
      await ctx.close();
      const dv = await page(b, U + "daily.html#day-21", { storage: { "dailycity:dailyvoyage:v1": JSON.stringify({ results: {}, game: { n: 21, at: 1, pts: [10], tries: 0 } }) }, wait: 900 });
      const w = await dv.p.evaluate(() => { const L = __dv.LEGS[1]; return L.pair[0].area > L.pair[1].area ? 0 : 1; });
      await dv.p.click(`#leg .opt[data-i="${w}"]`); await dv.p.waitForTimeout(1500);
      const o = await dv.p.evaluate(() => ({ pos: [...document.querySelectorAll("#leg .opt")].map((x) => getComputedStyle(x).position), ask: document.querySelector("#ask").textContent, map: !!document.querySelector("#play canvas.mx-mini:not([hidden])") }));
      check(o.pos.join() === "static,static" && o.ask === "Which city has more people?" && o.map, "daily voyage: from No. 17 the Bigger stop can be cities (Bigger?'s rule); after an answer both cards stay put and a map shows where they are", JSON.stringify(o));
      await dv.ctx.close();
      check(/class="act plain" id="hintBtn"/.test(fs.readFileSync(path.join(__dirname, "../crossings.html"), "utf8")), "crossings: the hint is a secondary button, not the main action");
    }

    // 1h. scorecard 3 fixes
    {
      const pages = ["fathoms.html", "stamps.html", "ballast.html", "crossings.html", "daily.html", "bigger.html", "history.html", "dead-reckoning.html", "index.html"];
      check(pages.every((f) => !/the mystery city game"/.test(fs.readFileSync(path.join(__dirname, "..", f), "utf8"))), "logo: it says Mapelago home everywhere, not 'the mystery city game'");
      const hd = fs.readFileSync(path.join(__dirname, "../history-data.js"), "utf8");
      check(/Türkiye/.test(hd) && /Curaçao/.test(hd) && /Brașov/.test(hd) && !/Turkiye|Curacao|Brasov/.test(hd) && /called until 1960, when its old name came back/.test(hd), "logbook: accents kept (Türkiye, Curaçao, Brașov) and the Brașov question has one answer");
      check(/"Logbook streak: "/.test(fs.readFileSync(path.join(__dirname, "../history.js"), "utf8")) && /"Crossings streak: "/.test(fs.readFileSync(path.join(__dirname, "../crossings.html"), "utf8")), "streaks: a game's own streak is named, so it isn't mistaken for the site streak");
      // Stamps: a right answer is green, not the red of a miss
      { const { ctx, p } = await page(b, U + "stamps.html", { wait: 600 });
        const bg = await p.evaluate(() => { const o = document.createElement("button"); o.className = "opt right"; document.body.appendChild(o); return getComputedStyle(o).backgroundColor; });
        check(bg === "rgb(125, 154, 90)", "stamps: a right answer shows in green", bg); await ctx.close(); }
      // Mystery country: Quick mode has no board, so no board tip; the home page marks each mode
      { const { ctx, p } = await page(b, U + "country.html", { storage: { "dailycity:country:v1": '{"games":{},"results":{},"seenHelp":true}', "dailycity:coach": "1" }, wait: 900 });
        await p.click('#mxMode [data-m="quick"]').catch(() => {}); await p.waitForTimeout(300);
        check(!(await p.isVisible("#mxTip")), "mystery country: Quick mode doesn't tell you to swipe the board"); await ctx.close(); }
      { const T0 = 14, st = { "dailycity:v2": JSON.stringify({ results: { [T0]: { won: true, score: 700 } }, games: {} }) };
        const { ctx, p } = await page(b, U, { storage: st, clock: new Date("2026-11-27T12:00:00"), wait: 900 });
        const ml = await p.evaluate(() => (document.querySelector('a[data-game="city.html"] .mx-modes') || {}).textContent);
        check(ml === "City ✓ · Country ○", "home: Mystery's card marks City and Country separately", ml); await ctx.close(); }
      // Daily Voyage: the pin map zooms, and a miss says which way and where
      { const { ctx, p } = await page(b, U + "daily.html#day-20", { storage: { "dailycity:dailyvoyage:v1": "{}" }, wait: 900 });
        await p.click("#zin"); const z = await p.evaluate(() => document.querySelector("#pinmap").mxV.lon1 - document.querySelector("#pinmap").mxV.lon0);
        await p.click("#zout"); const bx = await p.locator("#pinmap").boundingBox(); await p.mouse.click(bx.x + bx.width / 2, bx.y + bx.height - 10); /* the far south, clear of the zoom buttons */ await p.click("#lock"); await p.waitForTimeout(300);
        const say = await p.evaluate(() => ({ t: document.querySelector("#say").textContent, a: !!document.querySelector('#say a[href*="wikipedia.org"]') }));
        check(z === 180 && /is to the (north|south|east|west|northeast|northwest|southeast|southwest) of your pin\. It's in /.test(say.t) && say.a, "daily voyage: the pin map zooms; a miss gives the direction, where it is and a link to read about it", JSON.stringify([z, say]));
        await ctx.close(); }
    }
    // 1k. the published site: GitHub Pages builds with Jekyll and _config.yml leaves out review/, tests/, tools/ and copy/;
    // every other file must be copied exactly, so none may start with front matter or with an underscore
    {
      const root = path.join(__dirname, ".."), cfg = fs.readFileSync(path.join(root, "_config.yml"), "utf8"), bad = [];
      const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => { const f = path.join(d, e.name), rel = path.relative(root, f);
        if (/^(\.git|node_modules|review|tests|tools|copy)$/.test(rel)) return;
        if (e.isDirectory()) return walk(f);
        if (/(^|\/)_/.test(rel) && rel !== "_config.yml" && rel !== "_redirects") bad.push(rel); // _redirects is for Cloudflare Pages
        else if (/\.(html|md|xml|txt|js|css|json|svg|webmanifest)$/.test(e.name) && fs.readFileSync(f, "utf8").startsWith("---")) bad.push(rel); });
      walk(root);
      check(["review/", "tests/", "tools/", "copy/"].every((d) => cfg.includes("  - " + d)) && !fs.existsSync(path.join(root, ".nojekyll")) && !bad.length, "published site: review/, tests/, tools/ and copy/ stay unpublished, and every other file is copied exactly (no front matter, no underscore names)", bad.join(" "));
    }
    // 1l. Today's games is not redrawn by ordinary changes to the page (a mismatched signature once redrew it on every
    // change, which cost Ballast a quarter of its frame rate)
    {
      const { ctx, p } = await page(b, U + "fathoms.html#day-20", { wait: 900 });
      const same = await p.evaluate(async () => { const s0 = document.querySelector(".mx-today"); for (let i = 0; i < 5; i++) { const d = document.createElement("i"); document.querySelector(".app").appendChild(d); await new Promise((r) => setTimeout(r, 120)); d.remove(); await new Promise((r) => setTimeout(r, 120)); } return !!s0 && document.querySelector(".mx-today") === s0; });
      check(same, "today's games: not redrawn when the page changes (only when a game is finished)");
      await ctx.close();
    }
    // 1j. final pass: Stamps says what the last answer was after a reload between spins
    {
      const { ctx, p } = await page(b, U + "stamps.html#day-20", { storage: { "dailycity:stamps:v1": "{}" }, wait: 700 });
      await p.evaluate(() => document.querySelector("#spin").click()); await p.waitForTimeout(200); await p.evaluate(() => document.querySelector("#wheelbox").click());
      await p.waitForFunction(() => !document.querySelector("#quiz").hidden && __stamp.S().cur);
      const right = await p.evaluate(() => { const c = __stamp.S().cur, bt = [...document.querySelectorAll("#qopts .opt")]; const r = bt[c.answer].textContent.trim(); bt[(c.answer + 1) % bt.length].click(); return r; });
      await p.waitForTimeout(400); await p.reload(); await p.waitForTimeout(900);
      const say = await p.evaluate(() => document.querySelector("#say").textContent);
      check(/^Last question: .+ The answer: /.test(say) && say.includes(right) && /You chose /.test(say), "stamps: after a reload between spins it says the last question, its answer and your pick", say);
      await ctx.close();
    }
    // 1i. scorecard 3 difficulty (from No. 16)
    {
      const { ctx, p } = await page(b, U + "ballast.html#day-20", { storage: { "dailycity:ballast:v1": '{"tut":1}' }, wait: 900 });
      const bl = await p.evaluate(() => { const B = __ballast, bad = []; for (let d = 16; d <= 40; d++) for (let n = 2; n <= 10; n++) { const lv = B.dailyLevel(d, n); if (B.tallest(lv) >= lv.lineKm) bad.push(d + ":" + n); } return bad; });
      check(!bl.length, "ballast: from No. 16, after level 1 no single piece is as tall as the load line", bl.join(" "));
      await ctx.close();
      const ratio = async (d) => { const x = await page(b, U + "bigger.html#day-" + d, { wait: 500 }); const r = await x.p.evaluate(() => __big.S().pairs.map((q) => Math.max(q[0].pop, q[1].pop) / Math.min(q[0].pop, q[1].pop))); await x.ctx.close(); return r; };
      const mon = await ratio(17), sat = await ratio(22), gm = (a) => Math.exp(a.reduce((s, r) => s + Math.log(r), 0) / a.length);
      check(gm(sat) < gm(mon) && Math.min(...sat) < 1.15, "bigger: from No. 16 Saturday's pairs are closer than Monday's", JSON.stringify([gm(mon).toFixed(2), gm(sat).toFixed(2)]));
      const dr = await page(b, U + "dead-reckoning.html#day-22", { wait: 700 });
      const tiers = await dr.p.evaluate(() => [17, 22].map((d) => __dr.daily(d).map((i) => __dr.P[i].tier)));
      const mt = (a) => { const c = a.filter((t) => t > 0); return c.reduce((s, t) => s + t, 0) / c.length; };
      check(mt(tiers[1]) > mt(tiers[0]), "dead reckoning: from No. 16 Saturday's cities come from less-known tiers than Monday's", JSON.stringify(tiers));
      await dr.ctx.close();
      const fa = await page(b, U + "fathoms.html#day-20", { wait: 700 });
      const tiny = await fa.p.evaluate(() => __fath.S().prompts.filter((q) => q.answers.some((c) => ["VA", "MC", "SM", "LI", "NR", "TV"].includes(c)) && q.answers.some((c) => !["VA", "MC", "NR", "TV", "SM", "LI", "MH", "KN", "MV", "MT"].includes(c))).map((q) => ["VA", "MC", "NR", "TV", "SM", "LI", "MH", "KN", "MV", "MT"].includes(q.answers[q.answers.length - 1])));
      check(tiny.length && tiny.every((x) => !x), "fathoms: from No. 16 the ten smallest countries are never the deepest answer", JSON.stringify(tiny));
      await fa.ctx.close();
    }

    // 2. the daily schedule never changes by accident
    const now = {}, todo = [];
    for (const [g, file] of Object.entries(GAMES)) { now[g] = {}; for (const d of DAYS) if (g !== "voyage" || d < 14) todo.push([g, file, d]); } // Voyage retired on No. 14
    await Promise.all([1, 2, 3, 4].map(async () => { // four pages side by side
      const ctx = await b.newContext(PHONE), p = await ctx.newPage();
      for (let t; (t = todo.shift()); ) {
        const [g, file, d] = t;
        await p.goto(`${U}${file}?t=${d}#day-${d}`, { waitUntil: "domcontentloaded" });
        await p.waitForFunction((g) => (g === "city" || g === "country" ? window.__lf : g.startsWith("bigger") ? window.__big : window[{ voyage: "__voy", fathoms: "__fath", stamps: "__stamp", crossings: "__cross", daily: "__dv", ballast: "__ballast" }[g]]), g);
        now[g][d] = await p.evaluate(PUZZLE[g]);
      }
      await ctx.close();
    }));
    // golden.json holds a fingerprint of each day's puzzle, not the puzzle, so the published file gives no answers away
    const fp = (v) => require("crypto").createHash("sha256").update(JSON.stringify(v)).digest("hex").slice(0, 16);
    for (const g of Object.keys(now)) for (const d of Object.keys(now[g])) now[g][d] = fp(now[g][d]);
    if (UPDATE || !fs.existsSync(GOLDEN)) { fs.writeFileSync(GOLDEN, JSON.stringify(now, null, 1)); console.log("golden.json written"); }
    else {
      const gold = JSON.parse(fs.readFileSync(GOLDEN, "utf8"));
      for (const g of Object.keys(GAMES)) for (const d of DAYS.filter((d) => g !== "voyage" || d < 14))
        check(gold[g] && gold[g][d] === now[g][d], `schedule unchanged: ${g} No. ${d}`);
    }

    // 3. a save made by the live version (0.11) replays exactly
    const old = fs.readFileSync(path.join(__dirname, "fixtures/save-from-v0.11.json"), "utf8");
    for (const desktop of [false, true]) {
      let { ctx, p } = await page(b, U + "city.html#day-12", { desktop, storage: { "dailycity:v2": old } });
      const s = await p.evaluate(() => ({ S: __lf.S(), pts: document.querySelector("#score").textContent, clues: document.querySelectorAll("#clues li").length }));
      check(s.S.swipes === 25 && s.pts === "650" && s.clues === 5 && s.S.pins.length === 1, "old save: day 12 in progress replays (25 moves, 650 points, 5 clues)", JSON.stringify([s.S.swipes, s.pts, s.clues]));
      await p.evaluate(() => (location.hash = "#day-11")); await p.waitForTimeout(1200);
      check((await p.evaluate(() => __lf.S().score)) === 714, "old save: day 11 result kept (714)");
      await ctx.close();
    }

    // 4. streaks and freezes
    {
      const { ctx, p } = await page(b, U + "city.html");
      const r = await p.evaluate(() => {
        const R = (ds) => Object.fromEntries(ds.map((d) => [d, { score: 1 }]));
        const S = (ds, t) => { const s = MX.streak(R(ds), t); return [s.cur, s.best, s.freezes]; };
        return [S([9, 10, 11], 12), S([1, 2, 3, 4, 5, 6, 7, 9, 10, 11], 12), S([1, 2, 3, 4, 5, 6, 7], 12), S([10, 11, 12], 12), S([], 12)];
      });
      check(JSON.stringify(r) === JSON.stringify([[3, 3, 0], [10, 10, 0], [0, 7, 0], [3, 3, 0], [0, 0, 0]]), "streak and freeze counting", JSON.stringify(r));
      await ctx.close();
    }

    // 5. new games: one clue to start, scoring
    {
      const { ctx, p } = await page(b, U + "city.html#day-12");
      check((await p.evaluate(() => document.querySelectorAll("#clues li").length)) === 1, "new game starts with exactly one clue");
      await p.waitForFunction(() => window.__WORLD);
      await p.evaluate(() => __lf.confirmAt([__lf.P.lon, __lf.P.lat])); await p.waitForTimeout(1500);
      check((await p.evaluate(() => __lf.S().score)) === 1000, "found with no moves and no misses scores 1000");
      await ctx.close();
    }

    // 6. a damaged save never stops a game
    for (const [f, k] of [["fathoms.html", "dailycity:fathoms:v1"], ["stamps.html", "dailycity:stamps:v1"], ["crossings.html", "dailycity:crossings:v1"], ["", "dailycity:v2"]]) {
      const { ctx, p } = await page(b, U + f, { storage: { [k]: '{"results":null}' }, wait: 800 });
      check(!p.errs.length, `damaged save repaired: /${f}`, p.errs.join("; "));
      await ctx.close();
    }

    // 7. keyboard-only pin
    for (const f of ["city.html", "country.html"]) {
      const { ctx, p } = await page(b, U + f + "#day-7", { desktop: true, storage: { [f === "country.html" ? "dailycity:country:v1" : "dailycity:v2"]: '{"games":{},"results":{},"seenHelp":true}' } });
      await p.waitForFunction(() => window.__WORLD);
      await p.focus("#pinBtn"); await p.keyboard.press("Enter"); await p.waitForTimeout(500);
      await p.keyboard.press("ArrowRight"); await p.keyboard.press("Enter"); await p.waitForTimeout(1300);
      check((await p.evaluate(() => __lf.S().pins.length)) === 1, `keyboard pin: /${f}`);
      await ctx.close();
    }

    // ---- mx-country-rules: Mystery country plays by Mystery city's rules from No. 14 (review/country-rules-patch.py) ----
    {
      const fresh = { "dailycity:country:v1": '{"games":{},"results":{},"seenHelp":true}' };
      const far = () => __lf.confirmAt([((__lf.P.lon + 180) % 360) - 180, -__lf.P.lat]);
      const read = (p) => p.evaluate(() => ({ S: __lf.S(), pts: document.querySelector("#score").textContent, clues: document.querySelectorAll("#clues li").length,
        label: (document.querySelector("#nextClue").textContent.match(/\d+/) || [""])[0], slot: (document.querySelector("#track .upnext") || {}).textContent,
        cost: document.querySelector("#costNote").textContent, live: document.querySelector("#live").textContent }));
      // the start number: No. 13 starts on the old rules, No. 14 on the new
      for (const [day, cost, r] of [[13, 8, 1], [14, 6, 2]]) {
        const { ctx, p } = await page(b, U + "country.html#day-" + day, { storage: fresh });
        await p.waitForFunction(() => window.__WORLD);
        const s = await read(p);
        check(s.S.r === r && s.S.moveCost === cost && s.cost.startsWith(r === 1 ? `Today: ${cost} points a move; a miss costs 150 and opens no clue.` : `Each move costs ${cost} points`), `country: a new No. ${day} round starts on rules ${r} (moves cost ${cost})`, JSON.stringify([s.S.r, s.S.moveCost, s.cost]));
        await ctx.close();
      }
      // the rules: one clue to start, moves cost 6, a miss costs 150 and opens the next clue, and the label matches the slot after it
      {
        const { ctx, p } = await page(b, U + "country.html#day-14", { storage: fresh });
        await p.waitForFunction(() => window.__WORLD);
        const s0 = await read(p);
        check(s0.clues === 1 && s0.S.tiles.every((t) => t.v === 2), "country: a new round starts with two 2-tiles and one clue", JSON.stringify([s0.clues, s0.S.tiles.map((t) => t.v)]));
        for (const k of ["ArrowUp", "ArrowLeft", "ArrowDown", "ArrowRight", "ArrowUp"]) await p.keyboard.press(k);
        const s1 = await read(p), m = s1.S.swipes;
        check(m > 0 && s1.pts === String(1000 - 6 * m + (s1.S.maxTile >= 4 ? Math.min(s1.S.maxTile, 64) - 2 : 0)), "country: each move costs 6 (plus the tile bonus from No. 14)", JSON.stringify([m, s1.pts]));
        await p.evaluate(far); await p.waitForTimeout(1500);
        const s2 = await read(p);
        check(s2.pts === String(+s1.pts - 150), "country: a far missed pin costs 150", s2.pts);
        check(s2.clues === s1.clues + 1 && /Free clue: /.test(s2.live), "country: a missed pin opens the next clue", JSON.stringify([s1.clues, s2.clues, s2.live]));
        check(s2.label && s2.label === s2.slot, "country: next-clue label matches the highlighted slot after a free clue", JSON.stringify([s2.label, s2.slot]));
        check(/^(\S+ )?\S+( and (warmer|colder))?: Missed by [\d,]+ km\. The country is to the (north|south|east|west|northeast|northwest|southeast|southwest)\./u.test(s2.live), "country: the miss line gives heat, distance and direction", s2.live);
        await p.evaluate(() => __lf.openMap()); await p.waitForTimeout(400);
        check((await p.evaluate(() => document.querySelectorAll("#mapClues li").length)) === s2.clues && (await p.isVisible("#mapClues")), "country: the clues are inside the pin map");
        check(!p.errs.length, "country rules: no errors", p.errs.join("; "));
        await ctx.close();
      }
      // the miss distance is to the nearest point of the country's border; three misses score on the softer curve
      {
        const { ctx, p } = await page(b, U + "country.html#day-19", { storage: fresh });
        await p.waitForFunction(() => window.__WORLD);
        const r = await p.evaluate(() => ({ name: __lf.P.city, sq: __lf.near([5, -1], { type: "Polygon", coordinates: [[[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]]] }), az: __lf.dist([-110, 32.5]) }));
        check(Math.abs(r.sq[0] - 111.19) < 0.05 && r.sq[1][0] === 5 && r.sq[1][1] === 0, "country: distance to the middle of a long edge, not its corners", JSON.stringify(r.sq));
        check(r.name === "Mexico" && r.az.d > 125 && r.az.d < 136 && Math.abs(r.az.b - 180) < 10, "country: a pin in Arizona is about 130 km north of Mexico's nearest border", JSON.stringify(r));
        for (let i = 0; i < 3; i++) { await p.evaluate(() => __lf.confirmAt([-110, 32.5])); await p.waitForTimeout(1900); }
        const s = await p.evaluate(() => __lf.S()), L = await p.evaluate(() => __lf.landKm()), want = Math.round((1000 - 2 * 50) * (1 - Math.sqrt((s.pins[0].d - L) / (2500 - L))));
        check(s.done && !s.won && s.score === want, `country: three near misses score on the softer last-pin curve, from the answer's own landing distance (${want}, ${L} km)`, JSON.stringify([s.score, s.pins.map((x) => x.d)]));
        await ctx.close();
      }
      // a save made on the live release (0.14.0): results, streak and a No. 14 round in progress keep their rules and scores
      {
        const live = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures/country-save-from-v0.14.json"), "utf8"));
        const { ctx, p } = await page(b, U + "country.html#day-14", { storage: live, clock: new Date("2026-11-27T12:00:00"), wait: 1200 });
        await p.waitForFunction(() => window.__WORLD);
        const s = await read(p), info = await p.evaluate(() => MXS.info().find((x) => x.game.id === "city"));
        check(s.S.r === 1 && s.S.moveCost === 8 && s.S.swipes === 7 && s.pts === "794" && s.S.pins.length === 1 && s.S.clues === s.clues, "0.14.0 country save: the No. 14 round in progress keeps the old rules (7 moves, 1 miss, 794 points)", JSON.stringify([s.S.r, s.S.moveCost, s.S.swipes, s.pts, s.clues]));
        check(info.cur === 2 && info.played === 2, "0.14.0 country save: streak kept (2)", JSON.stringify([info.cur, info.played]));
        await p.evaluate(() => (location.hash = "#day-12")); await p.waitForTimeout(1200);
        check((await p.evaluate(() => __lf.S().score)) === 802, "0.14.0 country save: a finished round keeps its score (802)");
        check(!p.errs.length, "0.14.0 country save: no errors", p.errs.join("; "));
        await ctx.close();
      }
      // easier to find: both mystery games side by side at the top of each, and first in the game list; the city's end card offers the country
      for (const [f, key, cur] of [["", "dailycity:v2", "City"], ["country.html", "dailycity:country:v1", "Country"]]) {
        const { ctx, p } = await page(b, U + f + "#day-12", { storage: { [key]: '{"games":{},"results":{},"seenHelp":true}' }, ctx: { viewport: { width: 375, height: 667 } } });
        const r = await p.evaluate(() => { const n = document.querySelector(".mx-find"); return { links: [...n.querySelectorAll("a")].map((a) => [a.getAttribute("href"), a.lastChild.textContent, a.getAttribute("aria-current")]), first: document.querySelector("header.top").nextElementSibling === n, bottom: n.getBoundingClientRect().bottom, cards: [...document.querySelectorAll(".mx-cards li b")].slice(0, 3).map((x) => x.textContent) }; });
        check(JSON.stringify(r.links.map((l) => [l[0], l[1]])) === JSON.stringify([["city.html", "City"], ["country.html", "Country"]]) && r.links.filter((l) => l[2] === "page").map((l) => l[1]).join() === cur && r.first && r.bottom < 160,
          `find it: Mystery's City / Country switch at the top of /${f}`, JSON.stringify(r));
        check(r.cards.join() === "Daily Voyage,Crossings,Mystery", `find it: Mystery is in the lineup's game list on /${f} (Daily Voyage, Crossings, Mystery from 0.15.78)`, r.cards.join());
        if (!f) {
          await p.focus(".mx-find a[href='country.html']"); await p.keyboard.press("Enter"); await p.waitForURL(/country\.html/);
          check(true, "find it: the country tab works by keyboard");
        }
        await ctx.close();
      }
      {
        const { ctx, p } = await page(b, U + "city.html#day-12", { storage: { "dailycity:v2": '{"games":{},"results":{},"seenHelp":true}' } });
        await p.waitForFunction(() => window.__WORLD);
        await p.evaluate(() => __lf.confirmAt([__lf.P.lon, __lf.P.lat])); await p.waitForTimeout(3500);
        const a = await p.evaluate(() => { const x = document.querySelector("#endBody .also"); return x && [x.getAttribute("href"), x.textContent]; });
        check(a && !/^(city|country)\.html$/.test(a[0]) && /^Play .+ next$/.test(a[1]), "find it: Mystery's end card offers the next game", JSON.stringify(a));
        await ctx.close();
      }
    }
    // text that has to match the games: the city's hints page and the About page
    {
      const { ctx, p } = await page(b, U + "hints.html", { wait: 600 });
      const t = await p.textContent("body");
      check(/You get five pins/.test(t) && /The answer is never shown/.test(t) && !/costs 8 points/.test(t), "hints page: says how Mystery works now (five pins, tiles if you like)");
      await ctx.close();
      const ab = fs.readFileSync(path.join(__dirname, "../about/index.html"), "utf8");
      check(!/One mystery city a day/.test(ab) && ["Daily Voyage", "Crossings", "Mystery", "Ballast", "Atlas"].every((g) => (/<p class="lede">(.*?)<\/p>/.exec(ab) || ["", ""])[1].includes(g)) && /five free daily geography games/.test(ab) && !/Stamps/.test((/<p class="lede">(.*?)<\/p>/.exec(ab) || ["", ""])[1]), "about page: names the Daily Voyage and the four other games (0.15.78)");
    }
    // ---- end mx-country-rules ----

    // ---- mx-scoring: the new scoring for both mystery games from No. 14 (review/scoring.md, review/scoring-patch.py) ----
    {
      const G = [["", "dailycity:v2", "city"], ["country.html", "dailycity:country:v1", "country"]];
      const fresh = (k, extra) => Object.assign({ [k]: '{"games":{},"results":{},"seenHelp":true}' }, extra || {});
      const sm = (d) => (d <= 250 ? 50 : d >= 2000 ? 150 : Math.round((50 + (d - 250) / 17.5) / 10) * 10), sb = (m) => (m >= 4 ? Math.min(m, 64) - 2 : 0);
      for (const [f, key, g] of G) {
        // the start number, and the parts of the score
        for (const [day, want] of [[13, 0], [14, 1]]) {
          const { ctx, p } = await page(b, U + f + "#day-" + day, { storage: fresh(key) });
          const s = await p.evaluate(() => __lf.sc.s());
          check((s || 0) === want, `${g} scoring: a new No. ${day} round ${want ? "scores the new way" : "keeps the old scoring"}`, String(s));
          if (day === 14) {
            const r = await p.evaluate(() => [[100, 250, 1000, 1999, 2000, 9000].map(__lf.sc.sm), [2, 4, 16, 64, 128].map(__lf.sc.sb), [1000, 850, 849, 650, 649, 400, 399].map(__lf.sc.stars)]);
            check(JSON.stringify(r) === JSON.stringify([[50, 50, 90, 150, 150, 150], [0, 2, 14, 62, 62], [3, 3, 2, 2, 1, 1, 0]]), `${g} scoring: miss cost by distance, tile bonus, stars`, JSON.stringify(r));
          }
          await ctx.close();
        }
        // a round: moves, a tile bonus, a near miss, then a find; the end card's sum adds up and the share has the stars
        {
          const { ctx, p } = await page(b, U + f + "#day-14", { storage: fresh(key) });
          await p.waitForFunction(() => window.__WORLD);
          const notes = [];
          for (const d of ["up", "left", "down", "right", "up", "left", "down", "right"]) { await p.evaluate((d) => __lf.move(d), d); notes.push(await p.textContent("#live")); }
          const a = await p.evaluate(() => ({ m: __lf.S().swipes, mt: __lf.S().maxTile, pts: +document.querySelector("#score").textContent }));
          check(a.pts === 1000 - 6 * a.m + sb(a.mt), `${g} scoring: points = 1000 - 6 x moves + tile bonus`, JSON.stringify(a));
          check(notes.some((t) => /New clue: .*\. \+8 points for making a 16\./.test(t)) && notes.some((t) => /\+4 points for making an 8\./.test(t)), `${g} scoring: the new-clue note says what the tile earned`, notes.join(" / "));
          const far = await p.evaluate(() => { const h = __lf.home ? __lf.home() : [__lf.P.lon, __lf.P.lat]; return [h[0] + 6, h[1] + 3]; });
          await p.evaluate((x) => __lf.confirmAt(x), far); await p.waitForTimeout(1500);
          const miss = await p.evaluate(() => ({ d: __lf.S().pins[0].d, live: document.querySelector("#live").textContent, pts: +document.querySelector("#score").textContent }));
          check(miss.d > 50 && miss.pts === a.pts - sm(miss.d) && miss.live.includes(`−${sm(miss.d)} points.`), `${g} scoring: a miss ${Math.round(miss.d)} km off costs ${sm(miss.d)} and says so`, JSON.stringify(miss));
          await p.evaluate(() => __lf.confirmAt(__lf.home ? __lf.home() : [__lf.P.lon, __lf.P.lat])); await p.waitForTimeout(3500);
          const e = await p.evaluate(() => ({ score: __lf.S().score, sum: (document.querySelector(".mx-sum") || {}).textContent, grade: (document.querySelector(".mx-grade [aria-hidden]") || {}).textContent, share: document.querySelector("#endBody .share").textContent, link: MXS.beat.upgrade(document.querySelector("#endBody .share").textContent) }));
          const want = a.pts - sm(miss.d), stars = want >= 850 ? 3 : want >= 650 ? 2 : want >= 400 ? 1 : 0;
          check(e.score === want && e.sum && e.sum.endsWith(`= ${want}`) && e.sum.includes(`${a.m} moves × 6`) && e.sum.includes(`+ ${sb(a.mt)} tile bonus`) && e.sum.includes(`1 missed pin (${sm(miss.d)})`), `${g} scoring: the end card's sum adds up (${e.sum})`, JSON.stringify(e));
          const st = "★".repeat(stars) + "☆".repeat(3 - stars);
          check(e.grade === st && e.share.includes(st + " ") && e.share.split("\n")[0].endsWith(" " + Number(want).toLocaleString("en-US") + " points"), `${g} scoring: stars on the end card and in the copied result`, JSON.stringify([e.grade, e.share.split("\n")[1]]));
          check(new RegExp(`#b-m${g === "city" ? "c" : "n"}-14-0-${want}`).test(e.link), `${g} scoring: beat-my-score link still carries the score`, e.link.split("\n").pop());
          check(!p.errs.length, `${g} scoring: no errors`, p.errs.join("; "));
          await ctx.close();
        }
        // a perfect round still scores the most; a lost round's sum adds up too
        {
          const { ctx, p } = await page(b, U + f + "#day-15", { storage: fresh(key) });
          await p.waitForFunction(() => window.__WORLD);
          await p.evaluate(() => __lf.confirmAt(__lf.home ? __lf.home() : [__lf.P.lon, __lf.P.lat])); await p.waitForTimeout(3500);
          const r = await p.evaluate(() => [__lf.S().score, (document.querySelector(".mx-grade [aria-hidden]") || {}).textContent]);
          check(r[0] === 1000 && r[1] === "★★★", `${g} scoring: a find with no moves scores 1000 and three stars`, JSON.stringify(r));
          await ctx.close();
        }
        {
          const { ctx, p } = await page(b, U + f + "#day-16", { storage: fresh(key) });
          await p.waitForFunction(() => window.__WORLD);
          for (const d of ["up", "left", "down"]) await p.evaluate((d) => __lf.move(d), d);
          for (const k of [1, 2, 3]) { await p.evaluate((k) => __lf.confirmAt([((__lf.P.lon + 180 - 25 * k) % 360) - 180, -__lf.P.lat]), k); await p.waitForTimeout(1900); }
          const r = await p.evaluate(() => ({ S: __lf.S(), sum: (document.querySelector(".mx-sum") || {}).textContent }));
          check(r.S.done && !r.S.won && r.sum && /Not found, so × \d+% for your closest pin/.test(r.sum) && r.sum.endsWith(`= ${r.S.score}`), `${g} scoring: a lost round's sum adds up (${r.sum})`, JSON.stringify(r.sum));
          await ctx.close();
        }
      }
      // a move never pays for itself: over 40 days of play the score stays under 1000 after every move
      {
        const ctx = await b.newContext(PHONE), p = await ctx.newPage(); let bad = [], n = 0;
        for (let day = 14; day < 54; day++) {
          await p.goto(`${U}?s=${day}#day-${day}`, { waitUntil: "domcontentloaded" });
          await p.evaluate(() => localStorage.setItem("dailycity:v2", '{"games":{},"results":{},"seenHelp":true}'));
          await p.reload({ waitUntil: "domcontentloaded" }); await p.waitForFunction(() => window.__lf);
          const r = await p.evaluate(() => { const bad = []; for (let i = 0; i < 90; i++) { if (__lf.S().storm) break; let moved = false; for (const d of ["down", "left", "right", "up"]) { const b0 = __lf.S().swipes; __lf.move(d); if (__lf.S().swipes > b0) { moved = true; break; } } if (!moved) break; const pts = +document.querySelector("#score").textContent; if (pts >= 1000) bad.push(pts); } return [bad, __lf.S().swipes]; });
          bad = bad.concat(r[0]); n += r[1];
        }
        check(!bad.length && n > 1000, `scoring: no move ever brings the score back to 1000 (${n} moves over 40 days)`, bad.join());
        await ctx.close();
      }
      // Quick mode keeps its own scoring, with stars and a sum
      {
        const { ctx, p } = await page(b, U + "city.html#day-14", { storage: fresh("dailycity:v2", { "dailycity:mode": "quick" }) });
        await p.waitForFunction(() => window.__WORLD);
        await p.evaluate(() => __lf.confirmAt([((__lf.P.lon + 180) % 360) - 180, -__lf.P.lat])); await p.waitForTimeout(1500);
        const live = await p.textContent("#live");
        await p.evaluate(() => __lf.confirmAt([__lf.P.lon, __lf.P.lat])); await p.waitForTimeout(3500);
        const r = await p.evaluate(() => ({ score: __lf.S().score, sum: (document.querySelector(".mx-sum") || {}).textContent, share: document.querySelector("#endBody .share").textContent }));
        check(r.score === 800 && !/points\./.test(live.replace(/\d+ km/, "")) && r.sum === "1,000 − 1 missed pin × 200 = 800" && r.share.includes("★★☆ Found in 2/5 pins"), "scoring: Quick mode still scores 1000/800/..., with stars and a sum", JSON.stringify([r, live]));
        await ctx.close();
      }
      // the rules page and each game's own explainer describe the new scoring
      {
        const htp = fs.readFileSync(path.join(__dirname, "../how-to-play/index.html"), "utf8"), cj = JSON.parse(fs.readFileSync(path.join(__dirname, "../copy/copy.json"), "utf8"));
        check(/adds half its value/.test(htp) && /A miss costs 50 if you land within 250 km, rising to 150/.test(htp), "scoring: how-to-play explains the Tiles scoring");
        check(["city", "country"].every((g) => cj.games[g].howto.some((x) => /adds half its value/.test(x) && /a miss 50 to 150/.test(x))), "scoring: both games' copy explains it");
      }
    }
    // ---- end mx-scoring ----

    // ---- mx-country-quick: Quick mode for Mystery country from No. 14 (review/country-quick-patch.py) ----
    {
      const fresh = { "dailycity:country:v1": '{"games":{},"results":{},"seenHelp":true}' };
      {
        const { ctx, p } = await page(b, U + "country.html#day-13", { storage: fresh });
        check(!(await p.isVisible("#mxMode")), "country quick: no Tiles/Quick choice before No. 14");
        await ctx.close();
      }
      {
        const { ctx, p } = await page(b, U + "country.html#day-14", { storage: fresh, ctx: { viewport: { width: 375, height: 667 } } });
        await p.waitForFunction(() => window.__WORLD);
        check(await p.isVisible("#mxMode"), "country quick: the Tiles/Quick choice shows on a fresh No. 14");
        await p.focus("#mxMode [data-m=quick]"); await p.keyboard.press("Enter"); await p.waitForTimeout(200);
        const s0 = await p.evaluate(() => ({ pins: document.querySelector("#pinsText").textContent, board: getComputedStyle(document.querySelector("#board")).display, label: document.querySelector("#nextClue").textContent, clues: document.querySelectorAll("#clues li").length, mode: localStorage.getItem("dailycity:country:mode"), city: localStorage.getItem("dailycity:mode") }));
        check(s0.pins === "5 pins left" && s0.board === "none" && s0.label === "Next clue: after a missed pin" && s0.clues === 1 && s0.mode === "quick" && s0.city === null, "country quick: picked by keyboard; no tiles, one clue, five pins; the city's choice untouched", JSON.stringify(s0));
        await p.evaluate(() => __lf.confirmAt([((__lf.P.lon + 180) % 360) - 180, -__lf.P.lat])); await p.waitForTimeout(1500);
        const s1 = await p.evaluate(() => ({ pts: document.querySelector("#score").textContent, clues: document.querySelectorAll("#clues li").length, live: document.querySelector("#live").textContent }));
        check(s1.pts === "800" && s1.clues === 2 && /Free clue:/.test(s1.live), "country quick: a miss opens the next clue; 800 left", JSON.stringify(s1));
        await p.evaluate(() => __lf.confirmAt(__lf.home())); await p.waitForTimeout(3500);
        const e = await p.evaluate(() => ({ S: __lf.S(), res: JSON.parse(localStorage.getItem("dailycity:country:v1")).results[14], share: document.querySelector("#endBody .share").textContent, big: document.querySelector("#endBody .score b").textContent }));
        check(e.S.score === 800 && e.res.q === 1 && e.big === "2/5" && e.share.includes("quick mode") && e.share.includes("★★☆ Found in 2/5 pins") && /#b-mn-14-1-800/.test(await p.evaluate((t) => MXS.beat.upgrade(t), e.share)), "country quick: found on pin 2 scores 800, saved as Quick, shared as Quick", JSON.stringify(e));
        check(!p.errs.length, "country quick: no errors", p.errs.join("; "));
        await ctx.close();
      }
      {
        const { ctx, p } = await page(b, U + "country.html#day-15", { storage: fresh });
        await p.waitForFunction(() => window.__WORLD);
        await p.keyboard.press("ArrowUp"); await p.keyboard.press("ArrowLeft"); await p.waitForTimeout(200);
        check(!(await p.isVisible("#mxMode")) && (await p.evaluate(() => !__lf.S().r || __lf.S().swipes > 0)), "country quick: once a round has started it can't switch mode");
        await ctx.close();
      }
    }
    // ---- end mx-country-quick ----

    // ---- mx-review: fixes from the review of 0.15.2 (review/review-fixes-patch.py) ----
    {
      const fresh = (k) => ({ [k]: '{"games":{},"results":{},"seenHelp":true}' });
      const today12 = { clock: new Date("2026-11-25T12:00:00") };
      // the rules shown match the round: before No. 14 the round's own rules, from No. 14 the new ones
      for (const [f, key, g] of [["country.html", "dailycity:country:v1", "country"], ["", "dailycity:v2", "city"]]) {
        for (const day of [12, 14]) {
          const { ctx, p } = await page(b, U + f + "#day-" + day, { storage: fresh(key) });
          const r = await p.evaluate(() => ({ note: document.querySelector("#todayRules").hidden ? "" : document.querySelector("#todayRules").textContent, cost: document.querySelector("#costNote").textContent }));
          const ok = day === 14 ? !r.note && !/^Today:/.test(r.cost) : g === "country" ? r.note.startsWith("Today's round, No. 12, plays by the earlier rules: 8 points a move, and a missed pin costs 150 and opens no clue.") && r.cost === "Today: 8 points a move; a miss costs 150 and opens no clue." : r.note.startsWith("Today's round, No. 12, uses the earlier scoring: no tile bonus, and every missed pin costs 150.");
          check(ok, `review: ${g} No. ${day} shows the rules of its own round`, JSON.stringify(r));
          await ctx.close();
        }
      }
      // No. 12 keeps its answer and its rules: a miss costs 150 and opens no clue
      {
        const { ctx, p } = await page(b, U + "country.html#day-12", { storage: fresh("dailycity:country:v1") });
        await p.waitForFunction(() => window.__WORLD);
        const c0 = await p.evaluate(() => document.querySelectorAll("#clues li").length);
        await p.evaluate(() => __lf.confirmAt([((__lf.P.lon + 180) % 360) - 180, -__lf.P.lat])); await p.waitForTimeout(1500);
        const r = await p.evaluate(() => ({ name: __lf.P.city, clues: document.querySelectorAll("#clues li").length, pts: document.querySelector("#score").textContent }));
        check(r.name === "Israel" && r.clues === c0 && r.pts === "850", "review: country No. 12 keeps its answer and old rules (a miss: -150, no clue)", JSON.stringify([c0, r]));
        // the languages clue says its label once, for eyes and for screen readers
        for (let k = 1; k < 3; k++) { await p.evaluate((k) => __lf.confirmAt([((__lf.P.lon + 180 - 25 * k) % 360) - 180, -__lf.P.lat]), k); await p.waitForTimeout(1900); }
        const lang = await p.evaluate(() => [...document.querySelectorAll("#clues .tx")].map((x) => x.textContent).find((t) => /Hebrew/.test(t)));
        check(lang === "Languages: Hebrew and Arabic", "review: the languages clue reads 'Languages: Hebrew and Arabic' once", lang);
        // one name: the share says Mystery country, the header says No. 12, and the link is unchanged
        const sh = await p.evaluate(() => ({ share: document.querySelector("#endBody .share").textContent, num: document.querySelector("#num").textContent }));
        check(sh.share.startsWith("Mapelago Mystery country No. 12 \u{1F422} ") && /mapelago\.com\/country\.html#(c-12-|b-mn-12-)/.test(sh.share) && /^No\. 12 · [a-z ]+$/.test(sh.num) && !/Countries/.test(sh.share), "review: the share and the header say Mystery country / No. 12", JSON.stringify(sh));
        await ctx.close();
      }
      for (const link of ["#c-12-640-2", "#b-mn-12-0-640"]) {
        const { ctx, p } = await page(b, U + "country.html" + link, { storage: fresh("dailycity:country:v1"), ...today12, wait: 900 });
        const t = await p.evaluate(() => document.body.innerText);
        check(/A friend scored 640/.test(t), `review: an old share link still works (${link})`);
        await ctx.close();
      }
      // the next-clue wording is the city's
      {
        const { ctx, p } = await page(b, U + "country.html#day-14", { storage: fresh("dailycity:country:v1") });
        const lines = [await p.textContent("#nextClue")];
        await p.keyboard.press("ArrowUp"); await p.keyboard.press("ArrowLeft"); await p.keyboard.press("ArrowDown");
        lines.push(await p.textContent("#nextClue"), await p.textContent("#coachText"));
        const body = await p.evaluate(() => document.documentElement.innerHTML);
        check(/^Next clue: make an? \d+$/.test(lines[0]) && lines.some((l) => /make an 8/.test(l)) && /Next clue: make an? \d+\./.test(lines[2]) && !/Next clue at|comes at/.test(body), "review: country says 'Next clue: make an 8', like the city", JSON.stringify(lines));
        await ctx.close();
      }
      // Past countries: today's player can play any earlier number, in its own save
      {
        const { ctx, p } = await page(b, U + "country.html", { storage: fresh("dailycity:country:v1"), ...today12, wait: 900 });
        await p.click("#pastCountries"); await p.waitForTimeout(200);
        const list = await p.evaluate(() => [...document.querySelectorAll("#mxPastList a")].map((a) => a.getAttribute("href")));
        check(list.length === 11 && list[0] === "#past-11" && list[10] === "#past-1" && (await p.isVisible("#mxPast")), "review: Past countries lists No. 11 to No. 1", list.join());
        await p.keyboard.press("Escape"); await p.waitForTimeout(100);
        check(!(await p.isVisible("#mxPast")), "review: the Past countries list closes with Escape");
        await p.evaluate(() => (location.hash = "#past-5")); await p.waitForTimeout(1200); await p.waitForFunction(() => window.__WORLD);
        const p5 = await ctx.newPage(); await p5.goto(U + "country.html#day-5", { waitUntil: "domcontentloaded" }); await p5.waitForFunction(() => window.__lf);
        const g5 = await p5.evaluate(() => __lf.P.city); await p5.close();
        const a = await p.evaluate(() => ({ num: document.querySelector("#num").textContent, ban: !document.querySelector("#arcBan").hidden, name: __lf.P.city }));
        check(/^No\. 5 · [a-z ]+ · archive$/.test(a.num) && a.ban && a.name === g5, "review: #past-5 plays No. 5, marked as the archive", JSON.stringify([a, g5]));
        await p.evaluate(() => __lf.confirmAt(__lf.home())); await p.waitForTimeout(3500);
        const s = await p.evaluate(() => ({ main: JSON.parse(localStorage.getItem("dailycity:country:v1")), arc: JSON.parse(localStorage.getItem("dailycity:country:archive:v1")), share: document.querySelector("#endBody .share").textContent }));
        check(!Object.keys(s.main.results).length && !s.main.games[5] && s.arc.results[5] && s.arc.results[5].won && s.share.startsWith("Mapelago Mystery country No. 5 (archive) \u{1F422}"), "review: an archive round saves apart and never touches results or streaks", JSON.stringify([Object.keys(s.main.results), s.arc && s.arc.results, s.share.split("\n")[0]]));
        check(!p.errs.length, "review: Past countries, no errors", p.errs.join("; "));
        await ctx.close();
      }
    }
    // ---- end mx-review ----

    // ---- mx-teachers: the For teachers page (teachers/index.html, review/teachers-menu-patch.py) ----
    {
      for (const width of [375, 1440]) {
        const { ctx, p } = await page(b, U + "teachers/", { ctx: { viewport: { width, height: 900 }, isMobile: width < 500, hasTouch: width < 500 }, wait: 800 });
        const r = await p.evaluate(() => ({ h1: document.querySelector("h1").textContent, over: document.documentElement.scrollWidth > innerWidth + 1, links: [...document.querySelectorAll("main a")].map((a) => a.getAttribute("href")) }));
        check(!p.errs.length && r.h1 === "Mapelago for teachers" && !r.over, `teachers page loads cleanly at ${width} px, no sideways scroll`, p.errs.join("; ") + JSON.stringify(r.over));
        check(["../how-to-play/", "../privacy/"].every((h) => r.links.includes(h)), `teachers page links to How to play and Privacy (${width} px)`);
        await ctx.close();
      }
      const t = fs.readFileSync(path.join(__dirname, "../teachers/index.html"), "utf8").replace(/<[^>]+>/g, " ");
      check(["no accounts", "no ads", "no cookies", "Nothing to install", "same puzzles", "projector", "student devices", "offline", "Daily Voyage", "Crossings", "Ballast", "Atlas", "Scale", "Borders", "Capitals", "history", "Place"].every((w) => t.includes(w)), "teachers page says what it promised");
      const pages = ["index.html", "country.html", "bigger.html", "bigger-city.html", "bigger-country.html", "voyage.html", "fathoms.html", "stamps.html", "crossings.html", "history.html", "hints.html", "offline.html", "about/index.html", "privacy/index.html", "how-to-play/index.html", "games/index.html", "teachers/index.html"];
      const missing = pages.filter((f) => { const s = fs.readFileSync(path.join(__dirname, "..", f), "utf8"); return (s.match(/href="(?:\.\.?\/)?teachers\/"[^>]*>For teachers<\/a>/g) || []).length !== 1; });
      check(!missing.length, "every page's menu has For teachers, once", missing.join());
      check(/<loc>https:\/\/mapelago\.com\/teachers\/<\/loc>/.test(fs.readFileSync(path.join(__dirname, "../sitemap.xml"), "utf8")), "sitemap lists the teachers page");
    }
    // ---- end mx-teachers ----

    // 8. a game in progress survives midnight
    {
      const { ctx, p } = await page(b, U + "city.html", { clock: new Date("2026-11-25T23:59:30"), ctx: { timezoneId: "Europe/London" } });
      for (const k of ["ArrowUp", "ArrowRight", "ArrowUp"]) await p.keyboard.press(k);
      const before = await p.textContent("#num");
      await p.clock.runFor(60000); await p.waitForTimeout(300);
      check(before === (await p.textContent("#num")) && (await p.locator("#newDay").isVisible()), "city: an unfinished round survives midnight with a banner");
      await ctx.close();
    }
    // 10. after a missed pin opens a clue early, "Next clue: make a N" matches the highlighted locked slot
    {
      const { ctx, p } = await page(b, U + "city.html#day-12", { storage: { "dailycity:v2": '{"games":{},"results":{},"seenHelp":true}' } });
      await p.waitForFunction(() => window.__WORLD);
      const read = () => p.evaluate(() => ({ label: (document.querySelector("#nextClue").textContent.match(/\d+/) || [""])[0], slot: (document.querySelector("#track .upnext") || {}).textContent, open: document.querySelectorAll("#clues li").length }));
      const before = await read();
      await p.evaluate(() => __lf.confirmAt([((__lf.P.lon + 180) % 360) - 180, -__lf.P.lat])); await p.waitForTimeout(1500);
      const after = await read();
      check(after.open === before.open + 1, "missed pin opens the next clue", JSON.stringify([before, after]));
      check(after.label && after.label === after.slot, "next-clue label matches the highlighted slot after a missed pin", JSON.stringify(after));
      const ladder = await p.evaluate(() => [...document.querySelectorAll("#track li")].map((l) => l.textContent));
      const nums = ladder.filter((x) => /^\d+$/.test(x));
      check(new Set(nums).size === nums.length && ladder.includes("\u{1F4CD}"), "the clue ladder never repeats a number; a pin marks the clue a miss opened", ladder.join(","));
      await ctx.close();
    }

    // 11. a save from the live release (0.14.0, recorded on that version) loads with its results, streaks and round in progress
    {
      const live = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures/save-from-v0.14.json"), "utf8"));
      const { ctx, p } = await page(b, U + "city.html#day-12", { storage: live, clock: new Date("2026-11-25T12:00:00"), wait: 1200 });
      const r = await p.evaluate(() => ({ moves: document.querySelector("#swipes").textContent, info: MXS.info().map((s) => [s.game.id, s.cur, s.played]) }));
      check(r.moves === "3", "0.14.0 save: today's mystery city round in progress replays (3 moves)", r.moves);
      const city = r.info.find((x) => x[0] === "city"), country = r.info.find((x) => x[0] === "country");
      check(city && city[1] >= 3 && city[2] >= 3 && !country, "0.14.0 save: streaks kept, as one Mystery streak (city 3, country 2)", JSON.stringify(r.info));
      await p.evaluate(() => (location.hash = "#day-11")); await p.waitForTimeout(1200);
      check((await p.evaluate(() => __lf.S().score)) === 1000, "0.14.0 save: a finished day keeps its score");
      check(!p.errs.length, "0.14.0 save: no errors", p.errs.join("; "));
      await ctx.close();
    }

    // 12. Quick mode for the mystery city: no tiles, a clue per missed pin, five pins, scored by the pin that finds it
    {
      const { ctx, p } = await page(b, U + "city.html#day-12", { storage: { "dailycity:v2": '{"games":{},"results":{},"seenHelp":true}', "dailycity:coach": "1" }, clock: new Date("2026-11-25T12:00:00") }); // on No. 12's own day, so it counts for the streak
      await p.waitForFunction(() => window.__WORLD);
      check(await p.isVisible("#mxMode"), "quick mode: the mode choice shows before the first move");
      await p.click('#mxMode [data-m="quick"]');
      await p.keyboard.press("ArrowUp");
      const s0 = await p.evaluate(() => ({ moves: document.querySelector("#swipes").textContent, clues: document.querySelectorAll("#clues li").length, board: getComputedStyle(document.querySelector("#board")).display }));
      check(s0.moves === "0" && s0.clues === 1 && s0.board === "none", "quick mode: one clue, no board, arrows do nothing", JSON.stringify(s0));
      for (const o of [40, 20]) { await p.evaluate((o) => __lf.confirmAt([__lf.P.lon + o, __lf.P.lat]), o); await p.waitForTimeout(1600); }
      check((await p.evaluate(() => document.querySelectorAll("#clues li").length)) === 3 && !(await p.isVisible("#mxMode")), "quick mode: each miss opens a clue; the choice is locked once you've pinned");
      await p.evaluate(() => __lf.confirmAt([__lf.P.lon, __lf.P.lat])); await p.waitForTimeout(2600);
      const r = await p.evaluate(() => ({ res: JSON.parse(localStorage.getItem("dailycity:v2")).results[12], share: document.querySelector("#endBody .share").textContent, streak: MXS.info().find((x) => x.game.id === "city").cur }));
      check(r.res.q === 1 && r.res.score === 600 && r.res.pins === 3 && r.streak === 1, "quick mode: found on pin 3 scores 600, counts for the streak", JSON.stringify(r.res));
      check(/quick mode/.test(r.share) && /Found in 3\/5 pins/.test(r.share), "quick mode: the share says the mode and 3/5", r.share);
      await ctx.close();
      // a tile round already started stays a tile round, even if the player last chose quick
      const t = await page(b, U + "city.html#day-12", { storage: { "dailycity:v2": '{"games":{"12":{"moves":"U","pins":[],"done":false,"won":false,"score":0,"r":3}},"results":{},"seenHelp":true}', "dailycity:mode": "quick", "dailycity:coach": "1" } });
      check(!(await t.p.evaluate(() => document.documentElement.classList.contains("mx-quick"))) && !(await t.p.isVisible("#mxMode")), "quick mode: never switches a round already started");
      await t.ctx.close();
    }

    // ---- bigcountry: Bigger country? reveal, runs and end card (review/bigcountry-merge-notes.md) ----
    {
      const BC = "dailycity:bigcountry:v1", fresh = { [BC]: '{"results":{},"game":null}' };
      // the area of an SVG path made of M/L/Z, in drawing units
      const drawn = () => [...document.querySelectorAll("#bcReveal .bcs .sh")].map((g) => {
        const d = (g.querySelector("path") || { getAttribute: () => "" }).getAttribute("d");
        return d.split("Z").filter(Boolean).reduce((t, seg) => {
          const q = seg.replace("M", "").split("L").map((s) => s.trim().split(" ").map(Number)); let a = 0;
          for (let i = 0; i < q.length; i++) { const [x0, y0] = q[i], [x1, y1] = q[(i + 1) % q.length]; a += x0 * y1 - x1 * y0; }
          return t + Math.abs(a) / 2;
        }, 0);
      });
      // a whole day at phone size (375 px, taps) and desktop size (keyboard only)
      for (const desktop of [false, true]) {
        const size = desktop ? "desktop" : "phone";
        const { ctx, p } = await page(b, U + "bigger-country.html#day-12", { desktop, storage: fresh, clock: new Date("2026-11-25T12:00:00"), ctx: desktop ? {} : { viewport: { width: 375, height: 667 } } });
        const outside = []; p.on("request", (r) => { if (!r.url().startsWith(U)) outside.push(r.url()); });
        await p.waitForFunction(() => window.MX && MX.play && window.__big);
        await p.evaluate(() => MXShapes.load()); await p.waitForFunction(() => window.__WORLD);
        const P = await p.evaluate(() => __big.S().pairs.map((x) => x.map((c) => c.pop)));
        const right = P.map((x) => (x[0] >= x[1] ? 0 : 1));
        const plan = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => (i === 5 ? 1 - right[i] : right[i])); // one wrong pick, at round 6
        const seen = [];
        if (desktop) await p.focus("#pick0");
        for (let i = 0; i < 10; i++) {
          await p.waitForTimeout(350);
          if (desktop) { if (plan[i] === 1) await p.keyboard.press("Tab"); await p.keyboard.press("Enter"); }
          else await p.tap("#pick" + plan[i]);
          await p.waitForSelector("#bcNext", { state: "visible", timeout: 4000 });
          seen.push(await p.evaluate(() => ({ run: document.querySelector("#bcRun b").textContent, shapes: document.querySelectorAll("#bcReveal .bcs .sh").length, real: document.querySelector("#bcReveal .bcs").getAttribute("data-real"),
            ratio: document.querySelector("#bcReveal .bcratio").textContent, focus: document.activeElement.id, wide: document.documentElement.scrollWidth })));
          await p.waitForTimeout(300);
          if (desktop) await p.keyboard.press("Enter"); else await p.tap("#bcNext");
          await p.waitForTimeout(150);
          if (desktop && i < 9) check((await p.evaluate(() => document.activeElement.id)) === "pick0", `bigcountry ${size}: focus returns to the first card after round ${i + 1}`);
        }
        const runs = plan.map((_, i) => { let r = 0; for (let j = 0; j <= i; j++) r = plan[j] === right[j] ? r + 1 : 0; return String(r); });
        check(seen.every((s) => s.shapes === 2 && s.real === "1"), `bigcountry ${size}: every reveal draws both outlines`, JSON.stringify(seen.map((s) => [s.shapes, s.real])));
        check(JSON.stringify(seen.map((s) => s.run)) === JSON.stringify(runs), `bigcountry ${size}: the run counter counts right answers in a row`, JSON.stringify([seen.map((s) => s.run), runs]));
        check(seen.every((s) => /^\S.* is (\d[\d,.]*× the size of|\d+% bigger than|a whisker bigger than) \S/.test(s.ratio)), `bigcountry ${size}: every reveal says how much bigger`, seen.map((s) => s.ratio).join(" | "));
        if (desktop) check(seen.every((s) => s.focus === "bcNext"), "bigcountry desktop: keyboard play moves focus to Next and does not hurry on", JSON.stringify(seen.map((s) => s.focus)));
        else check(seen.every((s) => s.wide <= 375), "bigcountry phone: nothing wider than a 375 px screen", JSON.stringify(seen.map((s) => s.wide)));
        await p.waitForTimeout(400);
        const end = await p.evaluate((BC) => ({ done: !document.querySelector("#done").hidden, score: document.querySelector("#bigScore").textContent, save: JSON.parse(localStorage.getItem(BC)),
          tiles: [...document.querySelectorAll(".bctile")].map((t) => t.querySelectorAll("svg[data-i] .sh").length), share: document.querySelector("#shareText").textContent,
          best: document.querySelector("#bcBest").textContent, streak: MXS.info().find((x) => x.game.id === "daily").cur /* a Daily Voyage stop from 0.15.78 */ }), BC);
        check(end.done && end.score === "9" && JSON.stringify(end.save) === JSON.stringify({ results: { 12: { score: 9, picks: plan } }, game: null }), `bigcountry ${size}: the day ends at 9/10 and saves exactly as before`, JSON.stringify([end.score, end.save]));
        check(end.tiles.length === 10 && end.tiles.every((n) => n === 2), `bigcountry ${size}: the end card strip shows all ten pairs`, JSON.stringify(end.tiles));
        const lines = end.share.split("\n");
        check(lines.length === 4 && /^Mapelago Bigger country\? No\. 12 \u{1F422} 9\/10$/u.test(lines[0]) && lines[1] === "✅".repeat(5) + "❌" + "✅".repeat(4) && lines[2] === "Best run: 5"
          && /^Can you beat 9\? mapelago\.com\/bigger-country\.html#b-bn-12-0-9$/.test(lines[3]) && end.best === "5" && end.streak === 1, `bigcountry ${size}: share text and beat-my-score link`, JSON.stringify([end.share, end.best, end.streak]));
        await p.click(".bctile[data-i='8']"); await p.waitForTimeout(300);
        check(!(await p.isHidden("#bcDetail")) && (await p.evaluate(() => document.querySelectorAll("#bcDetail .bcs .sh").length)) === 2 && (await p.getAttribute(".bctile[data-i='8']", "aria-expanded")) === "true", `bigcountry ${size}: a tile opens that pair's reveal again`);
        check(!outside.length, `bigcountry ${size}: loads nothing from other sites`, outside.join(" "));
        check(!p.errs.length, `bigcountry ${size}: no errors`, p.errs.join("; "));
        await ctx.close();
      }
      // the true-scale ratio for a known pair: No. 12, round 4 is Finland and Belize (Finland is 14.5x Belize).
      // Finland sits at 60-70 degrees north; a plain latitude-longitude map would draw it about twice too big.
      {
        const { ctx, p } = await page(b, U + "bigger-country.html#day-12", { storage: { [BC]: '{"results":{},"game":{"n":12,"picks":[0,0,0]}}' } });
        await p.evaluate(() => MXShapes.load()); await p.waitForFunction(() => window.__WORLD); await p.waitForTimeout(300);
        await p.click("#pick0"); await p.waitForSelector("#bcNext", { state: "visible" }); await p.waitForTimeout(900); // the ratio counts up first
        const r = await p.evaluate((f) => ({ names: [...document.querySelectorAll("#bcReveal .bclab b")].map((x) => x.textContent), ratio: document.querySelector("#bcReveal .bcratio").textContent,
          areas: [...document.querySelectorAll("#bcReveal .bclab span")].map((x) => x.textContent), drawn: eval(f)() }), "(" + drawn.toString() + ")");
        check(JSON.stringify(r.names) === '["Finland","Belize"]' && r.ratio === "Finland is 15× the size of Belize" && r.areas[0] === "330,000 km²" && r.areas[1] === "22,800 km²", "bigcountry: Finland and Belize, \"Finland is 15× the size of Belize\"", JSON.stringify(r));
        const q = r.drawn[0] / r.drawn[1];
        check(Math.abs(q / 14.514 - 1) < 0.03, "bigcountry: drawn at true scale, Finland's outline covers 14.5 times Belize's (equal-area)", q.toFixed(2));
        const a = await p.evaluate(() => { const o = MxBC.outline(246), j = __big.S().pairs[3][0]; return [o.area, j.pop, MxBC.outline(36).area]; });
        check(Math.abs(a[0] / a[1] - 1) < 0.02 && a[2] > 7e6, "bigcountry: outline areas match the official figures (Finland), and Australia is Australia", JSON.stringify(a));
        check((await p.evaluate(() => document.querySelector("#say").textContent)) === "Right. Finland is 15 times the size of Belize: about 330,000 km² against about 22,800 km².", "bigcountry: the screen reader hears the verdict and the ratio");
        await ctx.close();
      }
      // close pairs race before the verdict, and a muted player hears nothing (No. 14, eight right so far)
      const right14 = await (async () => { const { ctx, p } = await page(b, U + "bigger-country.html#day-14", { storage: fresh }); const r = await p.evaluate(() => __big.S().pairs.map((x) => (x[0].pop > x[1].pop ? 0 : 1))); await ctx.close(); return r; })();
      for (const muted of [true, false]) {
        const { ctx, p } = await page(b, U + "bigger-country.html#day-14", { storage: { [BC]: JSON.stringify({ results: {}, game: { n: 14, picks: right14.slice(0, 8) } }), "dailycity:sound": muted ? "off" : "on" } });
        await p.evaluate(() => { window.__ac = 0; const A = window.AudioContext; window.AudioContext = function () { window.__ac++; return new A(); }; });
        await p.waitForFunction(() => window.MX && MX.play); await p.waitForTimeout(300);
        check(/^(Close call|Very close)$/.test(await p.textContent("#bcHeat")) && (await p.isVisible("#bcHeat")) && (await p.evaluate(() => document.querySelectorAll("#dots li.close").length)) >= 2, `bigcountry: round 9 is flagged as a close call`, await p.textContent("#bcHeat"));
        await p.click("#pick" + right14[8]); await p.waitForTimeout(300);
        const mid = await p.evaluate(() => ({ verdict: !!document.querySelector(".pick.right,.pick.wrong,.pick.big"), run: document.querySelector("#bcRun b").textContent }));
        await p.waitForTimeout(1000);
        const after = await p.evaluate(() => ({ verdict: !!document.querySelector(".pick.right"), run: document.querySelector("#bcRun b").textContent, ac: window.__ac }));
        if (muted) check(!mid.verdict && mid.run === "8" && after.verdict && after.run === "9", "bigcountry: on a close pair the verdict waits for the race", JSON.stringify([mid, after]));
        check(muted ? after.ac === 0 : after.ac > 0, `bigcountry: sound ${muted ? "stays off when muted" : "plays when on"}`, String(after.ac));
        check(!!(await p.$("#soundBtn")) && !(await p.$("#pastCities")), "bigcountry: the sound button is there, Past cities is not");
        await ctx.close();
      }
      // saves from releases 0.14.0 and 0.15.0 (recorded on those versions): the round in progress, finished days and the streak
      for (const v of ["0.14", "0.15"]) {
        const live = JSON.parse(fs.readFileSync(path.join(__dirname, `fixtures/bigcountry-save-from-v${v}.json`), "utf8"));
        const { ctx, p } = await page(b, U + "bigger-country.html#day-12", { storage: live, clock: new Date("2026-11-25T12:00:00"), wait: 900 });
        const s = await p.evaluate(() => ({ round: document.querySelector("#bcRound").textContent, dots: [...document.querySelectorAll("#dots li.done")].length, picks: __big.S().picks.join(""),
          run: document.querySelector("#bcRun b").textContent, ok: [0, 1, 2, 3].map((i) => { const x = __big.S().pairs[i]; return (x[0].pop >= x[1].pop ? 0 : 1) === __big.S().picks[i]; }), info: MXS.info().find((x) => x.game.id === "daily") /* a Daily Voyage stop from 0.15.78 */ }));
        let run = 0; s.ok.forEach((o) => { run = o ? run + 1 : 0; });
        check(s.round === "Round 5 of 10" && s.dots === 4 && s.picks === "0110" && s.run === String(run), `${v}.0 bigcountry save: today's round resumes at pair 5 with its run`, JSON.stringify(s));
        check(s.info.cur === 2 && s.info.played === 2, `${v}.0 bigcountry save: streak kept (2)`, JSON.stringify([s.info.cur, s.info.played]));
        for (const [d, sc] of [[11, "4"], [10, "8"]]) {
          await p.evaluate((d) => (location.hash = "#day-" + d), d); await p.waitForTimeout(1000);
          const e = await p.evaluate(() => ({ done: !document.querySelector("#done").hidden, score: document.querySelector("#bigScore").textContent, tiles: document.querySelectorAll(".bctile").length, share: document.querySelector("#shareText").textContent }));
          check(e.done && e.score === sc && e.tiles === 10 && e.share.includes(` ${sc}/10`), `${v}.0 bigcountry save: No. ${d} keeps its score (${sc}) and shows its strip`, JSON.stringify(e));
        }
        check(!p.errs.length, `${v}.0 bigcountry save: no errors`, p.errs.join("; "));
        await ctx.close();
      }
      // a friend's beat-my-score link still lands, and both scores show side by side at the end
      {
        const { ctx, p } = await page(b, U + "bigger-country.html?b=1#b-bn-12-0-5", { storage: { [BC]: '{"results":{},"game":{"n":12,"picks":[0,0,0,0,0,1,1,1,0]}}' }, clock: new Date("2026-11-25T12:00:00"), wait: 900 });
        check(/A friend scored 5 of 10 on today's Bigger country\?/.test(await p.textContent(".mx-beat")), "bigcountry: a beat-my-score link shows the friend's score");
        await p.click("#pick0"); await p.waitForSelector("#bcNext", { state: "visible" }); await p.waitForTimeout(300); await p.click("#bcNext"); await p.waitForTimeout(600);
        const vs = await p.evaluate(() => (document.querySelector(".mx-vs") || {}).innerText || "");
        check(/5/.test(vs) && /10/.test(vs) && /You win/.test(vs), "bigcountry: both scores side by side at the end", vs);
        check(!p.errs.length, "bigcountry beat link: no errors", p.errs.join("; "));
        await ctx.close();
      }
      // the city page keeps its Past cities button now that extras.js is shared
      {
        const { ctx, p } = await page(b, U + "city.html#day-12", { storage: { "dailycity:v2": '{"games":{},"results":{},"seenHelp":true}', "dailycity:coach": "1" } });
        check(!!(await p.$("#pastCities")) && !!(await p.$("#soundBtn")), "city: Past cities and the sound button are still there");
        await ctx.close();
      }
      const sw = fs.readFileSync(path.join(__dirname, "../sw.js"), "utf8");
      check(/"extras\.js\?v=/.test(sw) && /"world\.js\?v=/.test(sw) && /"shapes\.js\?v=/.test(sw), "bigcountry: everything it needs is in the offline copy");
    }
      // "Play more": endless practice in Bigger country? and Bigger city?, which never touches the daily
      for (const [file, key, id] of [["bigger-country.html", "dailycity:bigcountry:v1", "bigcountry"], ["bigger-city.html", "dailycity:bigger:v1", "bigger"]]) {
        const daily = JSON.stringify({ results: { 11: { score: 6, picks: [0, 1, 0, 1, 0, 1, 0, 1, 0, 1] }, 12: { score: 7, picks: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] } }, game: null });
        // not offered before the daily round is finished
        {
          const { ctx, p } = await page(b, U + file + "#day-12", { storage: { [key]: '{"results":{},"game":null}' }, clock: new Date("2026-11-25T12:00:00") });
          check(!(await p.isVisible("#mxprGo")) && !(await p.isVisible("#mxpr")), `${id} practice: not offered until today's ten are done`);
          await ctx.close();
        }
        const { ctx, p } = await page(b, U + file + "#day-12", { storage: { [key]: daily }, clock: new Date("2026-11-25T12:00:00"), ctx: { viewport: { width: 375, height: 667 } }, wait: 800 });
        const snap = () => p.evaluate((k) => ({ keys: Object.keys(localStorage).sort(), save: localStorage.getItem(k), share: document.querySelector("#shareText").textContent,
          info: JSON.stringify(MXS.info().map((s) => [s.game.id, s.cur, s.best, s.played, s.doneToday])) }), key);
        const before = await snap();
        check(await p.isVisible("#mxprGo") && /Practice/.test(await p.textContent(".mxpr-cta")), `${id} practice: "Play more" on the end card, labelled as practice`);
        await p.tap("#mxprGo"); await p.waitForTimeout(400);
        check(await p.isVisible("#mxpr") && !(await p.isVisible("#done")) && (await p.textContent(".mxpr-tag")) === "Practice" && /Doesn't count toward today's score, your streaks or your stats/.test(await p.textContent("#mxpr")), `${id} practice: opens, clearly labelled`);
        // play a run of 11 right, then miss: the run, the best and the closeness follow
        const pairs = [];
        for (let i = 0; i < 12; i++) {
          await p.waitForTimeout(330);
          const two = await p.evaluate(() => [...document.querySelectorAll("#mxprCards .pick")].map((c) => { const n = c.querySelector("b").textContent, w = c.querySelector(".where").textContent; return MxPractice.pool.find((x) => x.name === n && x.country === w).pop; }));
          const big = two[0] > two[1] ? 0 : 1;
          pairs.push(Math.max(...two) / Math.min(...two));
          await p.tap("#mxpr" + (i < 11 ? big : 1 - big));
          await p.waitForSelector("#mxprNext", { state: "visible", timeout: 4000 });
          const r = await p.evaluate(() => ({ run: document.querySelector("#mxprRun b").textContent, best: document.querySelector("#mxprBest").textContent, verdict: document.querySelector("#mxprReveal .bcverdict").textContent,
            shapes: document.querySelectorAll("#mxprReveal .bcs .sh").length, bars: document.querySelectorAll("#mxprReveal .mxpr-bars i").length, ratio: document.querySelector("#mxprReveal .bcratio").textContent }));
          if (i === 0) check(id === "bigcountry" ? r.shapes === 2 : r.bars === 2, `${id} practice: the reveal shows ${id === "bigcountry" ? "both countries at true scale" : "both populations to scale"}`, JSON.stringify(r));
          if (i === 0) check(/^\S.* (is|has) (\d[\d,.]*× the (size|people) of|\d+% (bigger|more people) than) \S/.test(r.ratio), `${id} practice: says how much bigger`, r.ratio);
          if (i < 11) { if (r.run !== String(i + 1)) check(false, `${id} practice: run counts up`, JSON.stringify([i, r])); }
          else check(r.run === "0" && r.best === "11" && r.verdict === "Not this time. Run over at 11.", `${id} practice: a miss ends the run and keeps the best (11)`, JSON.stringify(r));
          await p.waitForTimeout(300); await p.tap("#mxprNext"); await p.waitForTimeout(80);
        }
        check(pairs[0] >= 4 && pairs.slice(9, 12).every((x) => x < 2) && pairs.every((x) => x >= 1.15), `${id} practice: pairs get closer as the run goes on`, pairs.map((x) => x.toFixed(2)).join(" "));
        check((await p.textContent("#mxprN")) === "Pair 1 of this run" && (await p.textContent("#mxprRun b")) === "0", `${id} practice: a new run starts after a miss`);
        await p.tap("#mxprBack"); await p.waitForTimeout(300);
        const after = await snap();
        check(after.save === before.save && after.share === before.share && after.info === before.info, `${id} practice: today's result, share text, streaks and stats are untouched`, JSON.stringify([before.info, after.info]));
        check(JSON.stringify(after.keys) === JSON.stringify(before.keys.concat(`dailycity:${id}:practice`).sort()) && (await p.evaluate((id) => localStorage.getItem(`dailycity:${id}:practice`), id)) === "[11]", `${id} practice: only its own best run is saved`, JSON.stringify(after.keys));
        check(await p.isVisible("#done") && (await p.textContent("#mxprGoBest")) === "Your best practice run: 11 in a row." && (await p.evaluate(() => document.activeElement.id)) === "mxprGo", `${id} practice: back to today's result`);
        check(!p.errs.length, `${id} practice: no errors`, p.errs.join("; "));
        await ctx.close();
        // by keyboard at desktop size; the best run is remembered; the daily schedule never moves
        const k = await page(b, U + file + "#day-12", { desktop: true, storage: { [key]: daily, [`dailycity:${id}:practice`]: "[11]" }, clock: new Date("2026-11-25T12:00:00") });
        const pairs12 = await k.p.evaluate(() => JSON.stringify(__big.S().pairs.map((x) => x.map((c) => c.name))));
        await k.p.focus("#mxprGo"); await k.p.keyboard.press("Enter"); await k.p.waitForTimeout(400);
        check((await k.p.evaluate(() => document.activeElement.id)) === "mxpr0" && (await k.p.textContent("#mxprBest")) === "11", `${id} practice: keyboard opens it on the first card, best run remembered`);
        await k.p.keyboard.press("Enter"); await k.p.waitForSelector("#mxprNext", { state: "visible", timeout: 4000 });
        check((await k.p.evaluate(() => document.activeElement.id)) === "mxprNext", `${id} practice: keyboard play moves focus to Next`);
        await k.p.waitForTimeout(300); await k.p.keyboard.press("Enter"); await k.p.waitForTimeout(200);
        check((await k.p.evaluate(() => document.activeElement.id)) === "mxpr0" && (await k.p.evaluate(() => JSON.stringify(__big.S().pairs.map((x) => x.map((c) => c.name))))) === pairs12, `${id} practice: on to the next pair; today's pairs unchanged`);
        check(!k.p.errs.length, `${id} practice desktop: no errors`, k.p.errs.join("; "));
        await k.ctx.close();
      }
      check(fs.readFileSync(path.join(__dirname, "../bigger-city.html"), "utf8").match(/<script>\n\/\* bigcountry-practice:[\s\S]*?<\/script>/)[0] === fs.readFileSync(path.join(__dirname, "../bigger-country.html"), "utf8").match(/<script>\n\/\* bigcountry-practice:[\s\S]*?<\/script>/)[0], "practice: the same code in both games");
    // ---- the review fixes: official areas, close last pairs, waiting for the tap, your pick, stats, checked city figures ----
    {
      const fresh = { "dailycity:bigcountry:v1": '{"results":{},"game":null}' };
      {
        // Bigger country?: from No. 14 every area is the Factbook's total area, Morocco is out, the last two pairs are within 20%
        const seen = { wrong: [], wide: [], morocco: 0, n: 0 };
        const q = await page(b, U + "bigger-country.html#day-14", { storage: fresh });
        for (let d = 14; d <= 16; d++) { // from No. 17 the pairs are Bigger?'s (tested with it)
          await q.p.goto(U + "bigger-country.html?d=" + d + "#day-" + d, { waitUntil: "domcontentloaded" }); await q.p.waitForFunction(() => window.__big);
          const x = await q.p.evaluate((d) => { const P = __big.S().pairs, A = MxBC.areas; return { bad: P.flat().filter((c) => (d >= 17 ? MXA.byCid[c.cid].area : A[c.cid]) !== c.pop).map((c) => c.name).concat(d >= 17 && P.some((t) => MXAclose(t[0], t[1])) ? ["a pair too close to call"] : []), morocco: P.flat().some((c) => c.name === "Morocco"), last: P.slice(8).map((t) => Math.max(t[0].pop, t[1].pop) / Math.min(t[0].pop, t[1].pop)) }; }, d);
          seen.wrong.push(...x.bad); if (x.morocco) seen.morocco++; if (d < 17 ? x.last.some((v) => v > 1.2 || v < 1.04) : (x.last[1] > 1.27 || x.last[1] < 1.1 || x.last[0] > 1.37 || x.last[0] < 1.1)) seen.wide.push(d + ":" + x.last.map((v) => v.toFixed(2))); seen.n++;
        }
        check(!seen.wrong.length && !seen.morocco, "bigcountry: every area is sourced (CIA World Factbook for Nos. 14-16, the UN Demographic Yearbook from No. 17), Morocco left out, no pair too close to call", JSON.stringify(seen.wrong.slice(0, 5)));
        check(!seen.wide.length && seen.n === 3, "bigcountry: the last two pairs are close (within 20%, Nos. 14 to 16)", seen.wide.join(" "));
        await q.p.goto(U + "bigger-country.html?d=12#day-12", { waitUntil: "domcontentloaded" }); await q.p.waitForFunction(() => window.__big);
        check((await q.p.evaluate(() => __big.S().pairs[0][0].pop)) === 2322794, "bigcountry: No. 12 keeps the figures it was played with");
        check(!q.p.errs.length, "bigcountry official areas: no errors", q.p.errs.join("; "));
        await q.ctx.close();
      }
      {
        // the reveal waits for the tap, and the next pair takes the focus; the share line about close pairs is true
        const { ctx, p } = await page(b, U + "bigger-country.html#day-14", { storage: fresh, clock: new Date("2026-11-27T12:00:00"), ctx: { viewport: { width: 375, height: 667 } } });
        await p.waitForTimeout(300); await p.tap("#pick0"); await p.waitForSelector("#bcNext", { state: "visible" });
        await p.waitForTimeout(5000);
        check(await p.isVisible("#bcNext") && (await p.evaluate(() => !document.querySelector("#bcNext i"))), "bigcountry: the reveal stays until the player taps Next");
        await p.tap("#bcNext"); await p.waitForTimeout(200);
        check((await p.evaluate(() => document.activeElement.id)) === "pick0" && (await p.textContent("#bcRound")) === "Round 2 of 10", "bigcountry: after Next, focus is on the new pair");
        for (let i = 1; i < 10; i++) { await p.waitForTimeout(320); await p.tap("#pick1"); await p.waitForSelector("#bcNext", { state: "visible" }); await p.waitForTimeout(320); await p.tap("#bcNext"); }
        await p.waitForTimeout(500);
        const e = await p.evaluate(() => ({ last: document.querySelector("#shareText").textContent.split("\n").pop(), picks: [...document.querySelectorAll("#recap li")].map((li) => li.querySelectorAll(".mxpick").length), save: JSON.parse(localStorage.getItem("dailycity:bigcountry:v1")).results[14].picks }));
        check(/^The last pairs are close\./.test(e.last), "bigcountry: \"The last pairs are close\" when they were", e.last);
        check(e.picks.length === 10 && e.picks.every((n) => n === 1), "bigcountry: the result list marks your own pick in every pair", JSON.stringify(e.picks));
        const mine = await p.evaluate(() => [...document.querySelectorAll("#recap li")].map((li) => li.querySelector(".mxpick").parentElement.querySelector("b") ? 1 : 0));
        const names = await p.evaluate(() => [...document.querySelectorAll("#recap li")].map((li) => { const t = li.innerText; return t.split("\n").find((l) => /your pick/.test(l)).split(",")[0]; }));
        const pairs = await p.evaluate(() => __big.S().pairs.map((x) => x.map((c) => c.name)));
        check(names.every((n, i) => n === pairs[i][e.save[i]]), "bigcountry: the marked pick is the country you tapped", JSON.stringify(names));
        check(!p.errs.length, "bigcountry wait for the tap: no errors", p.errs.join("; "));
        await ctx.close();
      }
      // stats panels: played, average, streak, best streak and the spread, from the save
      for (const [file, key, id] of [["bigger-country.html", "dailycity:bigcountry:v1", "bigcountry"], ["bigger-city.html", "dailycity:bigger:v1", "bigger"]]) {
        const save = { results: { 9: { score: 10, picks: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] }, 10: { score: 7, picks: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] }, 11: { score: 8, picks: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] } }, game: null };
        const { ctx, p } = await page(b, U + file + "#day-11", { storage: { [key]: JSON.stringify(save) }, clock: new Date("2026-11-24T12:00:00"), wait: 900 });
        const s = await p.evaluate(() => ({ nums: [...document.querySelectorAll("#mxStats .stats b")].map((x) => x.textContent), rows: [...document.querySelectorAll("#mxStats .hrow")].map((r) => r.firstChild.textContent + "=" + r.querySelector(".hbar").lastChild.textContent), title: document.querySelector("#mxStatsH").textContent }));
        check(s.title === "Your stats" && JSON.stringify(s.nums) === '["3","8.3","3","3"]', `${id}: stats panel (played 3, average 8.3, streak 3, best 3)`, JSON.stringify(s));
        check(s.rows.join(" ") === "10/10=1 9/10=0 8/10=1 7/10=1 6/10=0 5/10=0", `${id}: score spread`, s.rows.join(" "));
        check(!p.errs.length, `${id} stats: no errors`, p.errs.join("; "));
        await ctx.close();
      }
      {
        // Bigger city?: checked figures, real cities with English names, no pair within 10%, from No. 14
        const { ctx, p } = await page(b, U + "bigger-city.html#day-14", { storage: { "dailycity:bigger:v1": '{"results":{},"game":null}' } });
        const pool = await p.evaluate(() => MxCity.pool.map((c) => [c.name, c.country, c.pop, c.note || ""]));
        const by = (n, c) => pool.find((x) => x[0] === n && (!c || x[1] === c));
        const gone = ["Göteborg", "Gustavo Adolfo Madero", "Brooklyn", "Kowloon", "Dadonghai", "Cape Town", "Durban", "Brussels", "Asmara", "Mogadishu", "Allahābād", "Nur-Sultan", "Abu Dhabi", "Çankaya", "Iztapalapa", "Soweto", "Yono"];
        check(pool.length === 671 && gone.every((n) => !by(n)), "bigger: from No. 14, 671 cities; districts, unchecked places and old names are gone", JSON.stringify(gone.filter((n) => by(n))));
        check(JSON.stringify(by("Gothenburg")) === '["Gothenburg","Sweden",' + JSON.stringify(by("Gothenburg")[2]) + ',""]' && by("Prayagraj")[2] === 1112544 && by("Astana")[2] === 1638233 && by("Pimpri-Chinchwad") && by("Belagavi") && by("Tanta") && by("Oujda") && by("Nishinomiya"),
          "bigger: renamed cities and common English names (Gothenburg, Prayagraj, Astana, Belagavi, Pimpri-Chinchwad, Tanta...)");
        check(by("Kathmandu")[2] === 845767 && by("Tegucigalpa")[2] === 1199136 && by("Beijing")[3] === "2020" && by("Buenos Aires")[3] === "city proper, 2022" && by("Tokyo")[3] === "23 wards, 2025",
          "bigger: checked figures with their year, and the unit where it matters", JSON.stringify([by("Kathmandu"), by("Buenos Aires"), by("Tokyo")]));
        const bad = [];
        for (let d = 14; d <= 16; d++) {
          await p.goto(U + "bigger-city.html?d=" + d + "#day-" + d, { waitUntil: "domcontentloaded" }); await p.waitForFunction(() => window.__big);
          const x = await p.evaluate(() => __big.S().pairs.map((t) => [t[0].name, t[1].name, Math.max(t[0].pop, t[1].pop) / Math.min(t[0].pop, t[1].pop)]));
          x.forEach((t) => { if (t[2] < 1.1 || !by(t[0]) || !by(t[1])) bad.push(d + ":" + t.join("/")); });
        }
        check(!bad.length, "bigger: Nos. 14 to 16 deal only checked cities, never two within 10%", bad.slice(0, 5).join(" "));
        await p.goto(U + "bigger-city.html?d=12#day-12", { waitUntil: "domcontentloaded" }); await p.waitForFunction(() => window.__big);
        check((await p.evaluate(() => __big.S().pairs[9].map((c) => c.name + " " + c.pop).join(" | "))) === "Kathmandu 1442271 | Tegucigalpa 850848", "bigger: No. 12 stays as played (Kathmandu v Tegucigalpa)");
        // from No. 17: one source (UN WUP 2025, urban areas), only the cities it lists, two surprising ones held back
        await p.goto(U + "bigger.html?d=17#day-17", { waitUntil: "domcontentloaded" }); await p.waitForFunction(() => window.__big);
        const un = await p.evaluate(() => __big.CITY.map((c) => [c.name, c.sub, c.v]));
        const ub = (n) => un.find((x) => x[0] === n);
        check(un.length === 313 && ub("Tokyo")[2] === 33412512 && ub("Jakarta")[2] === 41913860 && !ub("Luxor") && !ub("Nay Pyi Taw") && !ub("Giza") && !ub("Foshan"),
          "bigger: from No. 17, Bigger? plays the 313 UN WUP 2025 cities", JSON.stringify([un.length, ub("Tokyo"), ub("Luxor")]));
        await p.goto(U + "city.html?d=17#day-17", { waitUntil: "domcontentloaded" }); await p.waitForFunction(() => window.__lf);
        const mc = await p.evaluate(() => [__lf.P.city, __lf.P.pop, __lf.P.clues.people, (__lf.P.facts || []).join(" / ")]);
        check(mc[0] === "Bangkok" && mc[1] === 18180280 && /^10 million\+ · /.test(mc[2]) && /About 18,180,280 people live in its urban area \(UN WUP 2025\)/.test(mc[3]), "mystery city: from No. 17 its population clue is the UN figure", JSON.stringify(mc));
        check(!p.errs.length, "bigger data: no errors", p.errs.join("; "));
        await ctx.close();
        // the reveal and the list give the year; the list marks your pick
        const k = await page(b, U + "bigger-city.html#day-14", { storage: { "dailycity:bigger:v1": '{"results":{},"game":null}' }, clock: new Date("2026-11-27T12:00:00") });
        await k.p.waitForTimeout(300); await k.p.click("#pick0"); await k.p.waitForTimeout(300);
        const shown = await k.p.evaluate(() => [...document.querySelectorAll(".pick .pop span")].map((x) => x.textContent));
        check(shown.length === 2 && shown.every((t) => / people( \((.+, )?\d{4}\))?$/.test(t)) && shown.some((t) => /\(\d{4}\)|, \d{4}\)/.test(t)), "bigger: the reveal gives each checked figure's year", JSON.stringify(shown));
        for (let i = 1; i < 10; i++) { await k.p.waitForTimeout(2000); await k.p.click("#pick1"); }
        await k.p.waitForTimeout(2500);
        const e = await k.p.evaluate(() => ({ marks: [...document.querySelectorAll("#recap li")].map((li) => li.querySelectorAll(".mxpick").length), share: document.querySelector("#shareText").textContent }));
        check(e.marks.length === 10 && e.marks.every((n) => n === 1), "bigger: the result list marks your own pick in every pair", JSON.stringify(e.marks));
        check(!k.p.errs.length, "bigger reveal: no errors", k.p.errs.join("; "));
        await k.ctx.close();
      }
    }
    // ---- end review fixes ----
    // ---- end bigcountry ----

    // 13. beat-my-score links: checked strictly, never the answer, side by side at the end
    {
      const { ctx, p } = await page(b, U + "city.html", { storage: { "dailycity:v2": '{"games":{},"results":{},"seenHelp":true}', "dailycity:coach": "1" } });
      const T = await p.evaluate(() => MXS.today());
      const bad = await p.evaluate((T) => ["#b-zz-1-0-5", `#b-mc-${T}-0-1001`, `#b-mc-${T}-2-600`, `#b-bc-${T}-0-11`, `#b-mc-${T}-0-<b>1</b>`, `#b-mc-${T + 2}-0-600`, "#b-mc-0-0-5"].map((h) => MXS.beat.parse(h)), T);
      check(bad.every((x) => x === null), "beat link: unknown games, out-of-range numbers and markup are refused", JSON.stringify(bad));
      check(JSON.stringify(await p.evaluate((T) => MXS.beat.parse(`#b-mc-${T}-1-600`), T)).includes('"score":600'), "beat link: a valid link is read");
      check((await p.evaluate(() => MXS.beat.upgrade("x mapelago.com/#c-12-600-3"))) === "x mapelago.com/#b-mc-12-0-600"
        && (await p.evaluate(() => MXS.beat.upgrade("Found in 3/5 pins, quick mode mapelago.com/#c-12-600-3"))).endsWith("#b-mc-12-1-600")
        && (await p.evaluate(() => MXS.beat.upgrade("mapelago.com/fathoms.html#c-12-4500"))) === "mapelago.com/fathoms.html#b-fa-12-0-4500", "beat link: shares carry game, puzzle, mode and score");
      await ctx.close();
      const c = await page(b, U + "?b=1#b-mc-" + T + "-0-640", { storage: { "dailycity:v2": '{"games":{},"results":{},"seenHelp":true}', "dailycity:coach": "1" } });
      await c.p.waitForFunction(() => window.__WORLD);
      check(/A friend scored 640 points on today's Mystery/.test(await c.p.textContent(".mx-beat")), "beat link: the banner names the score and the game");
      const city = await c.p.evaluate(() => __lf.P.city);
      check(!(await c.p.textContent(".mx-beat")).includes(city), "beat link: the banner never gives the answer");
      await c.p.evaluate(() => __lf.confirmAt([__lf.P.lon, __lf.P.lat])); await c.p.waitForTimeout(3000);
      const vs = await c.p.evaluate(() => (document.querySelector(".mx-vs") || {}).innerText || "");
      check(/640/.test(vs) && /1000/.test(vs) && /You win/.test(vs) && /Send yours back/.test(vs), "beat link: both scores side by side at the end", vs);
      check(/#b-mc-\d+-0-1000$/.test(await c.p.evaluate(() => document.querySelector("#endBody .share").textContent.trim())), "beat link: your own share carries the new link");
      await c.ctx.close();
      const o = await page(b, U + "fathoms.html?b=2#b-fa-" + (T - 3) + "-0-6000", { wait: 900 });
      check(/No\. \d+, an earlier puzzle/.test(await o.p.textContent(".mx-beat")) && (await o.p.getAttribute(".mx-beat a", "href")) === "fathoms.html", "beat link: another day's link says so kindly and offers today's");
      await o.ctx.close();
    }

    // 14. visitor counting (Cloudflare Web Analytics, switched on 25 Nov 2026): the beacon loads on mapelago.com only,
    //     never for Global Privacy Control or Do Not Track, and the privacy page always matches the switch
    {
      const PAGES = ["city.html", "country.html", "bigger.html", "bigger-city.html", "bigger-country.html", "voyage.html", "fathoms.html", "stamps.html", "crossings.html", "privacy/", "about/", "games/"];
      const words = (q) => q.evaluate(() => [MXANALYTICS.on, [...document.querySelectorAll('[data-analytics="on"]')].every((e) => !e.hidden), [...document.querySelectorAll('[data-analytics="off"]')].every((e) => e.hidden), /Cloudflare Web Analytics/.test(document.querySelector("main").innerText), /no tracking scripts/.test(document.querySelector("main").innerText), (document.querySelector("#analyticsSince") || {}).textContent]);
      // switched on, on this machine: nothing is loaded, the wording is the counting wording
      {
        const ctx = await b.newContext(PHONE), hits = [];
        ctx.on("request", (r) => { if (/cloudflareinsights/.test(r.url())) hits.push(r.url()); });
        const p = await ctx.newPage();
        for (const f of PAGES) { await p.goto(U + f, { waitUntil: "load" }); await p.waitForTimeout(120); }
        check(hits.length === 0, "analytics: never counted on localhost", hits.join(" "));
        await p.goto(U + "privacy/", { waitUntil: "load" });
        const w = await words(p);
        check(JSON.stringify(w) === '[true,true,true,true,false,"November 25, 2026"]', "analytics: switched on, the privacy page says what is counted and by whom", JSON.stringify(w));
        await ctx.close();
      }
      // the same pages served as mapelago.com and as a pages.dev preview (the beacon itself is stopped, only recorded)
      const asHost = async (host, init) => {
        const ctx = await b.newContext(PHONE), hits = [];
        if (init) await ctx.addInitScript(init);
        await ctx.route(/cloudflareinsights/, (r) => { hits.push(r.request().url()); r.abort(); });
        await ctx.route(new RegExp("^https?://" + host.replace(/\./g, "\\.") + "/"), async (r) => { const u = new URL(r.request().url()); const res = await r.fetch({ url: U + u.pathname.slice(1) + u.search }); r.fulfill({ response: res }); });
        const p = await ctx.newPage();
        await p.goto("http://" + host + "/bigger-city.html", { waitUntil: "load" }); await p.waitForTimeout(300);
        await p.goto("http://" + host + "/privacy/", { waitUntil: "load" }); await p.waitForTimeout(300);
        const w = await words(p);
        await ctx.close();
        return { hits, w };
      };
      const live = await asHost("mapelago.com");
      check(live.hits.length === 2 && live.hits.every((u) => /static\.cloudflareinsights\.com\/beacon\.min\.js/.test(u)), "analytics: on mapelago.com every page loads the beacon", live.hits.join(" "));
      check(live.w[1] && live.w[3], "analytics: mapelago.com's privacy page shows the counting wording");
      check((await asHost("claude-charming-bardeen-967w.mapelago.pages.dev")).hits.length === 0, "analytics: never on a pages.dev preview");
      check((await asHost("mapelago.com", () => Object.defineProperty(Navigator.prototype, "globalPrivacyControl", { get: () => true }))).hits.length === 0, "analytics: never with Global Privacy Control");
      check((await asHost("mapelago.com", () => Object.defineProperty(Navigator.prototype, "doNotTrack", { get: () => "1" }))).hits.length === 0, "analytics: never with Do Not Track");
      // with the token removed (the off switch), nothing loads and the page promises no tracking
      {
        const ctx = await b.newContext(PHONE), hits = [];
        await ctx.route(/cloudflareinsights/, (r) => { hits.push(r.request().url()); r.abort(); });
        await ctx.route(/^https?:\/\/mapelago\.com\//, async (r) => { const u = new URL(r.request().url()); const res = await r.fetch({ url: U + u.pathname.slice(1) }); r.fulfill({ response: res }); });
        // registered last, so it wins for analytics.js
        await ctx.route(/analytics\.js/, async (route) => { const res = await route.fetch({ url: U + "analytics.js" }); route.fulfill({ response: res, body: (await res.text()).replace(/token: "[0-9a-f]*"/, 'token: ""') }); });
        const p = await ctx.newPage();
        await p.goto("http://mapelago.com/privacy/", { waitUntil: "load" }); await p.waitForTimeout(300);
        const w = await words(p);
        check(hits.length === 0 && w[0] === false && w[4] === true && w[3] === false, "analytics: with an empty token nothing loads and the page says no tracking", JSON.stringify([hits, w]));
        await ctx.close();
      }
      const rules = await (async () => { const c = await b.newContext(); const q = await c.newPage(); await q.goto(U + "privacy/"); const r = await q.evaluate(() => { const a = MXANALYTICS.allowed; return [a("mapelago.com", {}), a("www.mapelago.com", {}), a("localhost", {}), a("x.mapelago.pages.dev", {}), a("mapelago.com", { globalPrivacyControl: true }), a("mapelago.com", { doNotTrack: "1" }), a("mapelago.com", {}, { doNotTrack: "1" })]; }); await c.close(); return r; })();
      check(JSON.stringify(rules) === "[true,true,false,false,false,false,false]", "analytics: the host and privacy rules", JSON.stringify(rules));
      const sw = fs.readFileSync(path.join(__dirname, "../sw.js"), "utf8");
      check(/new URL\(r\.url\)\.origin !== location\.origin\) return/.test(sw) && !/cloudflareinsights/.test(sw.split("const PRE")[1].split("];")[0]), "analytics: the service worker never saves the beacon");
    }

    // 16. Crossings map labels never overlap (No. 12 put Hungary on Ukraine and the two Koreas on each other)
    {
      const { ctx, p } = await page(b, U + "crossings.html#day-12", { wait: 300 });
      await p.waitForFunction(() => window.__WORLD && document.querySelector("#map svg"));
      await p.evaluate(() => { const X = __cross, P = X.P(); X.C.map((_, i) => i).filter((i) => i !== P.from && i !== P.to && X.heat(i) <= 1).slice(0, 6).forEach((i) => X.guess(i)); });
      await p.waitForTimeout(300);
      const n = await p.evaluate(() => { const r = [...document.querySelectorAll("#map text")].map((t) => t.getBoundingClientRect()); let k = 0; for (let i = 0; i < r.length; i++) for (let j = i + 1; j < r.length; j++) { const a = r[i], c = r[j]; if (a.left < c.right && a.right > c.left && a.top < c.bottom && a.bottom > c.top) k++; } return [r.length, k]; });
      check(n[0] >= 2 && n[1] === 0, "crossings: no two map labels overlap", JSON.stringify(n));
      await ctx.close();
    }

    // 17. game pages work at addresses without ".html" (mapelago.com/bigger, the previews' /bigger)
    {
      const { ctx, p } = await page(b, U + "bigger?q=1", { wait: 300 });
      const T = await p.evaluate(() => MXS.today());
      await p.goto(U + "bigger?q=2#b-bc-" + T + "-0-7"); await p.waitForTimeout(700);
      check(/A friend scored 7 of 10 on today's Bigger/.test((await p.textContent(".mx-beat").catch(() => "")) || ""), "extensionless address: the beat-my-score banner shows on /bigger");
      await p.goto(U + "fathoms?q=3#c-" + T + "-4000"); await p.waitForTimeout(700);
      check(/A friend scored 4,000 fathoms/.test(await p.evaluate(() => [...document.querySelectorAll(".mx-risk")].map((e) => e.textContent).join(" "))), "extensionless address: the old challenge banner shows on /fathoms");
      await p.goto(U + "index?q=4#b-mc-" + T + "-0-850"); await p.waitForTimeout(900);
      check(/A friend scored 850 points on today's Mystery/.test((await p.textContent(".mx-beat").catch(() => "")) || ""), "extensionless address: /index counts as the mystery city");
      await p.goto(U + "games/"); await p.waitForTimeout(500);
      check(!(await p.evaluate(() => !!document.querySelector(".mx-card.here"))), "a folder page such as /games/ is not mistaken for a game");
      await ctx.close();
    }

    // 18. a save from release 0.15.0 (recorded on that version): quick-mode result, crossings in progress, remembered mode
    {
      const v15 = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures/save-from-v0.15.json"), "utf8"));
      const { ctx, p } = await page(b, U + "city.html#day-12", { storage: v15, clock: new Date("2026-11-25T12:00:00"), wait: 1500 });
      const r = await p.evaluate(() => ({ res: JSON.parse(localStorage.getItem("dailycity:v2")).results[12], city: MXS.info().find((s) => s.game.id === "city"), quick: document.documentElement.classList.contains("mx-quick") }));
      check(r.res.q === 1 && r.res.score === 800 && r.city.cur === 3 && r.quick, "0.15.0 save: the quick-mode day and the 3-day streak are kept", JSON.stringify([r.res, r.city.cur, r.quick]));
      await p.goto(U + "?n=13#day-13"); await p.waitForTimeout(1200);
      check(await p.evaluate(() => document.documentElement.classList.contains("mx-quick")), "0.15.0 save: the remembered quick mode applies to the next day");
      await p.goto(U + "crossings.html#day-12"); await p.waitForTimeout(800);
      check((await p.evaluate(() => __cross.G().steps.map((s) => __cross.name(s.i)).join(","))) === "North Korea", "0.15.0 save: a crossing in progress keeps its guesses");
      check(!p.errs.length, "0.15.0 save: no errors", p.errs.join("; "));
      await ctx.close();
    }

    // 19. Fathoms: Tuvalu is a country (from No. 20), and from No. 20 each day deals seven different kinds of prompt
    {
      let ctx, p, at = -1, kinds = [], sizes = [];
      // one deck from No. 20: at most three of a kind a day, never two of a kind in a row, longest answer list first where that allows
      for (let day = 20; day < 70 && at < 0; day++) {
        if (ctx) await ctx.close();
        ({ ctx, p } = await page(b, U + "fathoms.html?d=" + day + "#day-" + day, { storage: { "dailycity:fathoms:v1": '{"results":{},"game":null}' }, wait: 300 }));
        if (day === 20) { kinds = await p.evaluate(() => __fath.S().prompts.map((x) => x.kind)); sizes = await p.evaluate(() => __fath.S().prompts.map((x) => x.answers.length)); }
        at = await p.evaluate(() => __fath.S().prompts.findIndex((x) => x.answers.includes("TV")));
      }
      const fam = (k) => ({ border: 0, nearby: 0, larger: 1, smaller: 1, within: 2, place: 3, region: 3, tongue: 4, letter: 5, initial: 5 })[k] ?? 6, fams = kinds.map(fam), count = {}; fams.forEach((f) => { count[f] = (count[f] || 0) + 1; });
      check(kinds.length === 7 && Math.max(...Object.values(count)) <= 3 && fams.every((f, i) => !i || f !== fams[i - 1]) && sizes[0] >= sizes[6], "fathoms: No. 20 deals seven prompts, at most three of a kind, never two of a kind in a row, easiest first", kinds.join(",") + " " + sizes.join(","));
      for (let i = 0; i < at; i++) { await p.click("#fpass"); await p.waitForTimeout(150); await p.click("#fnext"); await p.waitForTimeout(150); }
      await p.fill("#fin", "Tuvalu"); await p.waitForTimeout(100); await p.click("#fgo"); await p.waitForTimeout(400);
      const r = await p.evaluate(() => __fath.S());
      check(at >= 0 && r.picks[at] === "TV" && r.total > 0, "fathoms: Tuvalu is accepted as a right answer", JSON.stringify([at, r.picks, r.total]));
      await ctx.close();
      // review fixes: the whole answer list with a reason for each depth, "the" before names that take it, San Marino's capital
      {
        const f = await page(b, U + "fathoms.html#day-20", { storage: { "dailycity:fathoms:v1": '{"results":{},"game":null}' }, wait: 600 });
        const first = await f.p.evaluate(() => __fath.S().prompts[0].answers.length);
        await f.p.click("#fpass"); await f.p.waitForTimeout(300);
        const list = await f.p.evaluate(() => ({ vis: document.querySelector("#allAns").getBoundingClientRect().height > 40, head: (document.querySelector("#allAns .allhead") || {}).textContent, rows: document.querySelectorAll("#allAns li:not(.allhead)").length, why: [...document.querySelectorAll("#allAns small")].map((x) => x.textContent), depth: [...document.querySelectorAll("#allAns li:not(.allhead) b")].map((x) => Number(x.textContent.replace(/,/g, ""))) }));
        check(list.vis && /deepest first/.test(list.head) && list.rows === first && list.depth.every((x, i) => !i || x <= list.depth[i - 1]), "fathoms: after a prompt every right answer is listed, deepest first", JSON.stringify([list.rows, first]));
        check(list.why.length === first && list.why.every((w) => /^$|^one of the ten smallest countries: halfway down$/.test(w)), "fathoms: only the ten smallest countries carry a note (the rule is in the list's heading)", list.why.slice(0, 3).join(" | "));
        const t = await f.p.evaluate(() => [__fath.the("Name a country that borders Democratic Republic of the Congo."), __fath.the("Name a country that covers more land than United Kingdom."), __fath.the("Name a country that borders Chad."), __fath.cap("SM")]);
        check(t[0] === "Name a country that borders the Democratic Republic of the Congo." && / than the United Kingdom\./.test(t[1]) && t[2] === "Name a country that borders Chad." && t[3] === "San Marino", "fathoms: 'borders the Democratic Republic of the Congo'; San Marino's capital is San Marino", JSON.stringify(t));
        await f.ctx.close();
      }
      const o = await page(b, U + "fathoms.html#day-16", { wait: 600 });
      check(!(await o.p.evaluate(() => __fath.S().prompts.some((x) => x.answers.includes("TV")))), "fathoms: days before No. 17 are dealt exactly as before (Tuvalu joins from No. 17)");
      await o.ctx.close();
    }

    // 20. source-checked city facts on the end card (looked up by city, never by puzzle number)
    {
      const ends = {};
      for (const d of [12, 13, 46]) {
        const { ctx, p } = await page(b, U + "city.html#day-" + d, { storage: { "dailycity:v2": '{"games":{},"results":{},"seenHelp":true}', "dailycity:coach": "1" } });
        await p.waitForFunction(() => window.__WORLD);
        await p.evaluate(() => __lf.confirmAt([__lf.P.lon, __lf.P.lat])); await p.waitForTimeout(2600);
        ends[d] = await p.evaluate(() => ({ facts: [...document.querySelectorAll("#endBody .facts li")].map((l) => l.textContent), country: document.querySelector("#endBody .country").textContent }));
        await ctx.close();
      }
      check(ends[13].facts.length === 3 && /bandeng presto/.test(ends[13].facts.join(" ")), "city facts: No. 13 shows its three checked facts", JSON.stringify(ends[13]));
      check(ends[12].facts.length >= 1 && !/bandeng/.test(ends[12].facts.join(" ")), "city facts: a city without checked facts keeps the standard ones");
      check(ends[46].country === "China (Macao SAR)" && /1557/.test(ends[46].facts.join(" ")), "city facts: Macau reads China (Macao SAR)", JSON.stringify(ends[46]));
      const src = fs.readFileSync(path.join(__dirname, "../city.html"), "utf8");
      check(!/"13":\[|No\. 13/.test(src.slice(src.indexOf("var MxCF="), src.indexOf("var MxCF=") + 300)), "city facts: the page keys them by city, not by puzzle number");
    }

    // 21. landmarks for screen readers: exactly one main region on every page (checked with axe-core: no landmark issues left)
    {
      const ctx = await b.newContext(PHONE), p = await ctx.newPage(), bad = [];
      for (const f of ["city.html", "country.html", "bigger.html", "bigger-city.html", "bigger-country.html", "voyage.html", "fathoms.html", "stamps.html", "crossings.html", "dead-reckoning.html", "games/", "privacy/", "about/", "how-to-play/"]) {
        await p.goto(U + f, { waitUntil: "load" }); await p.waitForTimeout(250);
        const r = await p.evaluate(() => [document.querySelectorAll("main,[role=main]").length, document.querySelectorAll("main header,[role=main] > header:not([role=none])").length]);
        if (r[0] !== 1 || r[1]) bad.push(f + " " + JSON.stringify(r));
      }
      check(!bad.length, "landmarks: each page has one main region", bad.join(" | "));
      await ctx.close();
    }

    // 22. the app manifest and the home page's search data know all eleven games
    {
      const m = JSON.parse(fs.readFileSync(path.join(__dirname, "../manifest.webmanifest"), "utf8"));
      const ok = (m.shortcuts || []).every((x) => fs.existsSync(path.join(__dirname, "..", x.url === "./" ? "index.html" : x.url.endsWith("/") ? x.url + "index.html" : x.url)));
      check(ok && m.shortcuts.length >= 3, "manifest: shortcuts point at real pages");
      const home = fs.readFileSync(path.join(__dirname, "../index.html"), "utf8");
      check(/Five free daily geography games: the Daily Voyage[^"]*Crossings[^"]*Mystery[^"]*Ballast and Atlas/.test(home), "home page search data lists the five games (0.15.78)");
    }

    // 23. Crossings speaks in countries: par is the countries between, and the result shows one shortest route
    {
      const { ctx, p } = await page(b, U + "crossings.html#day-12", { wait: 400 });
      const r0 = await p.evaluate(() => [document.querySelector("#par").textContent, __cross.P().par]);
      check(Number(r0[0]) === r0[1] - 1, "crossings: par shows the countries between", JSON.stringify(r0));
      await p.evaluate(() => { const X = __cross, P = X.P(); let x = P.from; while (X.dist[x][P.to] > 1) { x = X.C.map((_, i) => i).find((n) => X.dist[x][n] === 1 && X.dist[n][P.to] === X.dist[x][P.to] - 1); X.guess(x); } });
      await p.waitForTimeout(300);
      const r = await p.evaluate(() => [document.querySelector("#routeLine").textContent, document.querySelector("#shareText").textContent, document.querySelector("#bigScore").textContent]);
      check(/a shortest one: .+ → .+/.test(r[0]) && /par \d+ countr(y|ies) · /.test(r[1]) && r[2] === "1,000", "crossings: result shows the route, par in countries, 1,000 with a comma", JSON.stringify(r));
      await ctx.close();
    }

    // 24. the next-game button goes to the first unplayed game; the release line is in every game's footer
    {
      const pre = await page(b, U + "bigger-city.html"); const T = await pre.p.evaluate(() => MXS.today()); await pre.ctx.close();
      const done = (k) => JSON.stringify({ results: { [T]: { score: 5 } }, games: {} });
      const st = { "dailycity:v2": done(), "dailycity:country:v1": done(), "dailycity:bigger:v1": done(), "dailycity:coach": "1" };
      const { ctx, p } = await page(b, U + "crossings.html", { storage: st, wait: 600 });
      await p.evaluate(() => { const X = __cross, P = X.P(); let x = P.from; while (X.dist[x][P.to] > 1) { x = X.C.map((_, i) => i).find((n) => X.dist[x][n] === 1 && X.dist[n][P.to] === X.dist[x][P.to] - 1); X.guess(x); } });
      await p.waitForTimeout(400);
      const btn = await p.evaluate(() => { const a = document.querySelector("#done .row2 a.act.plain"); return [a.getAttribute("href"), a.textContent]; });
      check(btn[0] === "daily.html" && btn[1] === "Play Daily Voyage next", "next game: skips the games already played today", JSON.stringify(btn));
      check(/^Mapelago release \d+\.\d+\.\d+$/.test(await p.textContent(".mx-ver")), "the footer names the release");
      await ctx.close();
      // with every other game done and this one not, it doesn't say everything is done
      const all = {}; for (const k of ["dailycity:dailyvoyage:v1", "dailycity:v2", "dailycity:country:v1", "dailycity:bigger:v1", "dailycity:bigcountry:v1", "dailycity:voyage:v1", "dailycity:fathoms:v1", "dailycity:stamps:v1", "dailycity:history:v1", "dailycity:reckoning:v1", "dailycity:ballast:v1"]) all[k] = done(); all["dailycity:bigger:v1"] = JSON.stringify({ results: { [T]: { score: 5, bq: 1 } }, games: {} }); // played on Bigger? itself
      const q = await page(b, U + "crossings.html", { storage: all, wait: 600 });
      const line = await q.p.evaluate(() => [...document.querySelectorAll(".mx-next")].map((e) => e.textContent).join(" "));
      check(!/Every game done/.test(line) && /last game left/.test(line), "today's games: not 'every game done' while this one is unplayed", line);
      await q.ctx.close();
    }

    // 25. Mystery city review items: ranks explained, play again in the other mode, zoom keeps the pin, mode choice hides on a move
    {
      const fresh = { "dailycity:v2": '{"games":{},"results":{},"seenHelp":true}', "dailycity:coach": "1" };
      const { ctx, p } = await page(b, U + "city.html#day-12", { storage: fresh });
      await p.waitForFunction(() => window.__WORLD);
      await p.keyboard.press("ArrowUp"); await p.waitForTimeout(250);
      check(!(await p.isVisible("#mxMode")), "city: the Tiles/Quick choice goes away on the first move");
      await p.evaluate(() => __lf.confirmAt([__lf.P.lon, __lf.P.lat])); await p.waitForTimeout(2600);
      const end = await p.evaluate(() => ({ ranks: (document.querySelector("#endBody .mx-ranks") || {}).textContent, again: (document.querySelector("#mxAgain") || {}).textContent, score: JSON.parse(localStorage.getItem("dailycity:v2")).results[12].score }));
      check(/Legend 900\+, Voyager 750\+, Navigator 550\+, Paddler 300\+, Hatchling below/.test(end.ranks || ""), "city: the result explains the ranks", end.ranks);
      check(/again in Quick mode \(practice, not scored\)/.test(end.again || ""), "city: a finished Tiles round offers a Quick replay", end.again);
      await p.click("#mxAgain"); await p.waitForTimeout(1500); await p.waitForFunction(() => window.__lf && window.__WORLD);
      const re = await p.evaluate(() => ({ hash: location.hash, quick: document.documentElement.classList.contains("mx-quick"), same: __lf.P.city, pins: document.querySelector("#pinsText").textContent }));
      check(re.hash === "#past-12" && re.quick && /5 pins/.test(re.pins), "city: the replay is the same city in Quick mode, as practice", JSON.stringify(re));
      await p.evaluate(() => __lf.confirmAt([__lf.P.lon + 30, __lf.P.lat])); await p.waitForTimeout(1600);
      await p.evaluate(() => __lf.confirmAt([__lf.P.lon, __lf.P.lat])); await p.waitForTimeout(2600);
      const after = await p.evaluate(() => ({ today: JSON.parse(localStorage.getItem("dailycity:v2")).results[12], n: Object.keys(JSON.parse(localStorage.getItem("dailycity:v2")).results).length, back: (document.querySelector("#mxAgain") || {}).textContent }));
      check(after.today.score === end.score && !after.today.q && after.n === 1 && /again in Tiles/.test(after.back || ""), "city: the replay never changes the day's result or streak", JSON.stringify(after));
      await ctx.close();
      for (const f of ["city.html", "country.html"]) {
        const z = await page(b, U + f + "#day-7", { desktop: true, storage: { [f === "country.html" ? "dailycity:country:v1" : "dailycity:v2"]: '{"games":{},"results":{},"seenHelp":true}', "dailycity:coach": "1" } });
        await z.p.waitForFunction(() => window.__WORLD);
        await z.p.focus("#pinBtn"); await z.p.keyboard.press("Enter"); await z.p.waitForTimeout(500);
        for (let i = 0; i < 9; i++) await z.p.keyboard.press(i % 2 ? "ArrowUp" : "ArrowRight", { delay: 5 });
        for (let i = 0; i < 3; i++) { await z.p.keyboard.press("+"); await z.p.waitForTimeout(350); }
        const seen = await z.p.evaluate(() => { const m = document.querySelector("#map").getBoundingClientRect(), k = document.querySelector("#marks .mk-new"); if (!k) return "no pin"; const r = k.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; return x > m.left && x < m.right && y > m.top && y < m.bottom; });
        check(seen === true, `keyboard zoom keeps the pin in view: /${f}`, String(seen));
        await z.ctx.close();
      }
    }

    // W1 (0.15.78): five games. Dead Reckoning, Logbook and Bigger? are Daily Voyage stops; Stamps retired into Atlas
    {
      const st = { "dailycity:reckoning:v1": JSON.stringify({ results: { 20: { score: 500 }, 21: { score: 600 }, 22: { score: 700 } } }), "dailycity:history:v1": JSON.stringify({ results: { 19: { score: 1 } } }),
        "dailycity:bigger:v1": JSON.stringify({ results: { 18: { score: 5 } } }), "dailycity:stamps:v1": JSON.stringify({ results: { 21: { got: 6 }, 22: { got: 4 } } }) };
      const { ctx, p } = await page(b, U + "crossings.html", { storage: st, clock: new Date("2026-12-05T12:00:00") /* No. 22 */, wait: 900 });
      const r = await p.evaluate(() => { const i = MXS.info(); return { ids: i.map((s) => s.game.id).join(), daily: i.find((s) => s.game.id === "daily"), atlas: i.find((s) => s.game.id === "fathoms"), menus: [...document.querySelectorAll("nav a")].map((a) => a.textContent.trim()) }; });
      check(r.ids === "daily,crossings,city,ballast,fathoms", "W1: five games, in order: Daily Voyage, Crossings, Mystery, Ballast, Atlas", r.ids);
      check(r.daily.cur === 5 && !r.daily.doneToday && r.atlas.cur === 2 && !r.atlas.doneToday, "W1: Dead Reckoning, Logbook and Bigger? days count for the Daily Voyage streak, Stamps days for Atlas, and neither marks today done", JSON.stringify([r.daily.cur, r.daily.doneToday, r.atlas.cur, r.atlas.doneToday]));
      check(!r.menus.some((t) => /^(Dead Reckoning|Logbook|Bigger\?|Stamps)$/.test(t)) && r.menus.includes("Crossings"), "W1: the menus list the five games only", r.menus.join("|"));
      await ctx.close();
      const home = fs.readFileSync(path.join(__dirname, "../index.html"), "utf8");
      check(/<nav class="feat"[^>]*><a href="crossings\.html"/.test(home) && !/more-link/.test(home.replace(/\.more-link[^}]*\}/g, "")), "W1: the home page features Crossings first and has no More games line");
      for (const [f, to] of [["dead-reckoning.html", "daily.html"], ["history.html", "daily.html"], ["bigger.html", "daily.html"], ["stamps.html", "fathoms.html"]]) {
        const go = async (u, when) => { const c = await b.rawContext(PHONE), q = await c.newPage(); await q.clock.install({ time: new Date(when) }); await q.goto(U + u); await q.waitForTimeout(300); const at = q.url(); await c.close(); return at; };
        const on23 = await go(f, "2026-12-06T12:00:00"), on22 = await go(f, "2026-12-05T12:00:00"), past = await go(f + "#day-20", "2026-12-07T12:00:00");
        const html = fs.readFileSync(path.join(__dirname, "..", f), "utf8");
        check(on23.endsWith("/" + to) && on22.endsWith("/" + f) && past.endsWith(f + "#day-20") && html.includes('<noscript><meta http-equiv="refresh" content="0; url=' + to + '"></noscript>'), `W2: ${f} hands over to ${to} from No. 23 (a meta refresh without script); earlier days and past days stay`, [on23, on22, past].join(" "));
      }
    }

    // 26. site-wide: one rules text per game on How to play; 1,000 with a comma; common English city names
    {
      const C = JSON.parse(fs.readFileSync(path.join(__dirname, "../copy/copy.json"), "utf8")).games;
      const how = fs.readFileSync(path.join(__dirname, "../how-to-play/index.html"), "utf8"), strip = (t) => t.replace(/<span (?:data-from="\d+" )?data-until="[^>]*>[^<]*<\/span>/g, "").replace(/<[^>]+>/g, "").replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&").trim();
      const undated = (t) => t.replace(/\[\[from (?:steep|nine|\d+)\|([\s\S]*?)\]\]/g, "$1").replace(/\[\[(?:until|for) (?:steep|nine|\d+)(?:-nine)?\|[\s\S]*?\]\]/g, ""); // both sides as they read from No. 59
      const bad = ["city", "country", "fathoms", "crossings", "ballast"].filter((id) => { const m = new RegExp("<!-- rules:" + id + " -->([\\s\\S]*?)<!-- /rules:" + id + " -->").exec(how); return !m || [...m[1].matchAll(/<li>([\s\S]*?)<\/li>/g)].map((x) => strip(x[1])).join("|") !== C[id].howto.map((x) => undated(x).trim()).join("|"); });
      check(!bad.length, "how to play: each game's steps are the same text as at the foot of its own page (copy.json)", bad.join(" "));
      check(["daily", "crossings", "mystery", "ballast", "fathoms", "streaks"].every((id) => new RegExp('<h2 id="' + id + '">').test(how) && how.includes('<a href="#' + id + '">')) && !/rules:(stamps|history|bigger)/.test(how), "how to play: a heading for each of the five games and the streaks, each one tap from the top");
      const { ctx, p } = await page(b, U + "city.html#day-12", { storage: { "dailycity:v2": '{"games":{},"results":{},"seenHelp":true}', "dailycity:coach": "1" } });
      await p.waitForFunction(() => window.__WORLD);
      const s0 = await p.textContent("#score");
      await p.evaluate(() => __lf.confirmAt([__lf.P.lon, __lf.P.lat])); await p.waitForTimeout(3200);
      const end = await p.evaluate(() => [document.querySelector("#endBody .score b").textContent, document.querySelector("#endBody .share").textContent]);
      check(s0 === "1,000" && end[0] === "1,000" && /1,000 points/.test(end[1]) && /#b-mc-12-0-1000$/.test(end[1].trim()), "mystery city: 1,000 has its comma on the score, the result and the share (the link keeps plain digits)", JSON.stringify([s0, end]));
      await ctx.close();
      const src = fs.readFileSync(path.join(__dirname, "../city.html"), "utf8");
      check(/"Nizhniy Novgorod":"Nizhny Novgorod"/.test(src) && /"Ludhi\\u0101na":"Ludhiana"/.test(src) && /"G\\xF6teborg":"Gothenburg"/.test(src), "mystery city: Nizhny Novgorod, Ludhiana and Gothenburg use their common English names");
    }

    // 9. Crossings: a shortest route scores 1000, the pairs last two years, it can be played by keyboard alone
    {
      const { ctx, p } = await page(b, U + "crossings.html#day-20", { wait: 800 });
      const r = await p.evaluate(() => {
        const X = __cross, P = X.P(), sizes = X.lists.map((l) => l.length);
        // walk a shortest route
        let x = P.from; const route = [];
        while (X.dist[x][P.to] > 1) { x = X.C.map((_, i) => i).find((n) => X.dist[x][n] === 1 && X.dist[n][P.to] === X.dist[x][P.to] - 1); route.push(x); }
        route.forEach((i) => X.guess(i));
        const save = JSON.parse(localStorage.getItem("dailycity:crossings:v1"));
        // no pair repeats within two years of daily puzzles
        const seen = new Set(); let dup = 0;
        for (let d = 1; d <= 730; d++) { const q = X.daily(d), k = Math.min(q.from, q.to) + "-" + Math.max(q.from, q.to); if (seen.has(k)) dup++; seen.add(k); }
        return { sizes, score: save.results[20] && save.results[20].score, done: !document.querySelector("#done").hidden, dup, share: document.querySelector("#shareText").textContent };
      });
      check(r.score === 1000 && r.done, "crossings: a shortest route scores 1000", JSON.stringify(r));
      check(Math.min(...r.sizes) >= 105 && r.dup === 0, "crossings: every weekday has two years of pairs, none repeat", JSON.stringify([r.sizes, r.dup]));
      check(/Crossings No\. 20 \u{1F422} 1,000 points/u.test(r.share), "crossings: share text");
      await ctx.close();
      const k = await page(b, U + "crossings.html#day-21", { desktop: true, wait: 800 });
      const target = await k.p.evaluate(() => { const X = __cross, P = X.P(); return X.C.map((_, i) => i).filter((i) => i !== P.from && i !== P.to && X.heat(i) === 0).map((i) => X.name(i))[0]; });
      await k.p.focus("#cin"); await k.p.keyboard.type(target); await k.p.keyboard.press("Enter"); await k.p.waitForTimeout(200);
      check(/on a shortest route/i.test(await k.p.textContent("#say")) && !k.p.errs.length, "crossings: keyboard guess", await k.p.textContent("#say"));
      await k.ctx.close();
    }
    // ---- vx: Voyage and Stamps, new question families from the country pack and "Play more" practice (voyage-stamps session) ----
    {
      const pack = require("../review/vx-pack.js"), P = {};
      for (const c of pack.parse()) if (!pack.NOT_IN_GAMES.has(c.raw)) P[c.name] = c;
      const norm = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
      const code = (c) => c.call.split("/")[0];
      // every answer in the new families matches data/countries.txt, and no flagged or unverified fact is asked
      const checkQ = (q, kind, where) => {
        const right = q.options[q.answer], wrong = q.options.filter((o, i) => i !== q.answer), A = P[right], W = wrong.map((o) => P[o]);
        let ok = !!A && W.every(Boolean);
        if (ok && kind === "money") { const m = /^The (.+) is the currency of which country\?$/.exec(q.ask), n = m && norm(m[1]); ok = !!m && norm(A.money).includes(n) && W.every((w) => !norm(w.money).includes(n)) && !pack.NO_MONEY.has(right); }
        if (ok && kind === "drive") ok = A.drive === "left" && W.every((w) => w.drive === "right") && /drives on the left\?$/.test(q.ask);
        if (ok && kind === "peak") ok = q.ask === `${A.peak} is the highest point of which country?` && W.every((w) => w.peak !== A.peak) && !pack.NO_PEAK.has(right) && !/unnamed/i.test(A.peak);
        if (ok && kind === "call") { const c = code(A); ok = q.ask === `Phone numbers in which country start with ${c}?` && Object.values(P).filter((x) => code(x) === c).length === 1; }
        if (ok && kind === "web") ok = q.ask === `Which country's web addresses end in ${A.web}?` && !pack.NO_WEB.has(A.web);
        if (ok && kind === "inland") ok = A.coast === "landlocked" && W.every((w) => w.coast !== "landlocked");
        if (!ok) check(false, `vx: ${where} ${kind} question matches the pack`, JSON.stringify(q));
        return ok;
      };
      const NEWK = ["money", "drive", "peak", "call", "web", "inland"];
      const { ctx, p } = await page(b, U + "voyage.html#day-14", { wait: 600 });
      const vq = await p.evaluate(() => { const H = VXH, out = []; for (let d = 14; d <= 120; d++) VXV.deal(H.xa, H.dt, d, H.yn).forEach((q) => out.push([d, q.kind, { ask: q.ask, options: q.options, answer: q.answer }])); return out; });
      let bad = 0, seen = {};
      for (const [d, k, q] of vq) if (NEWK.includes(k)) { seen[k] = (seen[k] || 0) + 1; if (!checkQ(q, k, `voyage No. ${d}`)) bad++; }
      check(!bad && NEWK.every((k) => seen[k] > 10), "vx: Voyage asks every new family, and every answer matches the pack (No. 14 to 120)", JSON.stringify(seen));
      const first = await p.evaluate(() => { const H = VXH, s = new Set(); for (let d = 14; d <= 400; d++) for (const q of VXV.deal(H.xa, H.dt, d, H.yn)) { const k = q.kind + "|" + q.about; if (s.has(k)) return d; s.add(k); } return 0; });
      check(first >= 110, `vx: Voyage runs ${first - 14} days from No. 14 before any question repeats`, String(first));
      await p.goto(U + "stamps.html#day-14"); await p.waitForFunction(() => window.__stamp);
      const sq = await p.evaluate(() => { const out = [], prev = []; let same = 0, cats = {}; for (let d = 14; d <= 120; d++) { const A = SX.deal(d, () => {}), ks = Object.keys(A); if (ks.join() === prev.join()) same++; prev.splice(0, 9, ...ks); ks.forEach((k) => { cats[k] = (cats[k] || 0) + 1; A[k].forEach((q) => out.push([d, k, q])); }); } return { out, same, cats }; });
      bad = 0; seen = {};
      for (const [d, k, q] of sq.out) if (NEWK.includes(k)) { seen[k] = (seen[k] || 0) + 1; if (!checkQ(q, k, `stamps No. ${d}`)) bad++; }
      check(!bad && ["money", "drive", "peak", "call", "web"].every((k) => seen[k] > 10) && sq.same === 0, "vx: Stamps' wheel changes every day, asks every new family, and every answer matches the pack (No. 14 to 120)", JSON.stringify([seen, sq.same]));
      const sfirst = await p.evaluate(() => { const s = new Set(); for (let d = 14; d <= 400; d++) { const A = SX.deal(d, () => {}); for (const [k, qs] of Object.entries(A)) for (const q of qs) { const id = k + "|" + q.ask + "|" + q.options[q.answer]; if (s.has(id)) return d; s.add(id); } } return 0; });
      check(sfirst >= 110, `vx: Stamps runs ${sfirst - 14} days from No. 14 before any question repeats`, String(sfirst));
      // the start number: No. 13 is dealt exactly as before (golden.json), No. 14 by the new mix
      const k13 = await p.evaluate(() => { location.hash = "#day-13"; return 1; }).then(() => p.waitForTimeout(800)).then(() => p.evaluate(() => Object.keys(__stamp.S().q).join()));
      check(k13 === "capital,border,tongue,size,continent,coast", "vx: Stamps No. 13 keeps the original six categories", k13);
      check(!p.errs.length, "vx: pack checks, no errors", p.errs.join("; "));
      await ctx.close();
    }
    // saves from 0.14.0 and 0.15.2 (recorded on those versions): Voyage and Stamps results, streaks and rounds in progress load unchanged
    for (const v of ["0.14", "0.15"]) {
      const save = JSON.parse(fs.readFileSync(path.join(__dirname, `fixtures/voyage-stamps-save-from-v${v}.json`), "utf8"));
      const { ctx, p } = await page(b, U + "voyage.html#day-11", { storage: save, clock: new Date("2026-11-25T12:00:00"), wait: 800 });
      const rd = () => p.evaluate(() => ({ pts: document.querySelector("#bigScore").textContent, title: document.querySelector("#doneTitle").textContent, done: !document.querySelector("#done").hidden }));
      const v11 = await rd();
      await p.goto(U + "voyage.html?n=12#day-12"); await p.waitForTimeout(600); const v12 = await rd();
      await p.goto(U + "voyage.html?n=13#day-13"); await p.waitForTimeout(600);
      const v13 = await p.evaluate(() => ({ choice: !document.querySelector("#choice").hidden, pts: document.querySelector("#vPoints").textContent, streak: MXS.info().find((s) => s.game.id === "daily").cur /* Voyage's days count for the Daily Voyage */ }));
      check(v11.done && v11.pts === "150" && v11.title === "Anchored after island 3." && v12.pts === "150" && v12.title === "Wrecked at island 5." && v13.choice && v13.pts === "100" && v13.streak === 2,
        `vx: ${v} save: Voyage results, streak and the round in progress load unchanged`, JSON.stringify([v11, v12, v13]));
      await p.goto(U + "stamps.html?n=11#day-11"); await p.waitForTimeout(600);
      const s11 = await p.evaluate(() => [document.querySelector("#bigScore").textContent, document.querySelector("#bigSub").textContent]);
      await p.goto(U + "stamps.html?n=12#day-12"); await p.waitForTimeout(600);
      const s12 = await p.evaluate(() => [document.querySelector("#bigScore").textContent, document.querySelector("#bigSub").textContent, MXS.info().find((s) => s.game.id === "fathoms").cur /* Stamps is a mode of Atlas: its days count for Atlas */]);
      await p.goto(U + "stamps.html?n=13#day-13"); await p.waitForTimeout(600);
      const s13 = await p.evaluate(() => [__stamp.S().log.length, document.querySelector("#passTitle").textContent]);
      check(s11.join() === "6 of 6,stamps in 6 spins" && s12.slice(0, 2).join() === "5 of 6,stamps in 8 spins" && s12[2] >= 2 && s13.join() === "3,1 of 6 stamps",
        `vx: ${v} save: Stamps results, streak and the round in progress load unchanged`, JSON.stringify([s11, s12, s13]));
      check(!p.errs.length, `vx: ${v} save: no errors`, p.errs.join("; "));
      await ctx.close();
    }
    // "Play more": endless practice after the daily round, by keyboard, never touching the daily save, streaks, stats or share text
    for (const [f, key, more, panel, opts, next, back] of [["voyage.html", "dailycity:voyage:v1", "#vxMore", "#vxp", "#vxpOpts", "#vxpNext", "#vxpBack"], ["stamps.html", "dailycity:stamps:v1", "#sxMore", "#sxp", "#sxpOpts", "#sxpNext", "#sxpBack"]]) {
      const save = JSON.parse(fs.readFileSync(path.join(__dirname, "fixtures/voyage-stamps-save-from-v0.15.json"), "utf8"));
      const { ctx, p } = await page(b, U + f + "#day-12", { storage: save, clock: new Date("2026-11-25T12:00:00"), wait: 1200, desktop: true });
      const snap = () => p.evaluate((k) => ({ save: localStorage.getItem(k), share: document.querySelector("#shareText").textContent, info: JSON.stringify(MXS.info().map((s) => [s.game.id, s.cur, s.best, s.played])) }), key);
      const before = await snap();
      check(await p.isVisible(more), `vx: ${f} "Play more" shows under the result`);
      await p.focus(more); await p.keyboard.press("Enter"); await p.waitForTimeout(200);
      const st = await p.evaluate(([panel, opts]) => ({ open: !document.querySelector(panel).hidden, doneHidden: document.querySelector("#done").hidden, focus: document.activeElement && document.activeElement.closest(opts) !== null, tag: document.querySelector(panel + " .vxp-tag").textContent }), [panel, opts]);
      check(st.open && st.doneHidden && st.focus && /Practice/.test(st.tag), `vx: ${f} practice opens, labelled as practice, focus on the first answer`, JSON.stringify(st));
      const game = f === "voyage.html" ? "VXV" : "SX";
      let streak = 0;
      for (let i = 0; i < 7; i++) {
        const a = await p.evaluate((g) => window[g].practice.state().q.answer, game), pickRight = i !== 4;
        const target = pickRight ? a : (a + 1) % 4;
        // keyboard only: Tab from the first option to the chosen one, then Enter
        await p.focus(`${opts} .opt`); for (let t = 0; t < target; t++) await p.keyboard.press("Tab");
        await p.keyboard.press("Enter"); await p.waitForTimeout(100);
        streak = pickRight ? streak + 1 : 0;
        const r = await p.evaluate(([g, next]) => ({ streak: window[g].practice.state().streak, nextFocused: document.activeElement === document.querySelector(next) }), [game, next]);
        check(r.streak === streak && r.nextFocused, `vx: ${f} practice question ${i + 1}: streak ${streak}, focus on Next`, JSON.stringify(r));
        await p.keyboard.press("Enter"); await p.waitForTimeout(100);
      }
      const best = await p.evaluate((g) => JSON.parse(localStorage.getItem("dailycity:practice:v1"))[g].best, f === "voyage.html" ? "voyage" : "stamps");
      check(best === 4, `vx: ${f} best practice streak kept in its own save (4)`, String(best));
      await p.click(back); await p.waitForTimeout(100);
      const after = await snap();
      check(after.save === before.save && after.share === before.share && after.info === before.info && !(await p.isVisible(panel)) && (await p.isVisible("#done")),
        `vx: ${f} practice never touches the daily save, streaks, stats or share text`, JSON.stringify([before, after]));
      check(!p.errs.length, `vx: ${f} practice: no errors`, p.errs.join("; "));
      await ctx.close();
    }
    // ---- standard 8: Fathoms knows every UN member by the name in the country pack (or an alternate name that leads to it)
    {
      const names = fs.readFileSync(path.join(__dirname, "..", "data", "countries.txt"), "utf8").split("\n").filter((l) => l.includes("|") && !l.startsWith("#") && !/non-member/.test(l.split("|")[0])).map((l) => l.split("|")[0].trim());
      const { ctx, p } = await page(b, U + "fathoms.html#day-20", { desktop: true });
      await p.waitForFunction(() => window.__fath);
      const miss = [];
      for (const n of names) { await p.fill("#fin", n); await p.waitForTimeout(10); if (!(await p.evaluate(() => document.querySelectorAll("#sugs .sug").length))) miss.push(n); }
      check(names.length === 193 && !miss.length, "fathoms: all 193 UN members can be typed and are offered (from No. 20, Tuvalu included)", names.length + " names; missing: " + miss.join(", "));
      await ctx.close();
      for (const [file, input, sug, prep] of [["crossings.html", "#cin", "#sugs li, #sugs .sug", null], ["ballast.html", "#nin", "#nsugs li", () => { __ballast.start(__ballast.gen(20, 5, 0)); __ballast.drop(); __ballast.tick(150); }]]) {
        const t = await page(b, U + file, { desktop: true, storage: { "dailycity:ballast:v1": '{"tut":1}' } });
        await t.p.waitForFunction(() => window.__cross || window.__ballast); if (prep) { await t.p.evaluate(prep); await t.p.waitForTimeout(150); }
        const gone = []; for (const n of names) { await t.p.fill(input, n); await t.p.waitForTimeout(8); if (!(await t.p.evaluate((q) => document.querySelectorAll(q).length, sug))) gone.push(n); }
        check(!gone.length, file + ": all 193 UN members can be typed (Tuvalu included)", gone.join(", "));
        await t.ctx.close();
      }
    }
    // ---- sourced areas: in use from No. 17, never before; pairs within 2%, or that could flip under another definition, are never compared
    {
      for (const f of ["fathoms.html", "stamps.html", "country.html"]) {
        const a = await page(b, U + f + "?a=16#day-16", { desktop: true }); await a.p.waitForTimeout(300);
        const before = await a.p.evaluate(() => !!(window.MXA && MXA.byCid)); await a.ctx.close();
        const c = await page(b, U + f + "?a=17#day-17", { desktop: true }); await c.p.waitForTimeout(300);
        const after = await c.p.evaluate(() => { const T = MXA.byCid; return [T[682].area, T[528].area, T[728].area, T[729].sourced || 0, MXAclose({ area: 100 }, { area: 101.5 }), MXAclose({ area: 100 }, { area: 103 }), MXAclose(T[250], T[804]), MXAclose(T[250], T[276])]; }); await c.ctx.close();
        check(!before && JSON.stringify(after) === "[2206714,41543,658841,0,true,false,true,false]", f + ": the sourced areas start at No. 17; within 2% is never compared; France (two definitions) is not set against Ukraine but is against Germany", JSON.stringify([before, after]));
      }
    }
    // ---- three corrections from No. 18: Botswana's official language, the Canada-Denmark border, Mafadi's name
    {
      const at = async (f, day, fn) => { const t = await page(b, U + f + "?f=" + day + "#day-" + day, { desktop: true }); await t.p.waitForTimeout(300); const r = await t.p.evaluate(fn); await t.ctx.close(); return JSON.stringify(r); };
      const tbl = () => { const T = (window.MXA && MXA.byCid) || {}; return T[72] ? [T[72].langs, T[124].next.includes("DK"), T[208].next.includes("CA")] : null; };
      const v17 = await at("stamps.html", 17, tbl), v18 = await at("stamps.html", 18, tbl), f18 = await at("fathoms.html", 18, tbl), s18 = await at("stamps.html", 18, tbl);
      const p17 = await at("stamps.html", 17, () => VXPACK["South Africa"].p), p18 = await at("stamps.html", 18, () => VXPACK["South Africa"].p), d18 = await at("dead-reckoning.html", 18, () => DR_COUNTRIES["South Africa"][2]);
      const want = '[["English"],true,true]';
      check(v17 === '[["English","Tswana"],false,false]' && v18 === want && f18 === want && s18 === want && p17 === '"Ntheledi"' && p18 === '"Mafadi (Ntheledi)"' && /^"Mafadi \(Ntheledi\), 3450"$/.test(d18), "facts from No. 18: Botswana English only, Canada and Denmark border each other, Mafadi (Ntheledi); No. 17 unchanged", [v17, v18, f18, s18, p17, p18, d18].join(" "));
    }
    // (Voyage from No. 19 was tested here; Voyage retires on No. 17 and hands its players to the Daily Voyage)
    // ---- Stamps from No. 19: one question a wedge, and the wheel goes from the best-known subject to the most obscure
    {
      const run = async (day) => { const t = await page(b, U + "stamps.html?s=" + day + "#day-" + day, { storage: { "dailycity:stamps:v1": "{}" }, wait: 600 }); await t.p.waitForFunction(() => window.__stamp); const seen = [];
        for (let i = 0; i < 3; i++) { await t.p.evaluate(() => document.querySelector("#spin").click()); await t.p.waitForTimeout(200); await t.p.evaluate(() => document.querySelector("#wheelbox").click()); await t.p.waitForFunction(() => !document.querySelector("#quiz").hidden && __stamp.S().cur, null, { timeout: 12000 }); await t.p.waitForTimeout(250);
          seen.push(await t.p.evaluate(() => { const c = __stamp.S().cur, q = __stamp.S().q[c.cat][c.tries], bt = [...document.querySelectorAll("#qopts .opt")]; bt[(c.answer + 1) % bt.length].click(); return [c.cat, c.tries, q.hard]; })); await t.p.waitForTimeout(450); await t.p.evaluate(() => { const n = document.querySelector("#qnext"); if (n && !n.hidden) n.click(); }); await t.p.waitForTimeout(350); }
        await t.ctx.close(); return seen; };
      const c = await run(19);
      check(new Set(c.map((x) => x[0])).size === 3 && c.every((x) => x[1] === 0) && c[0][2] <= c[1][2] && c[1][2] <= c[2][2], "stamps: from No. 19 a miss closes the wedge (three misses, three different wedges) and the wheel goes from best-known to most obscure", JSON.stringify(c));
    }
    // ---- every result card: personal best and "beat yesterday", from the game's own saves
    {
      const { ctx, p } = await page(b, U + "crossings.html#day-20", { storage: { "dailycity:crossings:v1": JSON.stringify({ results: { 18: { score: 900 }, 19: { score: 100 } } }) }, wait: 800 });
      await p.evaluate(() => { for (let i = 0; i < 12 && !__cross.G().over; i++) __cross.hint(); }); await p.waitForTimeout(1500);
      const t = await p.evaluate(() => document.querySelector(".mx-daily").textContent);
      check(/Your best: 900 points\. Beat yesterday's 100 points\./.test(t), "result card: personal best and beat yesterday", t);
      await ctx.close();
    }
    // ---- Fathoms practice: seven random prompts, nothing saved
    {
      const { ctx, p } = await page(b, U + "fathoms.html?practice", { storage: { "dailycity:fathoms:v1": '{"results":{},"game":null}' }, wait: 700 });
      const r = await p.evaluate(async () => { const n0 = __fath.S().n; for (let i = 0; i < 7; i++) { document.querySelector("#fpass").click(); const nx = document.querySelector("#fnext"); if (nx) nx.click(); } await new Promise((r) => setTimeout(r, 900));
        return [document.querySelector("#num").textContent, n0 > 1e5, __fath.S().prompts.length, !document.querySelector("#done").hidden, localStorage.getItem("dailycity:fathoms:v1"), document.querySelector("#shareText").textContent]; });
      check(r[0] === "Practice · not saved" && r[1] && r[2] === 7 && r[3] && r[4] === '{"results":{},"game":null}' && !r[5], "fathoms practice: seven prompts from beyond the daily schedule, a result, nothing saved or shared", JSON.stringify(r));
      await ctx.close();
    }
    // ---- J: a small answer map after a reveal (Stamps, Voyage, Fathoms, Logbook) and for the pair in Bigger city?
    {
      const t = await page(b, U + "fathoms.html#day-23", { wait: 700 });
      const before = await t.p.evaluate(() => !!document.querySelector("canvas.mx-mini:not([hidden])"));
      await t.p.click("#fpass"); await t.p.waitForTimeout(1200);
      const after = await t.p.evaluate(() => { const c = document.querySelector("canvas.mx-mini:not([hidden])"); if (!c) return null; const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let acc = 0; for (let i = 0; i < d.length; i += 4) if ((d[i] > 150 && d[i + 1] < 80 && d[i + 2] > 90) || (d[i] > 140 && d[i + 1] < 90 && d[i + 2] < 70)) acc++; /* magenta, or rust in Ink & Lantern */ return [c.getAttribute("aria-label"), acc > 20]; });
      check(!before && after && /^Map: .+/.test(after[0]) && after[1], "answer map: none before the answer; after it, the answer country is drawn highlighted", JSON.stringify([before, after]));
      await t.ctx.close();
    }
    // ---- content pack 1: Fathoms families and Dead Reckoning places from No. 22, never before
    {
      const f = async (d) => { const t = await page(b, U + "fathoms.html?p=" + d + "#day-" + d, { desktop: true, wait: 400 }); const r = await t.p.evaluate(() => [window.MxPools && 1, __fath.S().prompts.map((x) => x.kind)]); await t.ctx.close(); return r[1]; };
      let seen = 0; for (let d = 22; d < 40; d++) if ((await f(d)).includes("pack")) seen++;
      const before = (await f(21)).includes("pack");
      const t = await page(b, U + "dead-reckoning.html", { desktop: true, wait: 500 });
      const dr = await t.p.evaluate(() => { let pre = 0, post = 0; for (let n = 14; n < 22; n++) pre += __dr.daily(n).filter((i) => __dr.P[i].pack).length; for (let n = 22; n < 50; n++) post += __dr.daily(n).filter((i) => __dr.P[i].pack).length; const one = __dr.P.find((p) => p.pack && p.name === "Karlu Karlu"); return [pre, post, one && one.wiki, __dr.P.filter((p) => p.pack).length]; });
      await t.ctx.close();
      check(!before && seen >= 3, "content pack 1: Fathoms deals the new families from No. 22 only", seen + " of 18 days");
      check(dr[0] === 0 && dr[1] >= 20 && dr[2] === "Karlu_Karlu_/_Devils_Marbles_Conservation_Reserve" && dr[3] === 340, "content pack 1: Dead Reckoning's 340 new places appear from No. 22, each with its Wikipedia page", JSON.stringify(dr));
    }
    // ---- Q: Daily Voyage plays four legs to one score out of 100, the same on every load, and shares spoiler-free
    {
      const play = async () => { const t = await page(b, U + "daily.html#day-23", { storage: { "dailycity:dailyvoyage:v1": "{}" }, wait: 900 }); await t.p.waitForFunction(() => window.__dv);
        const legs = await t.p.evaluate(() => JSON.stringify(__dv.LEGS.map((l) => l.ask)));
        for (let i = 0; i < 4; i++) {
          const k = await t.p.evaluate(() => __dv.LEGS[__dv.G().at].kind);
          if (k === "pin") { const bx = await t.p.locator("#pinmap").boundingBox(); await t.p.mouse.click(bx.x + bx.width / 2, bx.y + bx.height / 2); await t.p.click("#lock"); }
          else if (k === "deep") { await t.p.fill("#din", await t.p.evaluate(() => { const L = __dv.LEGS[3]; return document.querySelector('#dlist option[value]') && [...document.querySelectorAll("#dlist option")].map((o) => o.value).find((v) => true) ; })); await t.p.click("#dgo"); }
          else await t.p.click("#leg .opt");
          if ((k === "cross" || k === "mark") && !(await t.p.isVisible("#next"))) await t.p.click("#leg .opt:not([disabled])"); // a second try
          await t.p.waitForTimeout(150); await t.p.click("#next");
        }
        await t.p.waitForTimeout(300);
        const r = await t.p.evaluate(() => ({ done: !document.querySelector("#done").hidden, share: document.querySelector("#shareText").textContent, total: __dv.total(), saved: __dv.save().results[23] }));
        await t.ctx.close(); return [legs, r, t.p.errs]; };
      const a = await play(), c = await play();
      check(a[0] === c[0] && JSON.parse(a[0]).length === 4, "daily voyage: the same four legs on every load", a[0].slice(0, 200));
      check(a[1].done && a[1].saved && a[1].saved.score === a[1].total && a[1].total >= 0 && a[1].total <= 100 && /^Mapelago Daily Voyage No\. 23 \u{1F422} \d+ of 100\n[\u2693\u{1F9ED}\u{1F30A}]{4}\nPin [\u2693\u{1F9ED}\u{1F30A}] · Bigger [\u2693\u{1F9ED}\u{1F30A}] · Crossing [\u2693\u{1F9ED}\u{1F30A}] · (Fathoms|Logbook|Voyage) [\u2693\u{1F9ED}\u{1F30A}]\nFour stops, one voyage\. mapelago\.com\/daily\.html$/u.test(a[1].share) && !a[2].length, "daily voyage: four legs to one score out of 100, saved, and a spoiler-free share", JSON.stringify(a[1]) + a[2].join(";"));
    }
    // ---- W5: Daily Voyage stops on a phone: full-width pin map that zooms and drags, a Logbook reason, a key to the marks
    {
      const t = await page(b, U + "daily.html#day-24", { storage: { "dailycity:dailyvoyage:v1": "{}" }, ctx: { viewport: { width: 375, height: 667 } }, wait: 900 });
      const bx = await t.p.locator("#pinmap").boundingBox();
      await t.p.click("#zin"); await t.p.click("#zin");
      const v0 = await t.p.evaluate(() => JSON.stringify(document.querySelector("#pinmap").mxV));
      await t.p.mouse.move(bx.x + 200, bx.y + 120); await t.p.mouse.down(); await t.p.mouse.move(bx.x + 120, bx.y + 100, { steps: 5 }); await t.p.mouse.up(); await t.p.waitForTimeout(100);
      const v1 = await t.p.evaluate(() => JSON.stringify(document.querySelector("#pinmap").mxV)), dropped = !(await t.p.evaluate(() => document.querySelector("#lock").disabled));
      check(Math.round(bx.width) === 375 && bx.x === 0 && bx.height >= 240 && v0 !== v1 && !dropped, "daily voyage: the pin map is full width at 375, zooms, and drags without dropping a pin", JSON.stringify([bx, v0, v1, dropped]));
      await t.ctx.close();
      const l = await page(b, U + "daily.html#day-25", { storage: { "dailycity:dailyvoyage:v1": JSON.stringify({ results: {}, game: { n: 25, at: 3, pts: [25, 25, 25], tries: 0 } }) }, ctx: { viewport: { width: 320, height: 568 } }, wait: 900 });
      const k = await l.p.evaluate(() => __dv.LEGS[3].kind), w = await l.p.evaluate(() => { const e = __dv.LEGS[3].ev; return e[0][0] < e[1][0] ? 1 : 0; });
      await l.p.click(`#leg .opt[data-i="${w}"]`); await l.p.waitForTimeout(300);
      const r = await l.p.evaluate(() => ({ say: document.querySelector("#say").textContent, next: document.querySelector("#next").getBoundingClientRect().bottom, wide: document.documentElement.scrollWidth }));
      check(k === "first" && /^No: .+ came first, in \d{4}, \d+ years? earlier\./.test(r.say) && r.next <= 568 && r.wide === 320, "daily voyage: a wrong Logbook answer says which came first and when, and the stop fits a 320 x 568 phone", JSON.stringify([k, r]));
      await l.p.click("#next"); await l.p.waitForTimeout(300);
      check(/20 to 25 points .+ 8 to 19 .+ under 8/.test(await l.p.evaluate(() => (document.querySelector("#gridKey") || {}).textContent || "")) && !l.p.errs.length, "daily voyage: the finish explains the share marks in one line", l.p.errs.join("|"));
      await l.ctx.close();
    }
    // ---- W6: Fathoms: the ten smallest countries score one fixed depth from No. 27; Pass is a full button; tiers in the share
    {
      const depths = async (day) => { const t = await page(b, U + "fathoms.html#day-" + day, { storage: { "dailycity:fathoms:v1": '{"results":{},"game":null}' }, wait: 600 });
        const r = await t.p.evaluate(() => { const T = ["VA", "MC", "NR", "TV", "SM", "LI", "MH", "KN", "MV", "MT"], o = []; __fath.S().prompts.forEach((q, i) => q.answers.forEach((cc) => { if (T.includes(cc)) o.push(__fath.depth(i, cc)); })); return o; });
        const pass = await t.p.evaluate(() => { const r = document.querySelector("#fpass").getBoundingClientRect(); return [r.width, r.height]; });
        await t.ctx.close(); return [r, pass]; };
      const [d26] = await depths(24), [d27, pass] = await depths(27);
      check(d27.length && d27.every((x) => x === 625), "fathoms: from No. 27 every one of the ten smallest countries scores 625", JSON.stringify([d26, d27]));
      check(pass[0] > 300 && pass[1] >= 44, "fathoms: Pass is a full-size button", JSON.stringify(pass));
      const s = await page(b, U + "fathoms.html#day-27", { storage: { "dailycity:fathoms:v1": '{"results":{},"game":null}' }, ctx: { viewport: { width: 1280, height: 800 }, hasTouch: false, isMobile: false }, wait: 600 });
      const hand = await s.p.evaluate(() => !!document.querySelector(".mx-hand"));
      for (let i = 0; i < 7; i++) { await s.p.click("#fpass"); await s.p.waitForTimeout(150); await s.p.evaluate(() => { const n = document.querySelector("#fnext"); if (n) n.click(); }); await s.p.waitForTimeout(150); }
      const share = await s.p.evaluate(() => document.querySelector("#shareText").textContent);
      check(!hand && /\nHatchling \u00B7 \u{1F419} 750\+ \u{1F41F} 400\+ \u{1F30A} 1\+ \u274C 0 \u23ED\uFE0F pass\nmapelago\.com\/fathoms\.html/u.test(share), "fathoms: no pointing finger at desktop; the share names the rank and the tiers", JSON.stringify([hand, share]));
      await s.ctx.close();
    }
    // ---- W7: Ballast: level 1 bites from No. 27, a half-typed name survives the next drop, an in-page "leave?" box, the menu's cargo line follows the run
    {
      const BS = { "dailycity:ballast:v1": JSON.stringify({ tut: 1, results: {}, levels: {} }) };
      const t = await page(b, U + "ballast.html#day-29", { storage: BS, wait: 800 });
      const lv = await t.p.evaluate(() => [26, 27, 28, 29].map((d) => { const l = __ballast.dailyLevel(d, 1); return [l.deck, l.swell, l.wind]; }));
      check(lv[0][0] - lv[1][0] === 16 && lv[2][1] >= 1 && lv[3][1] >= 2 && lv[3][2] >= 1, "ballast: from No. 27 level 1 has a narrower deck, swell on hard days and wind on Saturday", JSON.stringify(lv));
      await t.p.evaluate(() => { const B = __ballast, l = B.gen(5, 6, 0); l.lineKm = 99999; B.start(l); }); await t.p.waitForTimeout(300);
      await t.p.evaluate(() => { const B = __ballast; B.flat(); B.drop(); B.settle(); }); await t.p.waitForTimeout(200);
      await t.p.fill("#nin", "Fr"); await t.p.evaluate(() => { const B = __ballast; B.flat(); B.drop(); B.settle(); }); await t.p.waitForTimeout(300);
      check(await t.p.evaluate(() => document.querySelector("#nin").value === "Fr" && !!__ballast.asked()), "ballast: a half-typed name survives the next country landing");
      let native = false; await t.ctx.close();
      const d = await page(b, U + "ballast.html#day-29", { storage: Object.assign({}, BS, { "dailycity:ballast:v1": JSON.stringify({ tut: 1, results: {}, levels: {}, run: { day: 29, lvl: 3, lives: 3, cleared: 2, named: 0, lost: 0, marks: [], attempt: 0 } }) }), wait: 800 });
      d.p.on("dialog", (x) => { native = true; x.dismiss().catch(() => {}); });
      await d.p.evaluate(() => document.querySelector("#chartBtn").click()); await d.p.waitForTimeout(200);
      const dlg = await d.p.evaluate(() => { const g = document.querySelector("#leaveDlg"); return g ? g.open : null; });
      await d.p.evaluate(() => { const g = document.querySelector("#leaveGo"); if (g) g.click(); }); await d.p.waitForTimeout(200);
      const note = await d.p.evaluate(() => (document.querySelector("#dailyNote") || {}).textContent || "");
      check(!native && dlg === true, "ballast: leaving mid-run asks in the page, not with the browser's confirm box", JSON.stringify([native, dlg]));
      check(/Your run waits at level 3: cargo from /.test(note), "ballast: the menu's cargo line names the level the run waits at, not where the day began", note);
      await d.ctx.close();
    }
    // ---- W8: Logbook and Bigger? as stops: closer pairs and dates from No. 27, a larger reveal map, accents, no stray "Your pick"
    {
      const fs = require("fs"), path = require("path"), root = path.join(__dirname, "..");
      const dd = fs.readFileSync(path.join(root, "daily-data.js"), "utf8"), bg = fs.readFileSync(path.join(root, "bigger.html"), "utf8");
      check(/Dunaújváros/.test(dd) && /Sztálinváros/.test(dd) && /Eisenhüttenstadt/.test(dd) && !/Dunaujvaros|Eisenhuttenstadt/.test(dd) && !/Your pick/.test(bg), "logbook stop: Hungarian and German names keep their accents; Bigger? has no stray 'Your pick' label");
      const q = []; for (const d of [28, 34, 35]) { const t = await page(b, U + "daily.html?w=" + d + "#day-" + d, { wait: 300 }); q.push(await t.p.evaluate(() => { const p = __dv.LEGS[1].pair; return Math.max(p[0].area, p[1].area) / Math.min(p[0].area, p[1].area); })); await t.ctx.close(); }
      check(q.every((x) => x < 1.5), "bigger stop: from No. 27 a hard day's pair is under 1.5 times apart", JSON.stringify(q));
      const t = await page(b, U + "daily.html#day-28", { storage: { "dailycity:dailyvoyage:v1": JSON.stringify({ results: {}, game: { n: 28, at: 1, pts: [10], tries: 0 } }) }, ctx: { viewport: { width: 375, height: 667 } }, wait: 800 });
      await t.p.click("#leg .opt"); await t.p.waitForTimeout(500);
      const r = await t.p.evaluate(() => { const m = document.querySelector("#play canvas.mx-mini"); return [m ? m.getBoundingClientRect().height : 0, document.querySelector("#next").getBoundingClientRect().bottom]; });
      check(r[0] >= 140 && r[1] <= 667, "bigger stop: the reveal map is larger and Sail on still fits a 375 x 667 phone", JSON.stringify(r));
      await t.ctx.close();
    }
    // ---- W9: Mystery starts new players in Quick mode (players with a game keep Tiles); Ballast's card keeps the tallest stack
    {
      const q = [];
      for (const [u, key] of [["city.html", "dailycity:v2"], ["country.html", "dailycity:country:v1"]]) {
        for (const played of [0, 1]) {
          const ctx = await b.newContext(PHONE);
          await ctx.addInitScript(([k, pl]) => { window.__mxTiles = 0; if (pl && !sessionStorage.__t) { localStorage.setItem(k, JSON.stringify({ games: { 3: { moves: "", pins: [], done: true, won: true, score: 900, r: 3 } }, results: {}, seenHelp: true })); sessionStorage.__t = 1; } }, [key, played]);
          const p = await ctx.newPage(); await p.goto(U + u + "#day-24", { waitUntil: "domcontentloaded" }); await p.waitForTimeout(700);
          q.push(await p.evaluate(() => document.documentElement.classList.contains("mx-quick")));
          await ctx.close();
        }
      }
      check(q.join() === "true,false,true,false", "mystery: a new player starts in Quick mode; a player with a saved game keeps Tiles", JSON.stringify(q));
      const t = await page(b, U + "ballast.html", { storage: { "dailycity:ballast:v1": JSON.stringify({ tut: 1, results: {}, levels: {} }) }, wait: 600 });
      check(await t.p.evaluate(() => __ballast.shotH({ d: 300, p: [[0, -10, 5, -40], [3, -25]] }) === 40 && __ballast.shotH(null) === 0), "ballast: the share picture measures a stack's height, so the card keeps the tallest one");
      await t.ctx.close();
    }
    // ---- W10 (scorecard 6, bugs): no "Your best" from a first game or a stale book; one stats row; Ballast keeps the
    // overboard count through Menu then Carry on; Atlas texts agree on 625; old addresses redirect; the 404 page
    {
      const day = await (async () => { const t = await page(b, U + "city.html", { wait: 300 }); const n = await t.p.evaluate(() => MXS.today()); await t.ctx.close(); return n; })();
      const win = async (storage) => { const t = await page(b, U + "city.html", { storage, wait: 1200 }); await t.p.evaluate(() => __lf.confirmAt([__lf.P.lon, __lf.P.lat])); await t.p.waitForTimeout(4000);
        const r = await t.p.evaluate(() => ({ line: (document.querySelector("#endBody .mx-daily") || {}).textContent || "", rows: [...document.querySelectorAll("#endBody .stats, #endBody .mx-stats")].filter((e) => e.offsetParent).length })); await t.ctx.close(); return r; };
      const first = await win({ "mx:scores:city": JSON.stringify({ [day - 3]: 2000 }) });
      check(/Played today/.test(first.line) && !/best/i.test(first.line) && first.rows === 1, "best line: a first game makes no 'Your best' claim and an old score book is ignored; one stats row", JSON.stringify(first));
      const save = { games: {}, results: { [day - 1]: { won: true, score: 500, pins: 2 } }, seenHelp: true };
      const second = await win({ "dailycity:v2": JSON.stringify(save) });
      check(/A new personal best\. Beat yesterday's 500 points\./.test(second.line), "best line: read from this player's own saved results", second.line);
      const BS = { "dailycity:ballast:v1": JSON.stringify({ tut: 1, results: {}, levels: {} }) };
      const t = await page(b, U + "ballast.html", { storage: BS, wait: 900 });
      await t.p.evaluate(() => { if (!__ballast.run() || __ballast.run().mode !== "daily") document.querySelector("#dailyBtn").click(); }); await t.p.waitForTimeout(300);
      await t.p.evaluate(() => { const B = __ballast; B.flat(); B.drop(); B.settle(); B.S().lost.push("XX"); }); await t.p.waitForTimeout(200);
      await t.p.evaluate(() => document.querySelector("#chartBtn").click()); await t.p.waitForTimeout(200);
      await t.p.evaluate(() => { const g = document.querySelector("#leaveGo"); if (g) g.click(); }); await t.p.waitForTimeout(200);
      await t.p.evaluate(() => document.querySelector("#dailyBtn").click()); await t.p.waitForTimeout(300);
      const lost = await t.p.evaluate(() => [__ballast.S().lost.length, document.querySelector("#hLost").textContent]);
      check(lost[0] === 1 && /^1 of/.test(lost[1]), "ballast: Menu then Carry on keeps this load's overboard count", JSON.stringify(lost));
      await t.ctx.close();
      const fs = require("fs"), path = require("path"), root = path.join(__dirname, "..");
      const g = fs.readFileSync(path.join(root, "games/index.html"), "utf8"), h = fs.readFileSync(path.join(root, "how-to-play/index.html"), "utf8");
      check(/The ten tiniest countries count about halfway/.test(h) && !/625/.test(g + h), "atlas: How to play says the ten tiniest countries count about halfway");
      for (const u of ["deadreckoning.html", "logbook.html"]) { const r = await fetch(U + u, { redirect: "manual" }); check(r.status === 301 && r.headers.get("location") === "/daily.html", "redirects: /" + u + " goes to /daily.html with a 301", r.status + " " + r.headers.get("location")); }
      const s2 = await start({ noRedirects: true }), ctx = await b.newContext(PHONE), p = await ctx.newPage();
      await p.goto(s2.url + "logbook.html"); await p.waitForTimeout(600);
      check(/\/daily\.html$/.test(new URL(p.url()).pathname), "redirects: the 404 page's script sends /logbook.html to /daily.html too", p.url());
      await p.goto(s2.url + "no/such/page.html"); await p.waitForTimeout(400);
      const f = await p.evaluate(() => { const a = document.querySelector("a.play"); return { txt: a.textContent, bg: getComputedStyle(a).backgroundColor, home: [...document.querySelectorAll("nav.foot a")].some((x) => x.textContent === "Home" && /mapelago\.com\/$/.test(x.href)) }; });
      check(f.txt === "Play today's games" && f.bg === "rgb(168, 68, 46)" && f.home, "404 page: the standard button colour, 'Play today's games', and a footer link home", JSON.stringify(f));
      await ctx.close(); s2.close();
    }
    // ---- W11 (scorecard 6, phone and copy): Atlas name and share, Mystery map after a miss, every clue, Quick layout,
    // the 75 km phone radius from No. 28, Ballast question above the deck, Daily Voyage pin button, How to play, home
    {
      const fs = require("fs"), path = require("path"), root = path.join(__dirname, "..");
      const rd = (f) => fs.readFileSync(path.join(root, f), "utf8");
      const fa = rd("fathoms.html"), ga = rd("games/index.html"), ht = rd("how-to-play/index.html");
      check(/<title>Atlas: /.test(fa) && /How to play Atlas/.test(fa) && /Atlas No\. \$\{k\}/.test(fa) && />Atlas<\/a><\/h2>/.test(ga) && !/Play Fathoms|>Atlas: Fathoms</.test(ga + ht), "atlas: the game is called Atlas wherever players see it, its share line included");
      check(/Five short games a day/.test(ht) && /<h2 id="mystery">/.test(ht) && !/every missed pin costs 150/.test(ht), "how to play: five games, Mystery has its own section, no flat 150 a miss");
      check(["city.html", "country.html"].every((f) => { const t = rd(f); return !/costs 150 and opens/.test(t) && /You have five/.test(t) && /Each miss costs 200/.test(t) && !/5 pins, 200 a miss\. 5 pins/.test(t); }), "mystery: the copy matches Quick (five pins, 200 a miss) and drops 'every missed pin costs 150'");
      const at = await page(b, U + "fathoms.html#day-26", { ctx: { viewport: { width: 375, height: 667 } }, wait: 1000 });
      await at.p.click("#fpass"); await at.p.waitForTimeout(400);
      const a1 = await at.p.evaluate(() => ({ dots: [...document.querySelectorAll("#dots li")].map((l) => l.getBoundingClientRect().right), mini: (document.querySelector("canvas.mx-mini") || { getBoundingClientRect: () => ({ height: 0 }) }).getBoundingClientRect().height }));
      for (let i = 0; i < 6; i++) { await at.p.click("#fnext"); await at.p.waitForTimeout(200); await at.p.click("#fpass"); await at.p.waitForTimeout(200); }
      await at.p.click("#fnext"); await at.p.waitForTimeout(400);
      const sh = await at.p.evaluate(() => document.querySelector("#shareText").textContent);
      check(a1.dots.length === 7 && a1.dots.every((r) => r <= 375) && /^Mapelago Atlas No\. 26 /.test(sh) && /\n(⏭️){7}\n/.test(sh) && /⏭️ pass/.test(sh), "atlas: seven progress boxes fit at 375 px; a pass has its own share mark; the share says Atlas", JSON.stringify([a1.dots, sh]));
      await at.ctx.close();
      const m = await page(b, U + "city.html", { storage: { "dailycity:mode": "tiles" }, ctx: { viewport: { width: 390, height: 844 } }, wait: 1300 });
      await m.p.evaluate(() => { document.querySelector("#pinBtn").click(); }); await m.p.waitForTimeout(500);
      await m.p.evaluate(() => __lf.confirmAt([0, 0])); await m.p.waitForTimeout(400);
      const toastTop = await m.p.evaluate(() => document.querySelector("#toast").getBoundingClientRect().top);
      await m.p.waitForTimeout(1300);
      const mm = await m.p.evaluate(() => ({ open: !document.querySelector("#mapModal").hidden, title: document.querySelector("#mapTitle").textContent }));
      check(mm.open && /^Pin 2 of 3/.test(mm.title) && toastTop < 120, "mystery: after a miss the map stays open for the next pin, and the toast sits at the top, clear of the zoom buttons", JSON.stringify([mm, toastTop]));
      await m.p.evaluate(() => document.querySelector("#closeMap").click());
      const dirs = ["left", "up", "right", "down"]; for (let i = 0; i < 300; i++) { if (await m.p.evaluate(() => document.querySelectorAll("#clues .clue").length) >= 4) break; await m.p.evaluate((d) => __lf.move(d), dirs[i % 4]); }
      const cl = await m.p.evaluate(() => [...document.querySelectorAll("#clues .clue")].map((c) => { const r = c.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth + 1 && r.width > 0; }));
      check(cl.length >= 4 && cl.every(Boolean), "mystery: every clue so far is on screen (no sideways carousel)", JSON.stringify(cl));
      await m.ctx.close();
      const tall = await page(b, U + "city.html", { storage: { "dailycity:mode": "tiles" }, ctx: { viewport: { width: 390, height: 800 } }, wait: 1300 });
      for (let i = 0; i < 300; i++) { if (await tall.p.evaluate(() => document.querySelectorAll("#clues .clue").length) >= 4) break; await tall.p.evaluate((d) => __lf.move(d), dirs[i % 4]); }
      await tall.p.waitForTimeout(400);
      const pb = await tall.p.evaluate(() => document.querySelector("#pinBtn").getBoundingClientRect().bottom);
      check(pb <= 800, "mystery: with four clues open the Drop button stays on an 800 px screen", String(pb));
      await tall.ctx.close();
      const q = await page(b, U + "city.html", { desktop: true, ctx: { viewport: { width: 1280, height: 800 } }, wait: 1200 });
      await q.p.evaluate(() => document.querySelector('#mxMode [data-m="quick"]').click()); await q.p.waitForTimeout(300);
      const qw = await q.p.evaluate(() => [document.querySelector(".app").getBoundingClientRect().width, !!document.querySelector("#soundBtn, [aria-label*='ound']")]);
      check(qw[0] > 900 && qw[1], "mystery: Quick keeps the wide layout and the sound button at desktop", JSON.stringify(qw));
      await q.ctx.close();
      const near = async (d) => { const t = await page(b, U + "city.html#day-" + d, { ctx: { viewport: { width: 390, height: 844 } }, wait: 1300 }); await t.p.evaluate(() => __lf.confirmAt([__lf.P.lon, __lf.P.lat + 0.58])); await t.p.waitForTimeout(1600); const r = await t.p.evaluate(() => __lf.S().won); await t.ctx.close(); return r; };
      const r51 = await near(51), r52 = await near(52);
      check(!r51 && r52, "mystery: from No. 52 a pin 64 km off finds the city on a phone-sized screen (75 km), not before", JSON.stringify([r51, r52]));
      const dn = await page(b, U + "index.html", { storage: { "dailycity:v2": JSON.stringify({ games: {}, results: { 26: { won: true, score: 800, pins: 1 } } }) }, clock: new Date("2026-12-09T12:00:00Z"), wait: 900 });
      const d1 = await dn.p.evaluate(() => { const c = MXS.info().find((s) => s.game.id === "city"); return [c.doneToday, document.body.innerText.includes("To be continued"), (document.querySelector(".mx-site") || {}).textContent || "", c.playedToday, MXS.siteStreak().doneToday]; });
      check(d1[0] === false && !d1[1] && !/of today.s \d+ played/.test(d1[2]), "home: Mystery is done today only with both modes; one streak sentence; a plain count of games left", JSON.stringify(d1));
      check(d1[3] === true && d1[4] === 1, "home: one Mystery mode still counts as played today for the streak warning and the played-today count", JSON.stringify(d1));
      await dn.ctx.close();
      const bl = await page(b, U + "ballast.html", { storage: { "dailycity:ballast:v1": JSON.stringify({ tut: 1, results: {}, levels: {} }) }, ctx: { viewport: { width: 390, height: 664 } }, wait: 1200 });
      const bq = await bl.p.evaluate(() => { const nb = document.querySelector("#nameBox").getBoundingClientRect(), st = document.querySelector("#stage").getBoundingClientRect(), dr = document.querySelector("#dropBtn").getBoundingClientRect(), c = document.querySelector("#contBtn"); const ev = new KeyboardEvent("keydown", { key: " ", cancelable: true, bubbles: true }); document.body.dispatchEvent(ev); return { above: nb.bottom <= st.top, cont: !!c.closest(".ctrl") && c.parentNode === document.querySelector("#dropBtn").parentNode, drop: dr.bottom <= innerHeight, space: ev.defaultPrevented }; });
      check(bq.above && bq.cont && bq.drop && bq.space, "ballast: the question above the play field, Continue in Drop's place, deck and controls on a 664 px screen, Space never scrolls", JSON.stringify(bq));
      await bl.ctx.close();
      const dv = await page(b, U + "daily.html#day-26", { desktop: true, ctx: { viewport: { width: 1280, height: 720 } }, wait: 1200 });
      const lk = await dv.p.evaluate(() => document.querySelector("#lock").getBoundingClientRect().bottom);
      check(lk <= 720, "daily voyage: Lock in my pin is above the fold at 1280 x 720", String(lk));
      await dv.ctx.close();
    }
    // ---- W12 (scorecard 6): the steeper week, from No. 52 (MXS.steep, Monday 4 January 2027): Mystery country follows the
    // week, Quick opens two clues on Monday and Tuesday, the map says where the last pin was, Crossings par by weekday with
    // the hint cap, Atlas takes Kosovo, Daily Ballast's Saturday overboard limit, and How to play states it all
    {
      const start0 = +/var STEEP = (\d+);/.exec(fs.readFileSync(path.join(__dirname, "../site.js"), "utf8"))[1];
      check(start0 === 52 && (start0 - 1) % 7 === 2, "steeper week: starts at No. 52, a Monday", String(start0));
      const pick = async (n) => { const x = await page(b, U + "country.html?w12=" + n + "#day-" + n, { wait: 900, storage: { "dailycity:country:mode": "quick" } }); const r = await x.p.evaluate(() => [__lf.P.city, __lf.P.cid, document.querySelectorAll("#clues > .clue.open, .clues > .clue.open").length]); await x.ctx.close(); return r; };
      const c = {}; for (let n = 51; n <= 58; n++) c[n] = await pick(n);
      const vm0 = require("vm"), dvBox = { window: {} }; for (const f of ["daily-data.js", "daily-plan.js"]) vm0.runInNewContext(fs.readFileSync(path.join(__dirname, "..", f), "utf8"), dvBox);
      const areaOf = (id) => (dvBox.window.DV.C.concat(dvBox.window.DVPLAN.C).find((x) => x[2] === id) || [])[3], wk = [52, 53, 54, 55, 56, 57, 58].map((n) => areaOf(c[n][1]));
      check(wk.every(Boolean) && wk[0] === Math.max(...wk) && wk[5] === Math.min(...wk), "mystery country: from No. 52 Monday has the largest country of its week and Saturday the smallest", JSON.stringify([c, wk]));
      check(c[51][2] === 1 && c[52][2] === 2 && c[53][2] === 2 && [54, 55, 56, 57, 58].every((n) => c[n][2] === 1), "mystery quick: Monday and Tuesday open with two clues from No. 52, other days with one", JSON.stringify(c));
      const mm = await page(b, U + "city.html#day-26", { wait: 900 });
      await mm.p.evaluate(() => { const o = document.querySelector("#pinBtn"); o && o.click(); }); await mm.p.waitForTimeout(400);
      await mm.p.evaluate(() => __lf.confirmAt([0, -80])); await mm.p.waitForTimeout(1800);
      const mh = await mm.p.evaluate(() => [document.querySelector("#mapModal").hidden, document.querySelector("#mapHint").textContent]);
      check(mh[0] === false && /^Last pin: [\d,]+ km off, head (north|south|east|west|northeast|northwest|southeast|southwest)\. /.test(mh[1]), "mystery: after a miss the open map says how far off the last pin was and which way to head", JSON.stringify(mh));
      await mm.ctx.close();
      const cr = await page(b, U + "crossings.html", { wait: 500 });
      const pars = await cr.p.evaluate(() => [51, 52, 53, 54, 55, 56, 57, 58].map((n) => { const d = __cross.daily(n); return [n, __cross.dist[d.from][d.to] - 1, !!d.cap]; }));
      check(pars.filter((x) => x[0] >= 52).every((x) => x[2] && x[1] === [3, 2, 2, 3, 3, 4, 4][(x[0] + 5) % 7]) && !pars[0][2], "crossings: from No. 52 par is 2 on Monday and Tuesday, 3 midweek and Sunday, 4 on Friday and Saturday, with the hint cap", JSON.stringify(pars));
      await cr.ctx.close();
      const fk = async (n) => { const x = await page(b, U + "fathoms.html?w12=" + n + "#day-" + n, { wait: 600 }); const r = await x.p.evaluate(() => { try { return __fath.cap("XK"); } catch (e) { return null; } }); await x.ctx.close(); return r; };
      check(await fk(51) === null && await fk(52) === "Pristina", "atlas: Kosovo (capital Pristina) is an answer from No. 52, not before");
      const bl = await page(b, U + "ballast.html", { wait: 500 });
      const sp = await bl.p.evaluate(() => [__ballast.dailyLevel(57, 3).spare, __ballast.dailyLevel(54, 3).spare, __ballast.dailyLevel(50, 3).spare, [52, 53, 54, 55, 56, 57].map((n) => __ballast.dailyLevel(n, 1).deck).join(), [52, 54, 57].map((n) => [3, 5, 7].reduce((s, l) => { const L = __ballast.dailyLevel(n, l); return s + L.lineKm / L.list.reduce((x, cc) => x + Math.sqrt(__ballast.area(cc)), 0); }, 0))]);
      check(sp[0] === 1 && sp[1] == null && sp[2] == null && sp[3] === "227,220,213,205,198,191" && sp[4][0] < sp[4][1] && sp[4][1] < sp[4][2], "ballast: from No. 52 Saturday allows one overboard; through the week the deck narrows and the line rises", JSON.stringify(sp));
      await bl.p.evaluate(() => { const B = __ballast; B.startDaily(); }); await bl.ctx.close();
      const six = await page(b, U + "ballast.html#day-52", { storage: { "dailycity:ballast:v1": JSON.stringify({ tut: 1, results: {}, levels: {} }) }, ctx: { viewport: { width: 375, height: 667 } }, wait: 900 });
      const sx = await six.p.evaluate(() => { const B = __ballast; B.startDaily(); B.run().lvl = 3; B.start(B.dailyLevel(52, 3)); B.aim(0); B.drop(); B.tick(150); const o = [...document.querySelectorAll("#nameOpts .opt")]; return [o.length, document.querySelector("#dropBtn").getBoundingClientRect().bottom <= innerHeight, o.every((x) => x.scrollWidth <= x.clientWidth + 1)]; });
      check(sx[0] === 6 && sx[1] && sx[2], "ballast: from No. 52 naming has six choices from level 3, and the whole game still fits a 375 x 667 phone", JSON.stringify(sx));
      await six.ctx.close();
      // the rules pages: from No. 52 they show the steeper week's rules, and until then only the ones in force
      const rules = async (hash, date) => { const x = await page(b, U + "how-to-play/" + hash, { clock: new Date(date), wait: 700 }); const r = await x.p.evaluate(() => document.querySelector("main").innerText); await x.ctx.close(); return r; };
      const now = await rules("", "2026-12-30T12:00:00Z"), then = await rules("", "2027-01-04T12:00:00Z");
      const NEW = [/can't go above 600/, /within 75 km on a phone/, /\(in the Daily on a Saturday, two\)/, /a wrong name costs 5/, /waits beside the ship/, /225 on a Saturday/, /Quick starts with two/, /half marks at 200 km, or 120 km on a Saturday/, /Monday's prompts are the easiest/];
      check(NEW.every((r) => !r.test(now)) && NEW.every((r) => r.test(then)) && /4 January 2027/.test(then), "how to play: the steeper week's rules show from No. 52 and not before", JSON.stringify(NEW.map((r) => [r.test(now), r.test(then)])));
    }
    // ---- W13 (scorecard 6): from No. 52 Atlas's depth takes turns over three days (largest city, area, coastline)
    {
      const at = async (n) => { const x = await page(b, U + "fathoms.html?w13=" + n + "#day-" + n, { wait: 700 }); const r = await x.p.evaluate(() => { const S = __fath.S(), w = (cc) => __fath.why(cc);
        const by = (re, num) => S.prompts.every((q, i) => { const v = q.answers.map(w).filter((t) => re.test(t)).map(num); return v.every((y, k) => k === 0 || y <= v[k - 1]); });
        return { fr: w("FR"), ch: w("CH"), lede: (document.querySelector("#lede") || {}).innerText || "", coast: by(/km of coastline|^landlocked$/, (t) => (t === "landlocked" ? 0 : +t.replace(/[^\d]/g, ""))),
          land: S.prompts.map((q, i) => [...new Set(q.answers.filter((cc) => w(cc) === "landlocked").map((cc) => __fath.depth(i, cc)))]).filter((a) => a.length) }; }); r.errs = x.p.errs.length; await x.ctx.close(); return r; };
      const a51 = await at(51), a52 = await at(52), a53 = await at(53), a54 = await at(54), a55 = await at(55);
      check(a51.fr === "" && a54.fr === "" && [a52, a55].every((a) => /^[\d,]+ km²$/.test(a.fr)) && a53.fr === "4,853 km of coastline" && a53.ch === "landlocked" && a53.coast && ![a51, a52, a53, a54, a55].some((x) => x.errs), "atlas: No. 52 ranks by area, No. 53 by coastline (CIA figures), No. 54 by largest city, then round again; No. 51 is unchanged", JSON.stringify([a51, a52, a53, a54, a55]));
      check(a53.land.length > 0 && a53.land.every((d) => d.length === 1 && d[0] === 1000), "atlas: on a coastline day every landlocked answer shares the top 1,000", JSON.stringify(a53.land));
      check([a52, a53, a54].every((a) => a.lede.length > 10 && a.lede.split(/\s+/).length <= 20) && new Set([a52.lede, a53.lede, a54.lede]).size === 3, "atlas: the day's rule stands at the top, in 20 words or fewer", JSON.stringify([a52.lede, a53.lede, a54.lede]));
      const z = await page(b, U + "fathoms.html?w13z#day-54", { wait: 700 });
      const first = await z.p.evaluate(() => { const q = __fath.S().prompts[0]; return __fath.name(0, q.answers[0]); });
      await z.p.fill("#fin", first); await z.p.waitForTimeout(300); await z.p.click("#fgo"); await z.p.waitForTimeout(400);
      const zt = await z.p.evaluate(() => document.querySelector("#shownTitle").textContent); await z.ctx.close();
      check(/fits, but it's the shallowest answer: 0 fathoms\./.test(zt), "atlas: from No. 52 the shallowest right answer scores 0 and is still shown as right", zt);
      // right answers the fixed lists used to leave out, on whichever day of the next 60 each prompt falls; and each week runs from easy to hard
      const x = await page(b, U + "fathoms.html#day-52", { wait: 700 });
      const days = []; for (let n = 52; n <= 114; n++) { await x.p.goto(U + "fathoms.html?wk=" + n + "#day-" + n, { waitUntil: "domcontentloaded" }); await x.p.waitForFunction(() => !!window.__fath); days.push(await x.p.evaluate(() => __fath.S().prompts.map((q) => [q.ask, q.answers, q.ez]))); }
      const lastOn = {}; let nearest = 99, five = 0; days.forEach((d, i) => { const g = {}; d.forEach((q) => { if (lastOn[q[0]] != null) nearest = Math.min(nearest, i - lastOn[q[0]]); lastOn[q[0]] = i; const k = q[0].replace(/[A-Z][\w' -]+\.$/, ""); g[k] = (g[k] || 0) + 1; }); five = Math.max(five, ...Object.values(g)); });
      check(nearest >= 21 && days.every((d) => new Set(d.map((q) => q[0])).size === 7), "atlas: every day of nine weeks has seven different prompts, and none is back inside 21 days", nearest + " days");
      const find = (ask) => (days.flat().find((q) => q[0] === ask) || [0, []])[1];
      const must = [["Name a country that uses the euro.", ["VA", "ME", "XK"]], ["Name a country with exactly one land neighbour.", ["VA"]], ["Name a country with a land area under 1,000 km².", ["VA", "ST"]], ["Name a country that borders Zambia.", ["BW"]], ["Name a country that borders Somalia.", ["DJ"]]];
      check(must.every(([ask, l]) => !find(ask).length || l.every((cc) => find(ask).includes(cc))) && must.filter(([ask]) => find(ask).length).length >= 3, "atlas: Vatican City, Montenegro, Kosovo and the two short borders are right answers from No. 52", JSON.stringify(must.map(([ask, l]) => [ask, find(ask).length, l.filter((cc) => !find(ask).includes(cc))])));
      // 0.15.90: no trick prompts. Right under a second name or capital in use today, right by the law, or by legal tender
      const has = [["Name a capital city in Africa that starts with M.", "SZ"], ["Name a country that starts with C.", "CI"], ["Name a country whose phone code starts with +6.", "TV"], ["Name a country where people drive on the left.", "TV"], ["Name a country where English is an official language.", "BI"], ["Name a country that uses the US dollar.", "ZW"]];
      const not = [["Name a country where English is an official language.", "ER"], ["Name a country where Swahili is an official language.", "CD"], ["Name a country that covers less land than Lebanon.", "XK"]];
      check(has.every(([ask, cc]) => find(ask).includes(cc)) && not.every(([ask, cc]) => find(ask).length >= 4 && !find(ask).includes(cc)), "atlas: Mbabane, Côte d'Ivoire, Tuvalu, Burundi and Zimbabwe are right where they fit; no language or size is claimed that the sources don't give", JSON.stringify([has.filter(([a, c]) => !find(a).includes(c)), not.filter(([a, c]) => find(a).includes(c) || find(a).length < 4)]));
      const sort1 = (q) => (/\bborders\b/.test(q) ? "border" : /covers|land area/.test(q) ? "size" : /starts with [A-Z]\.$/.test(q) ? "letter" : q), most = days.map((d) => Math.max(...Object.values(d.reduce((g, q) => { const k = sort1(q[0]); g[k] = (g[k] || 0) + 1; return g; }, {}))));
      check(Math.max(...most) <= 4, "atlas: no day of the first nine weeks has more than four prompts of one kind (No. 48 had six about borders)", most.join(" "));
      const ease = days.map((d) => d.reduce((s, q) => s + 1 - Math.exp(-q[2]), 0)), W = []; /* prompts of seven a typical player can answer */ for (let w = 0; w < 9; w++) W.push(ease.slice(w * 7, w * 7 + 7));
      check(W.every((w) => Math.max(w[0], w[1]) === Math.max(...w) && w[5] === Math.min(...w) && w[0] > w[2] && w[2] > w[4] && w[5] >= 2.5 && w[0] >= 5.5), "atlas: every week runs from easy to hard, and a typical player can still answer some of Saturday's", JSON.stringify(W.map((w) => w.map((v) => +v.toFixed(1)))));
      await x.ctx.close();
    }
    // ---- W13c (0.15.90): no trick prompts. An answer that turns on a technicality, a dispute, the edge of a continent or an old
    // name costs nothing in Atlas and the Daily Voyage: the game says why, right under the box, and asks again
    {
      const x = await page(b, U + "fathoms.html#day-52", { ctx: { viewport: { width: 375, height: 667 } }, wait: 600 }), say = [];
      const dayOf = {}; for (let n = 52; n <= 114; n++) { await x.p.goto(U + "fathoms.html?w13c=" + n + "#day-" + n, { waitUntil: "domcontentloaded" }); await x.p.waitForFunction(() => !!window.__fath); (await x.p.evaluate(() => __fath.S().prompts.map((q) => q.ask))).forEach((q) => { dayOf[q] = dayOf[q] || n; }); }
      const ask = async (q, names) => { const n = dayOf[q]; if (!n) { say.push(q + ": not dealt"); return []; } await x.p.goto(U + "fathoms.html?w13d=" + encodeURIComponent(q) + "#day-" + n, { waitUntil: "domcontentloaded" }); await x.p.waitForFunction(() => !!window.__fath); await x.p.evaluate(() => { try { localStorage.removeItem("dailycity:fathoms:v1"); } catch (e) {} }); await x.p.reload({ waitUntil: "domcontentloaded" }); await x.p.waitForFunction(() => !!window.__fath);
        const at = await x.p.evaluate((q) => __fath.S().prompts.findIndex((o) => o.ask === q), q); for (let i = 0; i < at; i++) { await x.p.click("#fpass"); await x.p.click("#fnext"); }
        const out = []; for (const t of names) { await x.p.fill("#fin", t); await x.p.click("#fgo"); await x.p.waitForTimeout(60); out.push(await x.p.evaluate((at) => { const f = document.querySelector("#say").getBoundingClientRect(), g = document.querySelector("#fgo").getBoundingClientRect(), again = document.querySelector("#shown").hidden; return [again ? document.querySelector("#say").textContent : document.querySelector("#shownTitle").textContent, __fath.S().picks.length - at, !again || (f.height > 0 && f.bottom <= g.top)]; }, at)); }
        return out; };
      const one = await ask("Name a country with exactly one land neighbour.", ["Canada", "Denmark", "Portugal"]);
      check(one.length === 3 && one[0][0] === "Canada also meets Denmark, on Hans Island. Try another." && one[1][0] === "Denmark also meets Canada, on Hans Island. Try another." && one[0][1] === 0 && one[1][1] === 0 && one[0][2] && /^Portugal: [\d,]+ fathoms\.$/.test(one[2][0]) && one[2][1] === 1, "atlas: Canada for one land neighbour costs nothing; the reason shows between the box and the button, and Portugal then counts", JSON.stringify(one));
      const eu = await ask("Name a country in Europe.", ["Georgia", "Japan"]);
      check(eu.length === 2 && eu[0][0] === "Georgia counts as Asia here. Try another." && eu[0][1] === 0 && /^Japan doesn't fit\. 0 fathoms\.$/.test(eu[1][0]), "atlas: a country on the edge of two continents asks again; a plainly wrong answer is still wrong", JSON.stringify(eu));
      const rest = [await ask("Name a country that starts with S.", ["Swaziland"]), await ask("Name a country where English is an official language.", ["Eritrea"]), await ask("Name a country that covers less land than Lebanon.", ["Kosovo"]), await ask("Name a country in Africa that covers more land than Guinea-Bissau.", ["Lesotho"]), await ask("Name a capital city in Africa that starts with M.", ["Mbabane"])].map((r) => (r[0] || ["-"])[0]);
      check(rest[0] === "Here it goes by Eswatini. Try another." && /^Eritrea's constitution names no official language\./.test(rest[1]) && rest[2] === "Kosovo and Lebanon are almost the same size. Try another." && rest[3] === "Guinea-Bissau is larger than Lesotho only if you count its water. Try another." && /^Mbabane: [\d,]+ fathoms\.$/.test(rest[4]), "atlas: an old name, a dispute, a near tie and inland water ask again; a second capital counts under its own name", JSON.stringify(rest) + say.join());
      check(!x.p.errs.length, "atlas: no errors while asking again", x.p.errs.join(";")); await x.ctx.close();
      // the Daily Voyage's naming stop does the same
      const vm = require("vm"), box = { window: {} }; for (const f of ["daily-data.js", "daily-plan.js"]) vm.runInNewContext(fs.readFileSync(path.join(__dirname, "..", f), "utf8"), box); const D = box.window.DV, P = box.window.DVPLAN;
      check(!JSON.stringify([D.C.concat(P.C).map((c) => c[1]), D.P.map((p) => p.slice(0, 2)), D.F.map((f) => f && f[1])]).includes("\\\\"), "daily voyage: no name on the page shows a code instead of a letter (Türkiye)");
      const dv = async (q, names) => { const qi = P.Q.findIndex((o) => o[0] === q), t = P.S.findIndex((r, i) => i % 3 === 0 && r[5] === qi), n = 52 + t; if (t < 0) return [["not dealt: " + q]];
        const y = await page(b, U + "daily.html#day-" + n, { storage: { "dailycity:dailyvoyage:v1": JSON.stringify({ results: {}, game: { n, at: 2, pts: [25, 25], tries: 0 } }) }, ctx: { viewport: { width: 375, height: 667 } }, wait: 500 }), out = [];
        for (const t2 of names) { await y.p.fill("#din", t2); await y.p.click("#dgo"); await y.p.waitForTimeout(80); out.push(await y.p.evaluate(() => { const w = document.querySelector("#dwhy"), g = document.querySelector("#dgo"), i = document.querySelector("#din"); return [w.textContent || document.querySelector("#say").textContent, __dv.total(), !w.textContent || (!i.disabled && w.getBoundingClientRect().bottom <= g.getBoundingClientRect().top)]; })); }
        if (y.p.errs.length) out.push(y.p.errs); await y.ctx.close(); return out; };
      const d1 = await dv("Name a country with exactly one land neighbour.", ["Canada", "Lesotho"]), d2 = await dv("Name a country where French is an official language.", ["Lebanon", "zzz", "Belgium"]);
      check(d1.length === 2 && d1[0][0] === "Canada also meets Denmark, on Hans Island. Try another." && d1[0][1] === 50 && d1[0][2] && /^Lesotho fits/.test(d1[1][0]) && d1[1][1] > 50, "daily voyage: the naming stop asks again for Canada, right under the box, and nothing is lost", JSON.stringify(d1));
      check(d2.length === 3 && /only Arabic is official\. Try another\.$/.test(d2[0][0]) && d2[1][0] === "No country matches that. Check the spelling." && d2[1][2] && /^Belgium fits/.test(d2[2][0]), "daily voyage: Lebanon isn't a right answer for French (review/data-changes.md), and asks again", JSON.stringify(d2));
    }
    // ---- W13d (0.15.90): the Daily Voyage keeps what was played. A reload after an answer goes on to the next stop (the same stop
    // was asked again and both answers counted, up to 125 of 100); the fourth answer saves the day even if the page is closed there
    {
      const K = "dailycity:dailyvoyage:v1", st = (o) => ({ [K]: JSON.stringify(Object.assign({ results: {} }, o)) }), saved = (p) => p.evaluate((k) => JSON.parse(localStorage.getItem(k)), K), box667 = { viewport: { width: 375, height: 667 } };
      const x = await page(b, U + "daily.html#day-53", { ctx: box667, wait: 500 }); await x.p.click("#leg .opt"); await x.p.waitForTimeout(250); const before = await x.p.evaluate(() => __dv.total()); await x.p.reload(); await x.p.waitForTimeout(500);
      const again = await x.p.evaluate(() => [document.querySelector("#kind").textContent, __dv.G().pts.length, __dv.total()]); check(/^Stop 2 of 4/.test(again[0]) && again[1] === 1 && again[2] === before, "daily voyage: a reload after an answer goes on to the next stop, and the answer counts once", JSON.stringify(again)); await x.ctx.close();
      const y = await page(b, U + "daily.html#day-53", { storage: st({ results: { 52: { score: 60, pts: [10, 25, 25, 0] } }, game: { n: 53, at: 3, pts: [25, 25, 18], tries: 0 } }), ctx: box667, wait: 500 }); await y.p.waitForFunction(() => window.__WORLD); await y.p.click("#pinmap", { position: { x: 100, y: 60 } }); await y.p.click("#lock"); await y.p.waitForTimeout(150); const s1 = await saved(y.p);
      check(!s1.game && s1.results[53] && s1.results[53].pts.length === 4 && s1.results[53].score === s1.results[53].pts.reduce((q, w) => q + w, 0) && s1.results[52].score === 60, "daily voyage: the fourth answer saves the day, before See the voyage", JSON.stringify(s1));
      await y.p.goto(U + "daily.html?again=1#day-53"); await y.p.waitForTimeout(500); const fin = await y.p.evaluate(() => [document.querySelector("#done").hidden, document.querySelector("#streak").textContent, [...document.querySelectorAll("#route text")].map((t) => t.textContent).join(" ")]); check(fin[0] === false && /streak: 2 days/.test(fin[1]) && !/[1-4]/.test(fin[2]), "daily voyage: a finished day opened again shows the streak and its marks on the route, not the stop numbers", JSON.stringify(fin)); await y.ctx.close();
      const z = await page(b, U + "daily.html#day-54", { storage: st({ results: { 52: { score: 125, pts: [25, 25, 25, 25, 25] } }, game: { n: 53, at: 3, pts: [18, 25, 25, 12], tries: 0 } }), wait: 500 }), s2 = await saved(z.p); check(s2.results[53] && s2.results[53].score === 80 && s2.results[52].score === 100 && s2.results[52].pts.length === 4 && !z.p.errs.length, "daily voyage: a finished day an older version left unsaved is counted, and a result a reload made too long is cut to four stops", JSON.stringify(s2) + z.p.errs.join()); await z.ctx.close();
      // the tables: before No. 52 a name is matched as it was (that table has no North Korea, and the finder took it for the South)
      const nk = []; for (const [n, t, at, pts] of [[42, "North Korea", 3, [20, 25, 25]], [42, "Vietnam", 3, [20, 25, 25]]]) { const v = await page(b, U + "daily.html#day-" + n, { storage: st({ game: { n, at, pts, tries: 0 } }), wait: 500 }); await v.p.fill("#din", t); await v.p.click("#dgo"); await v.p.waitForTimeout(100); nk.push(await v.p.evaluate(() => [document.querySelector("#dwhy").textContent, __dv.G().pts.length])); await v.ctx.close(); }
      check(nk[0][0] === "Pick a country from the list." && nk[0][1] === 3 && nk[1][1] === 4, "daily voyage: on a day before No. 52 a country its table lacks costs nothing", JSON.stringify(nk));
      const vm = require("vm"), box = { window: {} }; for (const f of ["daily-data.js", "daily-plan.js"]) vm.runInNewContext(fs.readFileSync(path.join(__dirname, "..", f), "utf8"), box); const D = box.window.DV, P = box.window.DVPLAN, by = {}; D.C.concat(P.C).forEach((c) => { by[c[0]] = c; });
      const own = await page(b, U + "fathoms.html#day-52", { wait: 500 }), U0 = await own.p.evaluate(() => (__fath.U || []).map((c) => [c.cc, c.fame, c.next, c.area])); await own.ctx.close(); check(U0.length > 190, "atlas: its country table can be read", String(U0.length)); const at = Object.fromEntries(U0.map((c) => [c[0], c]));
      const size = Object.values(by).filter((c) => at[c[0]] && (P.F[c[0]] || c[4]) !== (at[c[0]][1] || 0)).map((c) => c[0]); check(!size.length, "daily voyage: from No. 52 every largest city's size is Atlas's, so both games agree on what is deep", size.join());
      const adj = {}; D.E.forEach(([q, w]) => { if (by[q] && by[w]) { (adj[q] = adj[q] || []).push(w); (adj[w] = adj[w] || []).push(q); } });
      const touch = (q, w) => adj[q].includes(w) || (at[q] && at[q][2] || []).includes(w) || (at[w] && at[w][2] || []).includes(q), bad = [], near = [], WET = ["PL,FI", "UG,BY"];
      P.S.forEach((r, i) => { const n = 52 + i, f = r[3], t = r[4], l = adj[f].filter((c) => adj[t].includes(c)); if (touch(f, t)) bad.push(n + ": " + f + "-" + t + " touch"); adj[f].concat(adj[t]).forEach((c) => { if (!l.includes(c) && c !== f && c !== t && touch(c, f) && touch(c, t)) bad.push(n + ": " + c + " touches " + f + " and " + t); }); if (!l.length) bad.push(n + ": nothing between " + f + " and " + t);
        if (i % 2) { const k = [r[1], r[2]]; if (WET.some((q) => q.split(",").every((c) => k.includes(c)))) near.push(n + ": " + k); } });
      check(!bad.length, "daily voyage: no Crossing question has two ends that touch, or a wrong choice that touches both (exclaves counted)", bad.slice(0, 5).join("; ")); check(!near.length, "daily voyage: no Bigger pair that lakes decide", near.join("; "));
      const two = await page(b, U + "daily.html#day-52", { wait: 500 }), nm = await two.p.evaluate(() => ["U.K.", "St. Lucia", "Trinidad & Tobago", "bosnia herzegovina", "N. Korea", "NZ", "Türkiye", "Turkey", "ivory coast"].map((t) => (__dv.find(t) || ["-"])[0]).join()); check(nm === "GB,LC,TT,BA,KP,NZ,TR,TR,CI", "daily voyage: the short and dotted names people type are found", nm); await two.ctx.close();
    }
    // an archive puzzle's header gives its own day's level, never today's as well ("No. 28 · Thu · medium · hard")
    {
      const x = await page(b, U + "country.html#past-28", { storage: { "dailycity:country:v1": '{"seenHelp":true,"games":{},"results":{}}' }, wait: 1900 }), a = await x.p.textContent("#num");
      await x.p.goto(U + "country.html?a=2#past-29", { waitUntil: "domcontentloaded" }); await x.p.waitForTimeout(1900); const c = await x.p.textContent("#num");
      check(a === "No. 28 \u00b7 hard \u00b7 archive" && c === "No. 29 \u00b7 hardest \u00b7 archive", "mystery country archive: the header names only the puzzle's own level", a + " | " + c); await x.ctx.close();
    }
    // ---- W13b (0.15.89): every country and city sits on its own shape. Australia's number on the map is also the Ashmore and
    // Cartier Islands', which used to take its place: a pin in the middle of Australia read "1,841 km off", and it is No. 51
    {
      for (const [f, max, skip] of [["country.html", 50, []], ["city.html", 60, ["Sevastopol, Ukraine", "Berbera, Somalia"]]]) { // the map draws Crimea and Somaliland apart
        const x = await page(b, U + f + "#day-51", { wait: 600 }); await x.p.waitForFunction(() => window.__lf && window.__WORLD);
        const off = await x.p.evaluate(() => __lf.far()), odd = [...new Set(off.filter((c) => (c[1] < 0 || c[1] > max) && !skip.includes(c[0])).map((c) => c.join(" ")))];
        check(off.length >= 195 && !odd.length && !x.p.errs.length, `mystery: every ${f === "city.html" ? "city" : "country"} in the list sits on its own shape on the map`, odd.join(" | "));
        if (f === "country.html") { const won = await x.p.evaluate(() => { __lf.confirmAt([__lf.P.lon, __lf.P.lat]); return [__lf.P.city, __lf.S().won]; }); check(won[0] === "Australia" && won[1], "mystery country: a pin in the middle of Australia finds it (No. 51)", JSON.stringify(won)); }
        await x.ctx.close();
      }
    }
    // ---- W14 (0.15.89): the Daily Voyage's plan (daily-plan.js): every stop once in 60 weeks, on the map, answerable
    {
      const vm = require("vm"), box = { window: {} }; for (const f of ["daily-data.js", "daily-plan.js", "bigger-data.js"]) vm.runInNewContext(fs.readFileSync(path.join(__dirname, "..", f), "utf8"), box);
      const D = box.window.DV, P = box.window.DVPLAN, S = P.S, C = D.C.concat(P.C), cc = new Set(C.map((c) => c[0])), CITY = box.window.BQ_DATA.city, twice = (a) => a.length - new Set(a).size;
      const adj = {}; D.E.forEach(([x, y]) => { (adj[x] = adj[x] || new Set()).add(y); (adj[y] = adj[y] || new Set()).add(x); });
      const kind = (t) => S.filter((r, i) => i % 3 === t), pr = (r) => [r[1], r[2]].sort().join();
      check(S.length === 420 && !twice(S.map((r) => r[0])) && !twice(S.map(pr)) && !twice(S.map((r) => [r[3], r[4]].sort().join())) && !twice(kind(0).map((r) => r[5])) && !twice(kind(1).flatMap((r) => [r[5], r[6]])) && !twice(kind(2).map((r) => r[5])), "daily voyage: no place, pair, crossing, prompt, event or marked city comes back in 60 weeks");
      check(S.every((r) => { const p = D.P[r[0]]; return p && p[2] < 80 && p[2] > -56; }), "daily voyage: every place to pin is on the map");
      { // the same place under another spelling, or next door to it (Bondi Beach, then Sydney a week later)
        const flat = (n) => D.P[n][0].normalize("NFD").replace(/[\u0300-\u036f]/g, ""), rad = Math.PI / 180, kmOf = (p, q) => 12742 * Math.asin(Math.sqrt(Math.sin((p[2] - q[2]) * rad / 2) ** 2 + Math.cos(p[2] * rad) * Math.cos(q[2] * rad) * Math.sin((p[3] - q[3]) * rad / 2) ** 2)), near = [];
        S.forEach((r, i) => { for (let j = Math.max(0, i - 119); j < i; j++) if (kmOf(D.P[r[0]], D.P[S[j][0]]) < 25) near.push([52 + j, D.P[S[j][0]][0], 52 + i, D.P[r[0]][0]].join(" ")); });
        check(!twice(S.map((r) => flat(r[0]) + D.P[r[0]][1])) && !near.length, "daily voyage: no place to pin comes twice under two spellings, or within 25 km of one from the last 120 days", near.join("; ")); }
      check(S.every((r, i) => { const v = i % 2 === 0 ? [r[1], r[2]].map((n) => (CITY.find((c) => c[0] === n) || [])[2]) : [r[1], r[2]].map((k) => (C.find((c) => c[0] === k) || [])[3]); const q = Math.max(...v) / Math.min(...v); return v.every(Boolean) && q >= 1.03 && q <= 1.5; }), "daily voyage: every Bigger pair is 3% to 50% apart");
      check(S.every((r) => { const l = [...adj[r[3]]].filter((x) => adj[r[4]].has(x)); return !adj[r[3]].has(r[4]) && l.length >= 1 && l.length <= 2; }), "daily voyage: every crossing has one or two countries between its ends");
      check(P.Q.every((q) => { const l = q[1].split(" "); return l.length >= 5 && !twice(l) && l.every((x) => cc.has(x)) && !/\\u/.test(q[0]); }) && ["CA", "NG", "NO", "IL", "IQ", "KP", "SD", "XK", "VA"].every((x) => cc.has(x)), "daily voyage: every naming prompt's answers are countries you can type, Canada, Nigeria, Norway and Kosovo among them");
      check(kind(1).every((r) => { const g = Math.abs(D.F[r[5]][0] - D.F[r[6]][0]); return g >= 2 && g <= 60; }), "daily voyage: the two events are 2 to 60 years apart");
      // the stops as the page builds them, for the first three weeks; then the naming stop's typing
      const x = await page(b, U + "daily.html#day-52", { wait: 500 }); const odd = [];
      for (let n = 52; n <= 72; n++) { await x.p.goto(U + "daily.html?w14=" + n + "#day-" + n, { waitUntil: "domcontentloaded" }); await x.p.waitForFunction(() => !!window.__dv); const r = await x.p.evaluate(() => { const L = __dv.LEGS, p = __dv.plan; return [L.map((l) => l.kind).join(), L[0].pair.length === 2 && L[0].pair.every((c) => c && c.area > 0), new Set(L[1].cross.opts).size === 4 && L[1].cross.opts.filter((o) => L[1].cross.links.includes(o)).length === 1, L[2].kind !== "mark" || (L[2].opts.length === 4 && L[2].opts.every(Boolean)), !!p]; }); if (r[0] !== "pair,cross," + ["deep", "first", "mark"][(n - 52) % 3] + ",pin" || !r.slice(1).every(Boolean)) odd.push([n, r]); }
      check(!odd.length && !x.p.errs.length, "daily voyage: Nos. 52 to 72 are built from the plan, with four real choices at every choice stop", JSON.stringify(odd) + x.p.errs.join(";"));
      const typed = await x.p.evaluate(() => ["usa", "The Netherlands", "phillipines", "cote d'ivoire", "Turkey", "kosovo", "UK", "canada", "Burma", "zzz", "Ira"].map((t) => (__dv.find(t) || ["-"])[0]).join(" "));
      check(typed === "US NL PH CI TR XK GB CA MM - -", "daily voyage: the naming stop takes other names, small slips and accents, and never guesses between two countries", typed);
      await x.ctx.close();
      const no = await page(b, U + "daily.html#day-52", { storage: { "dailycity:dailyvoyage:v1": JSON.stringify({ results: {}, game: { n: 52, at: 2, pts: [25, 25], tries: 0 } }) }, ctx: { viewport: { width: 375, height: 667 } }, wait: 700 });
      await no.p.fill("#din", "norway"); await no.p.keyboard.press("Enter"); await no.p.waitForTimeout(400);
      const nr = await no.p.evaluate(() => [document.querySelector("#say").textContent, document.querySelector("#dgo").hidden, __dv.total()]);
      check(/^Norway fits, deeper than \d+ of the other \d+\. The deepest was .+\. \+\d+$/.test(nr[0]) && nr[1] && nr[2] > 50, "daily voyage: Norway is a right answer, and the result says how deep it went", JSON.stringify(nr));
      await no.ctx.close();
      // the hints page follows the city game's own list, weekends included
      for (const [n, date] of [[50, "2027-01-02"], [51, "2027-01-03"], [52, "2027-01-04"], [57, "2027-01-09"], [58, "2027-01-10"]]) {
        const h = await page(b, U + "hints.html", { clock: new Date(date + "T12:00:00Z"), wait: 500 }), g = await page(b, U + "city.html", { clock: new Date(date + "T12:00:00Z"), wait: 900 });
        const want = await g.p.evaluate(() => [__lf.P.city, __lf.P.country, __lf.P.pop]), got = await h.p.evaluate(() => { document.querySelectorAll("main button").forEach((x) => x.click()); return document.querySelector("main").innerText; });
        const letter = want[0].normalize("NFD")[0].toUpperCase(), size = want[0].replace(/[^\p{L}]/gu, "").length;
        check(new RegExp("\\b" + letter + "\\b").test(got) && !got.includes(want[0]) && !h.p.errs.length, `hints page: No. ${n} gives today's city's own hints and never its name`, JSON.stringify([want, letter, size, got.slice(0, 600)]));
        await h.ctx.close(); await g.ctx.close();
      }
    }
    // ---- R: the home page: Daily Voyage is the one big button; three featured games, then the other eight; old city links still work
    {
      const t = await page(b, U, { wait: 600 });
      const r = await t.p.evaluate(() => ({ go: document.querySelector("#dvGo").getAttribute("href"), feat: [...document.querySelectorAll(".feat a")].map((a) => a.getAttribute("href")), more: document.querySelectorAll(".more a").length, big: !!document.querySelector('.feat a[href="bigger.html"], .more a[href="bigger.html"]'), top: document.querySelector("#dvGo").getBoundingClientRect().bottom }));
      check(r.go === "daily.html" && r.top <= 667 && r.feat.join() === "crossings.html,ballast.html,fathoms.html,city.html" && r.more === 0 && !r.big && !t.p.errs.length, "home: Daily Voyage above the fold, then Crossings, Ballast, Atlas and Mystery (0.15.78)", JSON.stringify(r));
      await t.ctx.close();
      const o = await page(b, U + "#b-mc-20-0-700", { wait: 900 });
      check(/city\.html$/.test(new URL(o.p.url()).pathname) && (await o.p.evaluate(() => !!window.__lf)), "home: an old Mystery city link (mapelago.com/#...) opens the game", o.p.url());
      await o.ctx.close();
    }
    // ---- one streak for the whole site: a day counts when any game was finished; a freeze covers a missed day
    {
      const day = (n, v) => ({ results: Object.fromEntries(n.map((d) => [d, v || { score: 1 }])) });
      const { ctx, p } = await page(b, U + "fathoms.html", { clock: new Date("2026-11-25T12:00:00"), storage: { "dailycity:fathoms:v1": JSON.stringify(day([3, 4, 5, 6])), "dailycity:voyage:v1": JSON.stringify(day([7, 8, 9])), "dailycity:stamps:v1": JSON.stringify(day([11, 12])) } });
      const r = await p.evaluate(() => { const s = MXS.siteStreak(); return { cur: s.cur, best: s.best, today: s.today, done: s.doneToday, total: s.total, games: MXS.info().length, frozen: s.frozen, until: MXS.untilNext() }; });
      // days 3 to 9 in a row earn a freeze at seven; day 10 is missed and covered; days 11 and 12 follow; today is No. 12
      check(r.cur === 9 && r.today && r.done === 0 /* Stamps retired in 0.15.78: it counts for the streak, not as Atlas played */ && r.total === r.games && JSON.stringify(r.frozen) === "[10]" && r.until === "12h 0m", "site streak: any game counts for the day, a freeze covers a gap, and the next puzzles are 12h 0m away at noon", JSON.stringify(r));
      await ctx.close();
    }
    // ---- vx review fixes (hands-on review of live 0.15.2). No. 12 and 13 keep their answers and scoring (golden.json). ----
    {
      const pack = require("../review/vx-pack.js"), P = {};
      for (const c of pack.parse()) if (!pack.NOT_IN_GAMES.has(c.raw)) P[c.name] = c;
      const fresh375 = { ctx: { viewport: { width: 375, height: 667 } }, wait: 1200 };
      // Voyage: harbors on the route, the ladder once, the harbor note, the spyglass stays visible as used
      {
        const { ctx, p } = await page(b, U + "voyage.html#day-14", fresh375);
        await p.waitForFunction(() => window.__WORLD);
        const r = await p.evaluate(() => ({ harbors: [...document.querySelectorAll("#dots li")].map((l, i) => l.classList.contains("harbor") ? i + 1 : 0).filter(Boolean),
          ladder: [...document.querySelectorAll(".vx-ladder li")].map((l) => l.textContent), note: !document.querySelector("#vxHarborNote").hidden,
          key: getComputedStyle(document.querySelector(".vx-key")).display !== "none" || /harbors: points you reach there are safe/.test(document.querySelector("template#mxHelp").innerHTML) && !!document.querySelector("#mxHelpBtn"), caption: !!document.querySelector(".vx-topics") }));
        check(JSON.stringify(r.harbors) === "[3,6]" && r.ladder.join("|") === "50|100|150, harbor|250|350|500, harbor|650|800|900|1,000" && r.note && r.key && r.caption,
          "vx review: Voyage marks the harbors, shows the points ladder once, explains safe in harbor and the topic chips", JSON.stringify(r));
        // alt text for the globe (island 1 on No. 14 is a globe question), and for an outline
        const alt = await p.evaluate(() => { const c = document.querySelector("#show"), q = __voy.S().qs[0]; const H = VXH; let shape = null;
          for (let d = 14; d < 40 && !shape; d++) shape = VXV.deal(H.xa, H.dt, d, H.yn).find((x) => x.kind === "shape") || null;
          const cv = document.createElement("canvas"); VXV.alt(shape, cv, H.xa);
          return { kind: q.kind, role: c.getAttribute("role"), label: c.getAttribute("aria-label"), shape: cv.getAttribute("aria-label"), answer: shape.options[shape.answer] }; });
        check(alt.kind === "mark" && alt.role === "img" && /^A globe with a mark (near the equator|in the (northern|southern) tropics or subtropics|in the middle latitudes of the (north|south)|in the far (north|south)), in the (eastern|western) hemisphere\.$/.test(alt.label) && !/\d/.test(alt.label) && alt.shape === "The outline of a country, shown on its own." && !alt.shape.includes(alt.answer),
          "vx review: the globe and outline pictures have a text alternative that doesn't give the answer away", JSON.stringify(alt));
        const a0 = await p.evaluate(() => __voy.S().qs[0].answer);
        await p.click("#spy"); await p.waitForTimeout(200);
        const s1 = await p.evaluate(() => [document.querySelector("#spy").hidden, document.querySelector("#spy").disabled, document.querySelector("#spy").textContent, document.querySelectorAll("#opts .opt:not([hidden])").length]);
        await p.click(`#opts .opt[data-k="${a0}"]`); await p.waitForTimeout(1500); await p.click("#sail"); await p.waitForTimeout(300);
        const s2 = await p.evaluate(() => [document.querySelector("#spy").hidden, document.querySelector("#spy").disabled, document.querySelector("#spy").textContent, document.querySelector("#say").textContent]);
        check(JSON.stringify(s1) === '[false,true,"Spyglass used on this island",2]' && JSON.stringify(s2) === '[false,true,"Spyglass used (one a day)","Worth 100 points."]', "vx review: a used spyglass stays visible as used", JSON.stringify([s1, s2]));
        check(!p.errs.length, "vx review: Voyage, no errors", p.errs.join("; "));
        // all ten islands: the share line fits, and 1,000 has its comma
        const all = await p.evaluate(() => { const s = __voy.S(); return JSON.stringify({ results: { 14: { n: 14, at: 9, picks: s.qs.map((q) => q.answer), spy: -1, end: "home" } }, game: null }); });
        await p.evaluate((v) => localStorage.setItem("dailycity:voyage:v1", v), all); await p.reload(); await p.waitForTimeout(800);
        const h = await p.evaluate(() => [document.querySelector("#bigScore").textContent, document.querySelector("#shareText").textContent]);
        check(h[0] === "1,000" && /🐢 1,000 points/u.test(h[1]) && /I made it home: all ten islands/.test(h[1]) && !/drop anchor too soon/.test(h[1]), "vx review: sailing all ten islands shares a fitting line, with 1,000 written with a comma", JSON.stringify(h));
        await ctx.close();
      }
      // Voyage from No. 14: islands get harder as they're worth more, and city names read as in English
      {
        const { ctx, p } = await page(b, U + "voyage.html#day-14", { wait: 600 });
        const r = await p.evaluate(() => { const H = VXH, bad = [], odd = []; for (let d = 14; d <= 200; d++) { const qs = VXV.deal(H.xa, H.dt, d, H.yn);
          qs.forEach((q, i) => { if (i && q.ease < qs[i - 1].ease) bad.push(d); q.options.forEach((o) => { if (/[āīūēō’]|Nizhniy|Ürümqi|İzmir/.test(o)) odd.push(o); }); }); } return { bad, odd }; });
        check(!r.bad.length && !r.odd.length, "vx review: Voyage islands never get easier as their value rises, and city names read as in English (No. 14 to 200)", JSON.stringify(r).slice(0, 300));
        await ctx.close();
      }
      // Stamps: size questions say "by area"; explanations add a checked fact; one answer message; labelled share grid; the wheel explains itself
      {
        const { ctx, p } = await page(b, U + "stamps.html#day-14", { ...fresh375, ctx: { viewport: { width: 375, height: 667 }, reducedMotion: "reduce" } });
        const r = await p.evaluate(() => { const out = []; for (let d = 14; d <= 80; d++) { const A = SX.explainAll(SX.deal(d, () => {}), d); for (const [k, qs] of Object.entries(A)) qs.forEach((q) => out.push([d, k, q])); } return out; });
        let bad = [];
        for (const [d, k, q] of r) {
          const right = q.options[q.answer];
          if (k === "size" && q.ask !== "Which of these countries is the largest by area?") bad.push([d, k, q.ask]);
          if (k === "border" || k === "continent") continue;
          if (k === "size") { if (!/^(The )?.+ is the largest by area: about [\d.]+ times the size of .+, the next largest of the four\.$/.test(q.about)) bad.push([d, k, q.about]); continue; }
          const facts = q.about.split(/(?<=\.) /).slice(1).join(" ");
          if (!facts) { bad.push([d, k, q.about]); continue; }
          let m, ok = true;
          if ((m = /^The currency of (?:the )?(.+) is the (.+)\.$/.exec(facts))) ok = P[m[1]] && pack.parse && P[m[1]].money.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").includes(m[2].normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase());
          else if ((m = /^The highest point of (?:the )?(.+) is (.+), ([\d,]+) m\.$/.exec(facts))) ok = P[m[1]] && P[m[1]].peak === m[2] && P[m[1]].height === +m[3].replace(/,/g, "");
          else if ((m = /^Phone numbers in (?:the )?(.+) start with (.+)\.$/.exec(facts))) ok = P[m[1]] && P[m[1]].call.split("/")[0] === m[2];
          else if ((m = /^Web addresses in (?:the )?(.+) end in (.+)\.$/.exec(facts))) ok = P[m[1]] && P[m[1]].web === m[2];
          else if ((m = /^(?:The )?(.+) drives on the left\.$/.exec(facts))) ok = P[m[1]] && P[m[1]].drive === "left";
          else if ((m = /^(?:The )?(.+) has no sea coast\.$/.exec(facts))) ok = P[m[1]] && P[m[1]].coast === "landlocked";
          else if (!/^The capital of (?:the )?.+ is .+\.$/.test(facts)) ok = false;
          if (!ok) bad.push([d, k, q.about]);
        }
        check(!bad.length, "vx review: Stamps size questions say by area, and every explanation adds a fact that matches the pack (No. 14 to 80)", JSON.stringify(bad.slice(0, 4)));
        check((await p.isVisible("#vxWheelNote") || await p.evaluate(() => !!document.querySelector("#mxHelpBtn") && /stop it early[^]*skips categories[^]*picks that one for you/.test(document.querySelector("template#mxHelp").innerHTML))) && /stop it early.*skips categories.*picks that one for you/.test(await p.textContent("#vxWheelNote")), "vx review: the wheel says it can be tapped to stop, skips stamped categories and picks the last one");
        await p.click("#spin"); await p.waitForTimeout(300);
        const a = await p.evaluate(() => __stamp.S().cur.answer); await p.click(`#qopts .opt[data-i="${a}"]`); await p.waitForTimeout(200);
        const m = await p.evaluate(() => ({ shown: [...document.querySelectorAll("p")].filter((x) => x.offsetParent && /is stamped/.test(x.textContent)).length, before: getComputedStyle(document.querySelector("#qsay"), "::before").content, note: !!document.querySelector("#vxWheelNote").offsetParent }));
        check(m.shown === 1 && m.before === "none" && !m.note, "vx review: Stamps shows the answer message once, without stray marks", JSON.stringify(m));
        // finish the page and check the share grid names each category
        for (let i = 0; i < 14; i++) { if (await p.isVisible("#qnext")) { await p.click("#qnext"); await p.waitForTimeout(300); } if (!(await p.isVisible("#qopts .opt:not([disabled])"))) break; const x = await p.evaluate(() => __stamp.S().cur.answer); await p.click(`#qopts .opt[data-i="${x}"]`); await p.waitForTimeout(200); }
        if (await p.isVisible("#qnext")) { await p.click("#qnext"); await p.waitForTimeout(300); }
        const sh = await p.evaluate(() => ({ text: document.querySelector("#shareText").textContent, cats: Object.keys(__stamp.S().q).map((k) => SX.labels[k]) }));
        check(sh.cats.length === 6 && sh.cats.every((c) => new RegExp("(✅|🟨|❌) " + c + "(  |\\n)").test(sh.text + "  ")), "vx review: the Stamps share grid labels each square", JSON.stringify(sh));
        check(!p.errs.length, "vx review: Stamps, no errors", p.errs.join("; "));
        await ctx.close();
      }
    }

    // ---- W15a (0.15.90): one Mystery mode is a game played today, wherever a page counts today's games, lists them or names the
    // next one; the card says "Played today" until both modes are done, and the medal needs only one of them
    {
      const T = 54, noon = new Date(Date.UTC(2026, 10, 13 + T, 12)), r = (x) => JSON.stringify({ results: { [T]: x } }), quick = { won: true, score: 800, pins: 2, q: 1 };
      const one = { "dailycity:v2": JSON.stringify({ games: {}, results: { [T]: quick }, seenHelp: true }) };
      const four = { "dailycity:dailyvoyage:v1": r({ score: 70, pts: [20, 25, 25, 0] }), "dailycity:crossings:v1": r({ score: 600, won: true }), "dailycity:fathoms:v1": r({ score: 4000 }), "dailycity:ballast:v1": JSON.stringify({ tut: 1, levels: {}, results: { [T]: { score: 900, levels: 3 } } }) };
      const look = () => { const c = [...document.querySelectorAll(".mx-today .mx-card")].find((x) => /Mystery/.test(x.querySelector("b").textContent)), n = document.querySelector(".mx-today .mx-next a"); return { site: (document.querySelector(".mx-site") || { textContent: "" }).textContent, card: c ? c.querySelector(".st").textContent : "", tick: c ? c.classList.contains("done") : null, next: n ? n.textContent : "", end: [...document.querySelectorAll(".mx-today .mx-next")].map((x) => x.textContent).join("|"), sig: document.querySelector(".mx-today").getAttribute("data-sig") }; };
      const a = await page(b, U + "fathoms.html", { storage: one, clock: noon, wait: 900 }), s1 = await a.p.evaluate(look);
      check(/^Played today: 1 of 5 games\. Day 1 of your streak\.$/.test(s1.site.trim()) && s1.card === "Played today" && s1.tick === false && s1.next && !/Mystery/.test(s1.next) && /1/.test(s1.sig), "counts: one Mystery mode counts as played today, its card says so without a tick, and it isn't the next game", JSON.stringify(s1));
      // the second mode is finished in another tab's save: the list is drawn again with the tick
      const s2 = await a.p.evaluate((v) => { localStorage.setItem("dailycity:country:v1", v); return document.querySelector(".mx-today").getAttribute("data-sig"); }, JSON.stringify({ games: {}, results: { [T]: quick }, seenHelp: true }));
      await a.p.clock.runFor(31000); const s3 = await a.p.evaluate(look);
      check(s3.card === "\u2713 Done today" && s3.tick === true && s3.sig !== s2, "counts: with both Mystery modes done the card gets its tick, without a reload", JSON.stringify([s2, s3])); await a.ctx.close();
      const c = await page(b, U + "crossings.html", { storage: { ...one, ...four }, clock: noon, wait: 900 }), m = await c.p.evaluate(look);
      check(/All 5 played today/.test(m.site) && !m.next && /Every game done today/.test(m.end), "counts: the medal and 'every game done' come with one Mystery mode", JSON.stringify(m)); await c.ctx.close();
      const h = await page(b, U + "index.html", { storage: { ...one, ...four, "dailycity:ballast:v1": JSON.stringify({ tut: 1, levels: {}, results: {} }) }, clock: noon, wait: 900 }), hm = await h.p.evaluate(() => (document.querySelector("#inkTbc") || { textContent: "" }).textContent);
      check(hm === "1 more game to play today.", "counts: the home page leaves only the games not touched today", hm); await h.ctx.close();
    }
    // ---- W15b (0.15.90): a friend's Quick result reads the right pin on every weekday. A miss costs 200, on a Saturday 250 from
    // No. 29 and 225 from No. 52; a loss scores up to 99, a Saturday find on the fifth pin 100
    {
      const say = async (n, score, T = n) => { const x = await page(b, U + "city.html#b-mc-" + n + "-1-" + score, { clock: new Date(Date.UTC(2026, 10, 13 + T, 12)), storage: { "dailycity:v2": '{"games":{},"results":{},"seenHelp":true}' }, wait: 700 }); const t = await x.p.evaluate(() => (document.querySelector(".mx-beat") || { textContent: "" }).textContent); await x.ctx.close(); return (/found it on pin \d of 5|didn't find it in 5 pins/.exec(t) || [t])[0]; };
      const got = [await say(54, 1000), await say(54, 600), await say(54, 200), await say(54, 88), await say(50, 500), await say(50, 0), await say(57, 775), await say(57, 100), await say(57, 99), await say(56, 800)];
      check(JSON.stringify(got) === JSON.stringify(["found it on pin 1 of 5", "found it on pin 3 of 5", "found it on pin 5 of 5", "didn't find it in 5 pins", "found it on pin 3 of 5", "didn't find it in 5 pins", "found it on pin 2 of 5", "found it on pin 5 of 5", "didn't find it in 5 pins", "found it on pin 2 of 5"]), "beat link: a Quick result names the pin it was found on, Saturdays included", JSON.stringify(got));
      // the game's own scores are the ones the link reads: five pins on a Saturday from No. 52
      const y = await page(b, U + "city.html#day-57", { storage: { "dailycity:mode": "quick" }, wait: 900 });
      for (let i = 0; i < 4; i++) { await y.p.evaluate((i) => __lf.confirmAt([(__lf.P.lon + 100 + 20 * i) % 180, -60]), i); await y.p.waitForTimeout(250); }
      await y.p.evaluate(() => __lf.confirmAt([__lf.P.lon, __lf.P.lat])); await y.p.waitForTimeout(400);
      const fin = await y.p.evaluate(() => [__lf.S().won, __lf.S().score, __lf.sc.sum()]);
      check(fin[0] === true && fin[1] === 100 && fin[2] === "1,000 \u2212 4 missed pins \u00d7 225 = 100", "mystery quick: a Saturday find on the fifth pin scores 100, more than any loss", JSON.stringify(fin)); await y.ctx.close();
    }
    // ---- W15c (0.15.90): an archive puzzle's page states the rules of its own day, and the third clue names the latitude from No. 52
    {
      const T = 54, clock = new Date(Date.UTC(2026, 10, 13 + T, 12)), dated = () => ["steep", "52"].map((v) => [...document.querySelectorAll('[data-from="' + v + '"]')].map((e) => !e.hidden).concat([...document.querySelectorAll('[data-until="' + v + '"]')].map((e) => e.hidden))).flat();
      const at = async (u) => { const x = await page(b, U + u, { clock, storage: { "dailycity:v2": '{"games":{},"results":{},"seenHelp":true}', "dailycity:country:v1": '{"games":{},"results":{},"seenHelp":true}' }, wait: 1200 }); const r = await x.p.evaluate(dated); await x.ctx.close(); return r; };
      const old = await at("city.html#past-30"), now = await at("city.html"), oldC = await at("country.html#past-51"), nowC = await at("country.html#past-52");
      check(old.length > 0 && old.every((v) => !v) && now.length === old.length && now.every(Boolean), "archive: No. 30's page shows only the rules from before No. 52, today's page only the new ones", JSON.stringify([old, now]));
      check(oldC.length > 0 && oldC.every((v) => !v) && nowC.every(Boolean), "archive: Mystery country's rules change between No. 51 and No. 52", JSON.stringify([oldC, nowC]));
      const h = fs.readFileSync(path.join(__dirname, "../hints.html"), "utf8"), z = {};
      for (const n of [51, 52]) { const x = await page(b, U + "city.html#day-" + n, { storage: { "dailycity:mode": "quick" }, wait: 900 }); for (let i = 0; i < 4; i++) { await x.p.evaluate((i) => __lf.confirmAt([(__lf.P.lon + 100 + 20 * i) % 180, -60]), i); await x.p.waitForTimeout(200); } z[n] = await x.p.evaluate(() => document.querySelector("#clues").innerText); await x.ctx.close(); }
      check(/CLIMATE AND COAST/i.test(z[51]) && /climate, /i.test(z[51]) && /LATITUDE AND COAST/i.test(z[52]) && /(In the tropics|In the subtropics|In the temperate zone|Above 55\u00b0 north), (on the coast|inland)/.test(z[52]) && !/climate/i.test(z[52]), "mystery city: from No. 52 the third clue says the latitude, not a climate", JSON.stringify(z));
      check(/In the temperate zone/.test(h) && /Latitude and coast/.test(h), "hints: the third clue has the same words as the game");
    }
    // ---- W15d (0.15.90): Mystery city's list, entry by entry, for the entries still to come (the list's own order is not the
    // calendar's): continents, latitude words, sizes and coasts that were wrong
    {
      const vm = require("vm"), t = fs.readFileSync(path.join(__dirname, "../city.html"), "utf8"), i0 = t.indexOf('[{n:1,'), j0 = t.indexOf("}]", i0); let L = [];
      try { L = vm.runInNewContext("(" + t.slice(i0, j0 + 2) + ")", {}); } catch (e) { L = [["unreadable: " + e.message]]; }
      const at = (n) => L.find((c) => c.n === n) || { clues: {} }, soon = L.filter((c) => c.n >= 46);
      const zone = (a) => Math.abs(a) < 23.5 ? "Tropical" : Math.abs(a) < 35 ? "Subtropical" : Math.abs(a) < 55 ? "Temperate" : "Subarctic", band = (p) => p < 25e4 ? "Under 250k" : p < 5e5 ? "250k\u2013500k" : p < 1e6 ? "500k\u20131 million" : p < 2e6 ? "1\u20132 million" : p < 5e6 ? "2\u20135 million" : p < 1e7 ? "5\u201310 million" : "10 million+";
      const ru = soon.filter((c) => c.country === "Russia").filter((c) => (c.lon < 59.5) !== (c.clues.continent === "Europe")).map((c) => c.n + " " + c.city);
      check(L.length === 730 && !ru.length && at(48).clues.continent === "Europe" && at(571).clues.continent === "Europe" && at(68).clues.continent === "Asia", "mystery city: a Russian city west of the Urals is in Europe, East Timor in Asia", ru.join());
      const wz = L.filter((c) => c.clues && c.clues.terrain.split(" \u00b7 ")[0] !== zone(c.lat)).map((c) => c.n + " " + c.city), wb = soon.filter((c) => c.clues.people.split(" \u00b7 ")[0] !== band(c.pop)).map((c) => [c.n, c.city, c.pop, c.clues.people]);
      check(!wz.length && !wb.length, "mystery city: every latitude word fits the city's latitude, every size fits its population", JSON.stringify([wz, wb.slice(0, 5)]));
      const coast = (n) => at(n).clues.terrain.split(" \u00b7 ")[1];
      check(at(53).city === "Nicosia" && coast(53) === "Inland" && at(200).city === "Oslo" && coast(200) === "Coastal" && at(57).pop < 1e5 && soon.every((c) => !/^(Malingao|Kampung Baru Subang|Camayenne|Budta|Dadonghai|Pasragad Branch|Guli|Chakwama)$/.test(c.city)), "mystery city: Nicosia is inland, Oslo is on the coast, and no village stands in for a city", JSON.stringify([at(53).clues, at(200).clues]));
      const sw = [[223, "Hamamatsu", "Japan", 605098], [364, "Coimbatore", "India", 959823], [566, "Vijayawada", "India", 874587], [681, "Da Lat", "Vietnam", 197000], [725, "Bacolod City", "Philippines", 454898]];
      const wr = sw.filter(([n, c, l, q]) => at(n).city !== c || at(n).country !== l || at(n).pop !== q || L.filter((x) => x.city === c).length !== 1).map((x) => x[0] + " " + at(x[0]).city);
      check(!wr.length && !L.some((c) => /^(Yono|Dombivli|Najafgarh|\u0110\u01b0c Tr\u1ecdng|Mansilingan)$/.test(c.city)), "mystery city: five districts gave way to cities of the same country", wr.join());
      const inn = soon.filter((c) => /^(Mumbai|Chennai|Kolkata|Hyderabad|Bengaluru|Ahmedabad|Pune)$/.test(c.city) && /Hindi \/ English/.test(c.clues.people)).map((c) => c.city);
      check(!inn.length && /Tamil/.test(at(180).clues.people) && /Bengali/.test(at(222).clues.people), "mystery city: an Indian city outside the Hindi belt names its own languages", inn.join());
    }
    // ---- W15e (0.15.90): Mystery on the page: a tap beside the globe sets no pin; after a miss the map waits for the next pin and
    // keeps one that is already set; a new player's mode is still theirs on the second day
    {
      const x = await page(b, U + "city.html#day-54", { storage: { "dailycity:mode": "quick", "dailycity:v2": '{"games":{},"results":{},"seenHelp":true}' }, wait: 1200 });
      await x.p.click("#pinBtn"); await x.p.waitForTimeout(700);
      const box = await x.p.evaluate(() => { const r = document.querySelector("#map").getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; }), tap = async (fx, fy) => { await x.p.mouse.click(box[0] + box[2] * fx, box[1] + box[3] * fy); await x.p.waitForTimeout(350); return x.p.evaluate(() => document.querySelector("#confirmPin").disabled); };
      const off = [await tap(0.5, 0.03), await tap(0.02, 0.97)], on = await tap(0.5, 0.5);
      check(off[0] && off[1] && on === false, "mystery: a tap beside the globe sets no pin, a tap on it does", JSON.stringify([off, on, box]));
      await x.p.evaluate(() => __lf.confirmAt([(__lf.P.lon + 120) % 180, -50])); await x.p.waitForTimeout(300); await x.p.mouse.click(box[0] + box[2] * 0.5, box[1] + box[3] * 0.5); await x.p.waitForTimeout(1500);
      const kept = await x.p.evaluate(() => [document.querySelector("#mapModal").hidden, document.querySelector("#confirmPin").disabled, document.querySelector("#mapTitle").textContent]);
      check(!kept[0] && !kept[1] && /^Pin 2 of 5/.test(kept[2]), "mystery: the next pin, set while the last miss is still being read, is kept", JSON.stringify(kept)); await x.ctx.close();
      const day = (n) => new Date(Date.UTC(2026, 10, 13 + n, 12)), y = await (async () => { const ctx = await b.rawContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), p = await ctx.newPage(); await p.clock.install({ time: day(54) }); await p.goto(U + "city.html", { waitUntil: "domcontentloaded" }); await p.waitForTimeout(1200); return { ctx, p }; })(), mode = () => (document.querySelector('#mxMode [aria-pressed="true"], #mxMode [aria-checked="true"], #mxMode .on') || { dataset: {} }).dataset.m;
      const m1 = await y.p.evaluate(mode); await y.p.evaluate(() => __lf.confirmAt([__lf.P.lon, __lf.P.lat])); await y.p.waitForTimeout(300);
      await y.p.clock.setSystemTime(day(55)); await y.p.goto(U + "city.html?day2", { waitUntil: "domcontentloaded" }); await y.p.waitForTimeout(1200); const m2 = await y.p.evaluate(mode);
      check(m1 === "quick" && m2 === "quick", "mystery: a new player who played Quick on the first day starts the second in Quick", JSON.stringify([m1, m2])); await y.ctx.close();
    }
    // ---- W15f (0.15.90): share pictures: Quick names the game and the pins; Atlas leaves a wrong answer and a pass at the surface;
    // Crossings' two ends are written last, over the stones
    {
      const x = await page(b, U + "city.html#day-54", { wait: 700 });
      const words = (t, id) => x.p.evaluate(async ([t, id]) => { const P = CanvasRenderingContext2D.prototype, f = P.fillText, k = P.fill, m = P.moveTo, l = P.lineTo, out = [], order = [], lines = []; let at = null; P.fillText = function (s) { out.push(String(s)); order.push(String(s)); return f.apply(this, arguments); }; P.fill = function () { order.push("*"); return k.apply(this, arguments); }; P.moveTo = function (X, Y) { at = [X, Y]; return m.apply(this, arguments); }; P.lineTo = function (X, Y) { if (at && at[0] === X && Y > at[1]) lines.push([Math.round(at[1]), Math.round(Y)]); return l.apply(this, arguments); }; try { await MXS.card(t, id); } finally { P.fillText = f; P.fill = k; P.moveTo = m; P.lineTo = l; } return { out, order, lines }; }, [t, id]);
      const q = await words("Mapelago No. 54 \u00b7 mystery city, quick mode \u{1F422}\n\u2605\u2605\u2606 Found in 3/5 pins\n\u{1F525} 300 km \u2197\ufe0f\n\u{1F525} 90 km \u2197\ufe0f\n\u2705 found it\nCan you find it in fewer pins? mapelago.com/city.html#b-mc-54-1-600", "city");
      check(q.out.includes("Mystery city") && q.out.includes("3/5") && q.out.includes("PINS") && !q.out.some((s) => /quick mode/i.test(s)), "share picture: a Quick result says Mystery city and 3/5 pins", JSON.stringify(q.out));
      // (0.15.92) on Mystery's picture a strip shows how hot each pin was, in order; never the way or the distance
      const strip = (r, line) => r.order.slice(0, r.order.indexOf(line)).filter((s) => s === "*").length, told = (r) => r.out.some((s) => /[\u2190-\u21ff\u2b00-\u2bff]/.test(s) || (/km/.test(s) && !/closest/.test(s)));
      check(strip(q, "Found in 3/5 pins") === 3 + 2 * 3 && !told(q), "share picture: Mystery shows one stone per pin and no way or distance", JSON.stringify([strip(q, "Found in 3/5 pins"), q.out]));
      const g = await words("Mapelago Mystery country No. 54 \u{1F422} 620 points\n\u2605\u2605\u2606 \u{1F513}\u{1F513}\u{1F513}\u{1F512}\u{1F512}\u{1F512} 3 of 6 clues \u00b7 41 moves\n\u{1F976} 4,922 km \u2196\n\u2744\ufe0f 2,322 km \u2196\n\u{1F324}\ufe0f 1,022 km \u2196\n\u2600\ufe0f 322 km \u2196\n\u2705 found it\nHow many clues will you need to pin it? mapelago.com/country.html#b-mn-54-0-620", "country");
      check(strip(g, "3 of 6 clues \u00b7 41 moves") === 3 + 2 * 5 && g.out.includes("620") && !told(g), "share picture: with tiles it names the clues and the moves", JSON.stringify(g.out));
      const n = await words("Mapelago No. 54 \u00b7 mystery country, quick mode \u{1F422}\nNot found: X/5, closest 900 km\nCan you find it? mapelago.com/country.html#b-mn-54-1-0", "country");
      check(n.out.includes("Mystery country") && n.out.includes("X/5"), "share picture: a Quick loss says X/5", JSON.stringify(n.out));
      const c = await words("Mapelago Crossings No. 54 \u{1F422} 1,000 points\n\u{1F7E9}\u{1F7E9}\u{1F7E9}\nSpain to Poland \u00b7 3 of 3\nCan you cross it? mapelago.com/crossings.html", "crossings"), ends = c.out.filter((s) => /^(Spain|Poland)$/.test(s));
      const first = c.order.findIndex((s) => /^(Spain|Poland)$/.test(s)), stones = c.order.slice(0, first).filter((s) => s === "*").length;
      check(ends.length === 2 && stones === 3 + 2 * 5 && c.order[first + 1] !== "*", "share picture: Crossings names both ends, after all five stones are drawn", JSON.stringify([ends, stones, c.order.slice(first - 1, first + 3)]));
      const A = await words("Mapelago Atlas No. 54 \u{1F422} 2,900 of 7,000\n\u{1F419}\u{1F41F}\u{1F30A}\u274C\u23ED\uFE0F\u{1F419}\u274C\n\u2605 \u00b7 \u{1F419} 750+\nCan you go deeper? mapelago.com/fathoms.html#c-54-2900", "fathoms"), sea = Math.round(602 * 0.18), deep = A.lines.filter(([y]) => y === sea).map(([, y]) => y).filter((y, k) => k % 2); // each line is inked twice: a dark one, a light one on it
      check(deep.length === 4 && deep[0] > deep[1] && deep[1] > deep[2] && deep[2] > sea && deep[3] === deep[0], "share picture: Atlas's lines run as deep as each answer, and a wrong answer or a pass has none: it stays at the surface", JSON.stringify([sea, deep])); check(!x.p.errs.length, "share picture: no errors", x.p.errs.join(";")); await x.ctx.close();
    }
    // ---- W19I (0.15.92): the picture a link shows (og:image) is there, 1200 by 630, light enough for every chat app, in the inked style (none is
    // the earlier white card), named alike in the page's data, and described in words
    {
      const ROOT = path.join(__dirname, ".."), bad = [], pages = fs.readdirSync(ROOT).filter((f) => /\.html$/.test(f)).concat(["about", "games", "how-to-play", "privacy", "teachers"].map((d) => d + "/index.html")); let n = 0;
      const size = (d) => { for (let i = 2; i < d.length - 9; i += 2 + d.readUInt16BE(i + 2)) if (d[i] === 0xff && d[i + 1] >= 0xc0 && d[i + 1] <= 0xc2) return [d.readUInt16BE(i + 7), d.readUInt16BE(i + 5)]; return []; };
      for (const f of pages) {
        const h = fs.readFileSync(path.join(ROOT, f), "utf8"), img = (/og:image" content="(?:https:\/\/mapelago\.com\/|\.\/)([^"]+)"/.exec(h) || [])[1], alt = (/og:image:alt" content="([^"]*)"/.exec(h) || [])[1] || "", ld = (/"image":"https:\/\/mapelago\.com\/([^"]+)"/.exec(h) || [])[1];
        if (!img) { if (/og:title/.test(h)) bad.push([f, "no picture"]); continue; } n++;
        const d = fs.existsSync(path.join(ROOT, img)) ? fs.readFileSync(path.join(ROOT, img)) : null;
        if (!d || !/\.jpg$/.test(img) || size(d).join() !== "1200,630" || d.length > 70000 || (ld && ld !== img) || !/Mapelago.+ and the words /.test(alt) || /turtle, six colored/.test(alt)) bad.push([f, img, d && d.length, d && size(d), ld, alt.slice(0, 60)]);
      }
      check(n >= 18 && !bad.length, "link previews: every page names a picture of its own that is there, 1200 by 630, under 70 KB, in the inked style", JSON.stringify([n, bad]).slice(0, 900));
    }
    // ---- W19H (0.15.92): Crossings' share picture is the day's own chart: both ends named, in the clear of the strip of guesses and of the
    // stamp; no other country is named, so the route stays a secret
    {
      const x = await page(b, U + "crossings.html#day-52", { wait: 900 }), bad = [], T = (d, A, B) => `Mapelago Crossings No. ${d} \u{1F422} 850 points\n\u{1F9ED}\u{1F97E}\u{1F4A1}\u{1F30A}\u{1F97E}\n${A} to ${B} \u00b7 par 3 countries \u00b7 4 guesses, 1 hint\nCan you cross it in par? mapelago.com/crossings.html#b-cr-${d}-0-850`;
      for (const d of [52, 53, 54, 55, 56, 57, 58, 60, 67, 69, 76, 109]) {
        await x.p.goto("about:blank"); await x.p.goto(U + "crossings.html#day-" + d, { waitUntil: "domcontentloaded" }); await x.p.waitForFunction(() => window.MXChart && window.__WORLD && document.querySelector("#map canvas"), null, { timeout: 20000 });
        const ends = await x.p.evaluate(() => [__cross.name(__cross.P().from), __cross.name(__cross.P().to)]);
        const r = await x.p.evaluate(async ([t]) => {
          const C = CanvasRenderingContext2D.prototype, f = C.fillText, out = []; let main = null;
          C.fillText = function (s, a, b) { const m = this.getTransform(), w = this.measureText(s).width, l = this.textAlign === "center" ? a - w / 2 : a, q = [[l, b - 36], [l + w, b + 10]].map(([u, v]) => [m.a * u + m.c * v + m.e, m.b * u + m.d * v + m.f]); out.push([String(s), q[0][0], q[0][1], q[1][0], q[1][1], this.canvas.width]); return f.apply(this, arguments); };
          try { const was = document.querySelector("#map").innerHTML.length, c = await MXS.card(t, "crossings"), k = c.getContext("2d"), sea = k.getImageData(180, 540, 1, 1).data; return { out, size: [c.width, c.height], same: document.querySelector("#map").innerHTML.length === was }; } finally { C.fillText = f; }
        }, [T(d, ends[0], ends[1])]);
        const names = await x.p.evaluate(() => __cross.C.map((c) => c[1])), on = r.out.filter((o) => o[5] === 1080), at = on.filter((o) => o[2] > 480 && o[4] < 910), said = on.map((o) => o[0]);
        const far = at.every((o) => Math.hypot(Math.max(o[1] - 800, 0, 800 - o[3]), Math.max(o[2] - 1000, 0, 1000 - o[4])) > 186 && o[1] > 130 && o[3] < 950);
        const apart = at.length === 2 && (at[0][3] < at[1][1] || at[1][3] < at[0][1] || at[0][4] < at[1][2] || at[1][4] < at[0][2]);
        if (at.length !== 2 || !far || !apart || !r.same || said.some((s) => names.includes(s) && !ends.includes(s)) || !said.includes("par 3 countries \u00b7 4 guesses, 1 hint")) bad.push([d, ends, at, far, apart, r.same]);
      }
      check(!bad.length && !x.p.errs.length, "share picture: Crossings shows its own chart with the two ends named, clear of the strip and the stamp, and no country of the route (12 days)", JSON.stringify(bad).slice(0, 900) + x.p.errs.join(";")); await x.ctx.close();
    }
    // ---- W19J (0.15.92): every drawing in ink/ is asked for with the release's version, so nobody sees a saved old picture after a release,
    // and the list for playing offline has the same addresses
    {
      const fs = require("fs"), root = require("path").join(__dirname, ".."), sw = fs.readFileSync(root + "/sw.js", "utf8"), V = /const C = "mapelago-([\d.]+)"/.exec(sw)[1], pre = [...sw.matchAll(/"(ink\/[^"]+)"/g)].map((m) => m[1]), bad = pre.filter((u) => !u.endsWith("?v=" + V) || !fs.existsSync(root + "/" + u.split("?")[0])), asked = new Set();
      for (const f of ["index.html", "fathoms.html#day-54", "crossings.html#day-54", "bigger-city.html", "about/"]) { const x = await page(b, U + f, { desktop: true, wait: 1200 }); (await x.p.evaluate(() => performance.getEntriesByType("resource").map((r) => r.name))).forEach((u) => { const m = /\/(ink\/.*)$/.exec(u); if (m) asked.add(m[1]); }); await x.ctx.close(); }
      asked.forEach((u) => { if (!pre.includes(u)) bad.push(u); }); check(!bad.length && pre.length >= 26 && asked.size >= 12, "every drawing carries the release's version, on the pages and in the list for offline play", JSON.stringify(bad) + " " + pre.length + " " + asked.size);
    }
    // ---- W19K (0.15.92): when the look's style file does not arrive, the pages are plain but whole: no loose pieces of the ship scene, the
    // names still stand on Crossings' map, and Atlas's chart stays away
    {
      const c = await b.newContext({ viewport: { width: 375, height: 667 }, serviceWorkers: "block" }); await c.addInitScript(() => { window.__mxStay = 1; }); await c.route((u) => u.hostname !== "localhost" || /analytics|ink\.css/.test(u.pathname), (r) => r.abort());
      const p = await c.newPage(), errs = [], got = {}; p.on("pageerror", (e) => errs.push(e.message)); const see = async (f, ready, fn) => { await p.goto(U + f); await p.waitForFunction(ready, null, { timeout: 20000 }); await p.waitForTimeout(300); return p.evaluate(fn); };
      got.home = await see("index.html", () => window.MXS, () => document.querySelector(".hs").getBoundingClientRect().height === 0);
      got.map = await see("crossings.html#day-54", () => document.querySelector("#map canvas") && document.querySelector("#map svg text"), () => { const m = document.querySelector("#map").getBoundingClientRect(); return [...document.querySelectorAll("#map svg text")].every((t) => { const r = t.getBoundingClientRect(); return r.top > m.top && r.bottom < m.bottom; }); });
      got.atlas = await see("fathoms.html#day-54", () => window.__fath, () => document.querySelector(".mx-sound").getBoundingClientRect().height === 0);
      await p.goto(U + "daily.html#day-54"); await p.waitForFunction(() => window.__dv && window.__WORLD); // the Daily Voyage: the pin on the map where it was put, the marks at the finish as small as ever
      for (let i = 0; i < 40 && (await p.evaluate(() => __dv.LEGS[__dv.G().at].kind)) !== "pin"; i++) { await p.evaluate(() => { const n = document.querySelector("#next"); if (!n.hidden) return n.click(); const o = [...document.querySelectorAll(".opt")].find((e) => !e.disabled); if (o) o.click(); }); await p.waitForTimeout(150); }
      await p.locator("#pinmap").scrollIntoViewIfNeeded(); await p.waitForTimeout(400); const box = await p.locator("#pinmap").boundingBox(); await p.mouse.click(box.x + box.width * 0.6, box.y + box.height * 0.4); await p.waitForTimeout(400);
      got.pin = await p.evaluate(() => { const m = document.querySelector("#pinmap").getBoundingClientRect(), q = document.querySelector("g.mx-pin").getBoundingClientRect(); return Math.abs(q.left + q.width / 2 - m.left - m.width * 0.6) < 14 && Math.abs(q.bottom - m.top - m.height * 0.4) < 14; });
      await p.evaluate(() => document.querySelector("#lock").click()); await p.waitForTimeout(600); await p.evaluate(() => document.querySelector("#next").click()); await p.waitForTimeout(600);
      got.marks = await p.evaluate(() => { const l = [...document.querySelectorAll("#grid svg, #gridKey svg")].map((e) => Math.round(e.getBoundingClientRect().width)); return l.length === 7 && Math.max(...l) < 40; });
      check(got.home && got.map && got.atlas && got.pin && got.marks && !errs.length, "without the look's style file the home page, Crossings, Atlas and the Daily Voyage are plain but whole", JSON.stringify(got) + errs.join(";")); await c.close();
    }
    // ---- W19L (0.15.92): Mystery's map sheet is in view as a whole on every phone, "Drop the pin here" included, a browser's bars open or
    // not (the live site hid half of the button on an iPhone SE, all of it with the bars open); the world fits its frame and the zoom buttons stay off it. Held sideways, title, clues and button stand beside the map
    {
      const bad = [];
      for (const [w, h] of [[375, 553], [320, 568], [320, 454], [375, 667], [390, 664], [844, 390], [667, 331], [800, 280]]) for (const pg of ["city", "country"]) {
        const c = pg === "city", x = await page(b, U + pg + ".html#day-54", { ctx: { viewport: { width: w, height: h } }, wait: 300, storage: { [c ? "dailycity:mode" : "dailycity:country:mode"]: "quick", [c ? "dailycity:v2" : "dailycity:country:v1"]: '{"games":{},"results":{},"seenHelp":true}' } });
        await x.p.waitForFunction(() => window.__lf); await x.p.evaluate(() => [...document.querySelectorAll("button")].find((e) => /^Drop a pin/.test(e.textContent.trim()) && e.offsetParent).click());
        await x.p.waitForFunction(() => document.querySelector("#mapCv").getBoundingClientRect().width > 0 && !document.querySelector("#mapModal").hidden); await x.p.waitForTimeout(250);
        const r = await x.p.evaluate(() => { const q = (s) => document.querySelector(s).getBoundingClientRect(), m = document.querySelector(".mapsheet"), M = q("#map"), z = q("#zoomIn"), mid = M.top + M.height / 2; return { over: m.scrollHeight - m.clientHeight, room: Math.round(innerHeight - q("#confirmPin").bottom), cut: Math.round(q("#mapCv").width / 1.5 - M.width), clear: Math.round(z.top - mid - M.width * 0.25), side: Math.round(z.left - M.left - (M.width + Math.min(M.width - 6, (M.height - 6) * 1.95)) / 2), pick: Math.round(z.left - q("#eraPick").right) }; });
        if (r.over > 0 || r.room < 10 || r.cut > 2 || (h > w && h > 500 && r.clear < 0) || (w > h * 2.8 && r.side < 0) || r.pick < 0) bad.push([w + "x" + h, pg, r]);
        if (h === 568 || h === 667) for (const [W, H] of [[h, w === 320 ? w : 287], [w, h]]) { // turned with the map open, and turned back (a small phone kept the map of the other way up)
          await x.p.setViewportSize({ width: W, height: H }); await x.p.waitForTimeout(700); const o = await x.p.evaluate(() => { const F = document.querySelector("#map").getBoundingClientRect(), c = document.querySelector("#mapCv").getBoundingClientRect(); return [c.width / 1.5 - F.width, c.height / 1.5 - F.height].map(Math.round); });
          if (Math.abs(o[0]) > 2 || Math.abs(o[1]) > 2) bad.push(["turned to " + W + "x" + H, pg, o]);
        }
        await x.ctx.close();
      }
      check(!bad.length, "Mystery's map sheet: whole on every phone, the pin button in view, the world uncut and clear of the zoom buttons; it fits its frame again when the phone is turned", JSON.stringify(bad));
    }
    // ---- W19M (0.15.92): a page in view over midnight: whoever finishes at 23:58 keeps the result while reading or sharing it; once nobody has
    // touched the page for ten minutes it opens the new day. A game under way is left alone
    {
      const out = {}, Q = { "dailycity:mode": "quick", "dailycity:v2": '{"games":{},"results":{},"seenHelp":true}', "dailycity:country:mode": "quick", "dailycity:country:v1": '{"games":{},"results":{},"seenHelp":true}' };
      for (const [f, what] of [["crossings.html", "finished"], ["crossings.html", "under way"], ["index.html", "home"], ["city.html", "city"], ["country.html", "country"]]) {
        const x = await page(b, U + f, { clock: new Date("2027-01-06T23:57:00"), wait: 900, storage: Q }); let loads = 0; x.p.on("framenavigated", (n) => { if (!n.parentFrame()) loads++; }); const later = async (min) => { await x.p.clock.fastForward(min * 60e3); await x.p.waitForTimeout(900); return loads; };
        if (f === "crossings.html") await x.p.evaluate((all) => { const X = __cross, P = X.P(); X.C.map((_, i) => i).filter((i) => i !== P.from && i !== P.to && (all ? X.heat(i) === 0 : X.heat(i) > 1)).slice(0, all ? 99 : 1).forEach((i) => { if (!X.G().over) X.guess(i); }); }, what === "finished");
        if (what[0] === "c") { await x.p.waitForFunction(() => window.__lf); await x.p.evaluate(() => __lf.confirmAt([__lf.P.lon, __lf.P.lat])); await x.p.clock.runFor(4000); await x.p.waitForTimeout(300); }
        const over = f === "index.html" || (await x.p.evaluate(() => (window.__cross ? __cross.G().over : __lf.S().done))); const a = await later(4); await x.p.keyboard.press("Shift"); const b2 = await later(9), c = await later(3); out[what] = [over, a, b2, c, x.p.errs.length]; await x.ctx.close();
      }
      check(String(out.finished) === "true,0,0,1,0" && ["home", "city", "country"].every((k) => String(out[k]) === "true,0,0,1,0") && String(out["under way"]) === "false,0,0,0,0", "a page in view over midnight keeps its result until nobody has touched it for ten minutes", JSON.stringify(out));
    }
    // ---- W19N (0.15.92): pictures that change size or place. The Daily Voyage's pins stay on their spot when the phone is turned; Atlas's answer
    // card settles once when its map can't be loaded (it changed its layout every three seconds); Ballast's mast steps back from a waiting country
    {
      const x = await page(b, U + "daily.html#day-54", { wait: 900, ctx: { viewport: { width: 430, height: 932 } } }); await x.p.waitForFunction(() => window.__dv && window.__WORLD);
      for (let i = 0; i < 40 && (await x.p.evaluate(() => __dv.LEGS[__dv.G().at].kind)) !== "pin"; i++) { await x.p.evaluate(() => { const n = document.querySelector("#next"); if (!n.hidden) return n.click(); const o = [...document.querySelectorAll(".opt")].find((e) => !e.disabled); if (o) o.click(); else { document.querySelector("#din").value = "Brazil"; document.querySelector("#dgo").click(); } }); await x.p.waitForTimeout(150); }
      const drawn = () => x.p.evaluate(() => { const cv = document.querySelector("#pinmap"), V = cv.mxV, r = cv.getBoundingClientRect(), s = document.querySelector(".mx-pins"), q = s && s.getBoundingClientRect(); return s ? [...s.querySelectorAll("g.mx-pin")].map((g) => { const m = /translate\(([-\d.]+) ([-\d.]+)\)/.exec(g.getAttribute("transform")); return [Math.round(V.lon0 + (q.left + +m[1] - r.left) / r.width * (V.lon1 - V.lon0)), Math.round(V.lat0 - (q.top + +m[2] - r.top) / r.height * (V.lat0 - V.lat1))]; }) : []; });
      await x.p.locator("#pinmap").scrollIntoViewIfNeeded(); const at = await x.p.evaluate(() => { const cv = document.querySelector("#pinmap"), V = cv.mxV || { lon0: -180, lon1: 180, lat0: 82, lat1: -58 }, r = cv.getBoundingClientRect(); return [r.left + (40 - V.lon0) / (V.lon1 - V.lon0) * r.width, r.top + (V.lat0 - 20) / (V.lat0 - V.lat1) * r.height]; });
      await x.p.mouse.click(at[0], at[1]); await x.p.waitForTimeout(500); const before = await drawn(); await x.p.setViewportSize({ width: 932, height: 430 }); await x.p.waitForTimeout(700); const turned = await drawn(); await x.p.setViewportSize({ width: 430, height: 932 }); await x.p.waitForTimeout(700); const back = await drawn();
      const near = (l) => l.length === 1 && Math.abs(l[0][0] - 40) < 4 && Math.abs(l[0][1] - 20) < 4; check(near(before) && near(turned) && near(back), "daily: the pin stays on its spot when the phone is turned, and turned back", JSON.stringify([before, turned, back])); check(!x.p.errs.length, "daily, turned: no errors", x.p.errs.join(";")); await x.ctx.close();
    }
    {
      const ctx = await b.newContext({ ...PHONE, serviceWorkers: "block" }), p = await ctx.newPage(), errs = []; p.on("pageerror", (e) => errs.push(e.message)); await ctx.route(/world-lite\.js/, (r) => r.abort());
      await p.goto(U + "fathoms.html#day-54"); await p.waitForTimeout(900); for (let i = 0; i < 7 && /capital/i.test(await p.evaluate(() => document.querySelector("#ask").textContent)); i++) { await p.evaluate(() => { document.querySelector("#fpass").click(); }); await p.waitForTimeout(200); await p.evaluate(() => { document.querySelector("#fnext").click(); }); await p.waitForTimeout(200); }
      await p.evaluate(() => { window.__h = []; new MutationObserver(() => __h.push(document.querySelector("#shown").classList.contains("mx-wait"))).observe(document.querySelector("#shown"), { attributes: true, attributeFilter: ["class"] }); document.querySelector("#fpass").click(); }); await p.waitForTimeout(7500);
      const r = await p.evaluate(() => [__h.filter((v, i) => v !== __h[i - 1]), document.querySelector("#shown").hidden, document.querySelector("#ask").textContent]); check(String(r[0]) === "true,false" && !r[1] && !errs.length, "atlas: without its map the answer card settles once and then holds still", JSON.stringify([r, errs])); await ctx.close();
    }
    {
      const x = await page(b, U + "ballast.html#day-54", { wait: 1200, storage: { "dailycity:ballast:v1": '{"tut":1,"results":{},"levels":{}}', "dailycity:coach": "1" }, ctx: { viewport: { width: 375, height: 667 } } }); await x.p.evaluate(() => { if (!__ballast.run()) __ballast.startDaily(); });
      const small = () => x.p.evaluate(() => { const B = __ballast, lv = B.dailyLevel(50, 3); B.start(Object.assign({}, lv, { list: ["PY"].concat(lv.list.filter((c) => c !== "PY")) })); }); await small(); await x.p.waitForTimeout(1500); const beside = await x.p.evaluate(() => [Math.round(__ballast.hover()[0]), +__ballast.mast().toFixed(2)]);
      await x.p.evaluate(() => __ballast.aim(0)); await x.p.waitForTimeout(1500); const over = await x.p.evaluate(() => [Math.round(__ballast.hover()[0]), +__ballast.mast().toFixed(2)]);
      check(beside[0] < 0 && beside[1] < 0.3 && Math.abs(over[0]) < 3 && over[1] > 0.9, "ballast: the ship's mast steps back from a country waiting in front of it", JSON.stringify([beside, over])); check(!x.p.errs.length, "ballast, small country: no errors", x.p.errs.join(";")); await x.ctx.close();
    }
    // ---- W19P (0.15.92): faults of the new drawings that the last review found. After a wrong answer on a voyage of Ballast the country that
    // waits turns into the plain crate that will land; the numbers on the tiles in How to play's table can be read; the small map on
    // Mystery's finish leaves room for a pin or the answer's flag at its top; and a guessed Liechtenstein, a line without a width in the map
    // data, keeps its name on Crossings' finished map
    {
      const x = await page(b, U + "ballast.html#day-54", { wait: 1000, storage: { "dailycity:ballast:v1": '{"tut":1,"results":{},"levels":{}}', "dailycity:coach": "1" }, ctx: { viewport: { width: 375, height: 667 } } }), out = [];
      for (const right of [true, false]) { await x.p.evaluate(() => __ballast.voyage(0)); await x.p.waitForTimeout(500); const was = await x.p.evaluate(() => __ballast.hover()); await x.p.evaluate((r) => __ballast.earn(r), right); await x.p.waitForTimeout(400); out.push([was[3], was[4] > 4].concat((await x.p.evaluate(() => __ballast.hover())).slice(3))); }
      check(out[0][1] && !out[0][2] && out[0][3] > 4 && out[1][1] && out[1][2] && out[1][3] === 4, "ballast, a voyage: after a wrong answer the crate that waits is drawn as a crate", JSON.stringify(out)); check(!x.p.errs.length, "ballast, a voyage's crate: no errors", x.p.errs.join(";")); await x.ctx.close();
      const y = await page(b, U + "how-to-play/", { wait: 500 }), low = await y.p.evaluate(() => { const lum = (c) => { const [r, g, b] = c.match(/[\d.]+/g).map((v) => (v /= 255) <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; }; return [...document.querySelectorAll("td .sw")].map((e) => { const s = getComputedStyle(e), a = lum(s.color), b = lum(s.backgroundColor); return [e.textContent, +((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)).toFixed(1)]; }); });
      check(low.length === 6 && low.every((e) => e[1] >= 4.5), "how to play: the numbers on the table's tiles can be read", JSON.stringify(low)); await y.ctx.close();
      for (const [g, ll] of [["city", [20, -20]], ["country", [20, 40]]]) { // No. 54: Amsterdam's flag north of the pin, and a pin north of Madagascar's flag
        const z = await page(b, U + g + ".html#day-54", { wait: 600, storage: { "dailycity:mode": "quick", "dailycity:country:mode": "quick", "dailycity:coach": "1", "dailycity:v2": '{"games":{},"results":{},"seenHelp":true}', "dailycity:country:v1": '{"games":{},"results":{},"seenHelp":true}' }, ctx: { viewport: { width: 375, height: 667 } } }); await z.p.waitForFunction(() => window.MXChart && window.__WORLD && window.__lf);
        await z.p.evaluate((ll) => { const m = MXChart.mini; MXChart.mini = function (cv, P, land, was, home) { window.__top = was.map((p) => P(p.ll)).concat([P(home)]).map((q) => Math.round(q[1] * (cv.clientWidth || 330) / cv.width)); return m.apply(this, arguments); }; __lf.confirmAt(ll); }, ll); await z.p.waitForTimeout(700); await z.p.evaluate(() => { if (!__lf.S().done) __lf.confirmAt([__lf.P.lon, __lf.P.lat]); }); await z.p.waitForFunction(() => window.__top && !document.querySelector("#endModal").hidden, null, { timeout: 9000 }).catch(() => {}); await z.p.waitForTimeout(300);
        const top = await z.p.evaluate(() => window.__top); check(top && top.length === 3 && Math.min(...top) >= 30, g + ": the pins and the flag are whole on the finish's small map", JSON.stringify(top)); check(!z.p.errs.length, g + ", small map: no errors", z.p.errs.join(";")); await z.ctx.close();
      }
      const w = await page(b, U + "crossings.html#day-78", { wait: 900, storage: { "dailycity:crossings:v1": '{"results":{},"seenHelp":true}' }, ctx: { viewport: { width: 390, height: 844 } } }); await w.p.waitForFunction(() => window.MXFinish && window.__WORLD && document.querySelector("#map svg"));
      await w.p.evaluate(() => { const X = __cross, P = X.P(), all = X.C.map((_, i) => i); X.guess(all.find((i) => X.name(i) === "Liechtenstein")); let at = P.from; while (X.dist[at][P.to] > 1) { at = all.find((n) => X.dist[at][n] === 1 && X.dist[n][P.to] === X.dist[at][P.to] - 1); X.guess(at); } }); await w.p.waitForSelector("#map .way", { timeout: 8000 }).catch(() => {});
      const named = await w.p.evaluate(() => [...document.querySelectorAll("#map .way .lbs text")].map((t) => t.textContent)); check(named.includes("Liechtenstein") && named.includes("Austria"), "crossings: a guessed Liechtenstein keeps its name on the finished map", JSON.stringify(named)); check(!w.p.errs.length, "crossings, Liechtenstein: no errors", w.p.errs.join(";")); await w.ctx.close();
    }
    // ---- W20A (0.15.93): the redrawn app icon (tools/icons.js). Every address of it carries the same ?i= number, or browsers would go on showing
    // the old one; the pictures have the size the manifest names, are the drawing in favicon.svg, and have no see-through spot (an iPhone fills
    // those with black); the offline copy knows the same addresses; no script puts another icon in the tab (both Mystery pages did, and Firefox
    // showed that one); and the small turtle beside each page's title has the icon's colours in the standard look, and its own in the others
    {
      const fs = require("fs"), path = require("path"), root = path.join(__dirname, ".."), read = (f) => fs.readFileSync(path.join(root, f), "utf8"), RE = /(favicon\.svg|icon-[\w-]*\d+\.png)(\?i=\d+)?/g;
      const pages = fs.readdirSync(root).filter((f) => f.endsWith(".html")).concat(["about", "games", "how-to-play", "privacy", "teachers"].map((d) => d + "/index.html")).filter((f) => /rel="icon"/.test(read(f)));
      const seen = {}, bare = []; pages.concat("sw.js", "manifest.webmanifest", "tools/hints-build.js").forEach((f) => { for (const m of read(f).matchAll(RE)) { seen[m[2]] = 1; if (!m[2]) bare.push(f + ": " + m[1]); } });
      const there = pages.every((f) => [...read(f).matchAll(/rel="(?:icon|apple-touch-icon)" href="([^"]+)"/g)].every((m) => { const u = new URL(m[1], "https://mapelago.com/" + f); return u.host === "mapelago.com" && fs.existsSync(path.join(root, u.pathname)); }));
      const whole = there && pages.every((f) => /rel="icon" href="[^"]*favicon\.svg\?i=\d+" type="image\/svg\+xml"/.test(read(f)) && /rel="apple-touch-icon" href="[^"]*icon-180\.png\?i=\d+"/.test(read(f)));
      check(pages.length >= 22 && whole && Object.keys(seen).length === 1 && !bare.length, "app icon: every page, the manifest and the offline list ask for the same new icon", JSON.stringify([pages.length, whole, Object.keys(seen), bare.slice(0, 5)]));
      // the number belongs to one drawing. If this fails after a change to favicon.svg: node tools/icons.js <the next number>, then write that number and the new fingerprint here
      const N = Object.keys(seen)[0], print = require("crypto").createHash("sha256").update(read("favicon.svg")).digest("hex").slice(0, 12); check(N + " " + print === "?i=2 c65b6d17216f", "app icon: the number in its address belongs to this drawing", N + " " + print);
      const pre = read("sw.js").split("const PRE")[1].split("];")[0]; check(pre.includes('"favicon.svg' + N + '"') && pre.includes('"icon-180.png' + N + '"'), "app icon: it is saved for offline", N);
      const icons = JSON.parse(read("manifest.webmanifest")).icons, size = (f) => { const d = fs.readFileSync(path.join(root, f.split("?")[0])); return d.readUInt32BE(16) + "x" + d.readUInt32BE(20); };
      check(icons.length === 3 && icons.every((i) => size(i.src) === i.sizes && i.purpose === "any") && size("icon-180.png") === "180x180", "app icon: the pictures have the sizes they are listed with, and none is \"maskable\" (an installed Android app would ask its player a confusing question: review/plan.md, 0.15.93)", JSON.stringify(icons.map((i) => [i.src, i.sizes, size(i.src)])));
      const x = await page(b, U + "offline.html", { wait: 300 }), art = await x.p.evaluate(async (files) => {
        const px = async (src, n) => { const im = new Image(), c = document.createElement("canvas"); im.src = src; await im.decode(); c.width = c.height = n; const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(im, 0, 0, n, n); return g.getImageData(0, 0, n, n).data; }, out = {};
        for (const [f, n] of files) { const a = await px(f, n), o = { hole: 0, off: 0 }, d = await px("favicon.svg", n);
          for (let i = 0; i < a.length; i += 4) { if (a[i + 3] < 255) o.hole++; if (Math.abs(a[i] - d[i]) + Math.abs(a[i + 1] - d[i + 1]) + Math.abs(a[i + 2] - d[i + 2]) > 60) o.off++; }
          o.off /= n * n; out[f] = o; } return out; }, [["icon-180.png", 180], ["icon-512.png", 512], ["icon-1024.png", 1024]]);
      check(Object.values(art).every((o) => !o.hole && o.off < 0.001), "app icon: every picture is today's drawing, full to its corners", JSON.stringify(art)); await x.ctx.close();
      const t = await page(b, U + "offline.html", { wait: 100 }), tab = []; await t.p.addInitScript(() => { window.__mxStay = 1; });
      for (const f of pages) { await t.p.goto(U + f); await t.p.waitForTimeout(150); const l = await t.p.evaluate(() => [...document.querySelectorAll('link[rel~="icon"]')].map((e) => e.href.slice(0, 80))); if (l.length !== 1 || !l[0].endsWith("/favicon.svg" + N)) tab.push(f + ": " + l.join(" + ")); }
      check(!tab.length, "app icon: with its scripts run, every page still has that one icon for the tab", tab.join(" | ")); await t.ctx.close();
      const want = [...read("favicon.svg").matchAll(/<rect x="[\d.]+"[^>]*? rx="15" fill="(#\w+)"|<rect x="[\d.]+" y="[\d.]+" width="10.8" height="10.8" fill="(#\w+)"/g)].map((m) => (m[1] || m[2]).toLowerCase()).join(" "), green = /\.t\{fill:(#\w+)\}/.exec(read("favicon.svg"))[1], got = {};
      for (const [pg, look] of [["index.html"], ["city.html#day-54"], ["about/index.html"], ["index.html", "island"]]) { const h = await page(b, U + pg, { wait: 400, ...(look ? { storage: { "dailycity:look": look } } : {}) }); got[pg + (look || "")] = await h.p.evaluate(() => { const v = document.querySelector("#logoMascot svg,a.top svg"), hex = (e) => "#" + getComputedStyle(e).fill.match(/\d+/g).slice(0, 3).map((n) => (+n).toString(16).padStart(2, "0")).join(""); return [hex(v.querySelector("g")), [...v.querySelectorAll("rect")].map(hex).join(" ")]; }); await h.ctx.close(); }
      const other = got["index.htmlisland"]; delete got["index.htmlisland"]; check(want.split(" ").length === 10 && Object.values(got).every((g) => g[0] === green && g[1] === want) && other[0] !== green, "the turtle beside the title has the app icon's colours, and its own in the other looks", JSON.stringify([green, want, got, other]));
    }
    // ---- W19O (0.15.92): after a zoom Mystery's map is painted in short steps. The old picture stays, moved along, until the new one is there, and
    // that one is what a painting in one go gives, also when the map moved on meanwhile. And the ship on the home page stands clear of the countdown
    for (const g of ["city", "country"]) {
      const x = await page(b, U + g + ".html#day-54", { wait: 900, storage: { "dailycity:mode": "quick", "dailycity:country:mode": "quick", "dailycity:coach": "1", "dailycity:v2": '{"games":{},"results":{},"seenHelp":true}', "dailycity:country:v1": '{"games":{},"results":{},"seenHelp":true}' }, ctx: { viewport: { width: 390, height: 844 } } }); await x.p.waitForFunction(() => window.MXChart && window.__WORLD);
      await x.p.evaluate(() => { const whole = MXChart.globe, cv = document.querySelector("#mapCv"); window.__l = []; window.__same = () => { const c = document.createElement("canvas"); c.width = cv.width; c.height = cv.height; whole(c, ...__a.slice(1)); const d = (k) => new Uint32Array(k.getContext("2d").getImageData(0, 0, c.width, c.height).data.buffer), A = d(cv), B = d(c); let n = 0; for (let i = 0; i < A.length; i++) if (A[i] !== B[i]) n++; return n; };
        MXChart.globe = function () { const a = [...arguments], w = a[7]; window.__a = a.slice(0, 7); if (w) a[7] = () => { __l.push("there"); w(); }; const r = whole.apply(this, a); __l.push(w ? "steps " + (cv.style.transform !== "none") : "whole"); if (w && window.__mid) { const f = __mid; __mid = 0; setTimeout(f, 0); } return r; }; document.querySelector("#pinBtn").click(); });
      await x.p.waitForTimeout(500); const zoom = () => x.p.evaluate(() => { const z = [...document.querySelectorAll("#mapModal button")].find((e) => /zoom in/i.test(e.getAttribute("aria-label") || "")); if (z) z.click(); }); const now = () => x.p.evaluate(() => [__l.splice(0).join(), document.querySelector("#mapCv").style.transform, __same()]);
      await zoom(); await x.p.waitForTimeout(1500); const one = await now(); await zoom(); await x.p.waitForTimeout(140); await zoom(); await x.p.waitForTimeout(1800); const two = await now();
      check(one[0] === "whole,steps true,there" && one[1] === "none" && one[2] === 0, g + ": after a zoom the old map stays until the new one is painted, the same as in one go", JSON.stringify(one)); check(/there$/.test(two[0]) && two[1] === "none" && two[2] === 0, g + ": two quick zooms end on the right map", JSON.stringify(two)); const drag = await x.p.evaluate(async () => { // zoomed in 8 times, one long drag: the map is painted on the way, not only once the finger rests
        const m = document.querySelector("#map"), F = m.getBoundingClientRect(), W = window.__w = (ms) => new Promise((r) => setTimeout(r, ms)), X = F.left + F.width / 2, Y = F.top + F.height / 2, ev = (t, on, x, y) => on.dispatchEvent(new MouseEvent(t, { clientX: X + x, clientY: Y + y, bubbles: true, cancelable: true, view: window, button: 0 }));
        window.__drag = async (n, dx, dy) => { ev("mousedown", m, 0, 0); for (let i = 1; i <= n; i++) { const a = i / n * Math.PI * (n > 9 ? 4 : 0.5); ev("mousemove", window, dx * Math.sin(a), dy * Math.sin(a)); if (n > 9) await W(16); } const on = __l.filter((e) => e === "there").length; ev("mouseup", window, 0, 0); return on; };
        const n = await __drag(120, 150, 110); await W(1500); __l.length = 0; return [n, document.querySelector("#mapCv").style.transform, __same()]; });
      check(drag[0] > 0 && drag[1] === "none" && drag[2] === 0, g + ": the map keeps up with a long drag", JSON.stringify(drag));
      const mid = await x.p.evaluate(async () => { // in the middle of a painting: the map moves on and another small map is painted; the map is closed and the look changes
        const cv = document.querySelector("#mapCv"), press = (q) => document.querySelector(q).click(), look = (l) => { press("#closeMap"); press("#lookBtn"); press('.lookopt[data-look="' + l + '"]'); press("#closeLook"); }, out = [], mid = (f) => new Promise((r) => { window.__mid = () => { f(); r(); }; press("#zoomOut"); });
        await mid(() => { __drag(3, 150, 110); const c = document.createElement("canvas"); c.width = 300; c.height = 200; MXChart.paint(c, { V: { lon0: -30, lon1: 60, lat0: 70, lat1: 0 } }); }); await __w(1800); out.push(cv.style.transform, __same());
        await mid(() => { look("night"); press("#pinBtn"); }); await __w(500); press("#zoomOut"); await __w(900); out.push(cv.style.transform); look("chart"); press("#pinBtn"); await __w(600); press("#zoomIn"); await __w(1500); out.push(cv.style.transform, __same()); return out; });
      check(mid.join() === "none,0,none,none,0", g + ": right again after a move, another map or a new look in the middle of a painting", JSON.stringify(mid)); check(!x.p.errs.length, g + ", map in steps: no errors", x.p.errs.join(";")); await x.ctx.close();
      const y = await page(b, U + g + ".html#day-54", { wait: 900, storage: { "dailycity:look": "night", "dailycity:mode": "quick", "dailycity:country:mode": "quick", "dailycity:coach": "1", "dailycity:v2": '{"games":{},"results":{},"seenHelp":true}', "dailycity:country:v1": '{"games":{},"results":{},"seenHelp":true}' } }); await y.p.waitForFunction(() => window.__WORLD && window.__lf); // opened in another look, then the standard one is picked: the inked map comes without loading the page again
      const map = () => y.p.evaluate(async () => { const n = (f) => new Promise((r) => setTimeout(() => r(f()), 700)); document.querySelector("#pinBtn").click(); const r = await n(() => document.querySelector("#mapCv").classList.contains("mx-globe")); document.querySelector("#closeMap").click(); return r; });
      const night = await map(); await y.p.evaluate(() => { document.querySelector("#lookBtn").click(); document.querySelector('.lookopt[data-look="chart"]').click(); document.querySelector("#closeLook").click(); }); await y.p.waitForFunction(() => window.MXChart, null, { timeout: 8000 }).catch(() => {}); await y.p.waitForTimeout(500);
      const inked = await map(); check(!night && inked && !y.p.errs.length, g + ": the inked map comes when the standard look is picked", JSON.stringify([night, inked, y.p.errs])); await y.ctx.close();
    }
    {
      const n = Math.round((Date.UTC(new Date().getFullYear(), new Date().getMonth(), new Date().getDate()) - Date.UTC(2026, 10, 14)) / 864e5) + 1, bad = [];
      for (const [w, h] of [[375, 667], [390, 844], [430, 932], [768, 1024], [844, 390], [1280, 800]]) {
        const x = await page(b, U + "index.html", { wait: 500, storage: { "dailycity:dailyvoyage:v1": JSON.stringify({ results: { [n]: { score: 50, pts: [25, 12, 12, 1] } } }) }, ctx: { viewport: { width: w, height: h } } });
        const r = await x.p.evaluate(() => { const g = document.createRange(), l = document.querySelector("#dvLine"); g.selectNodeContents(l); const t = g.getBoundingClientRect(), s = document.querySelector(".hs .hs-s").getBoundingClientRect(); return [l.textContent, t.bottom <= s.top || t.right <= s.left, Math.round(t.bottom), Math.round(s.top)]; }); if (!/^Done for today/.test(r[0]) || !r[1]) bad.push([w, h].concat(r)); await x.ctx.close();
      }
      check(!bad.length, "home: the ship stands clear of the countdown", JSON.stringify(bad));
    }
    // ---- W19G (0.15.92): the Logbook's answer map shows the right option and what its note names, never the wrong options (No. 20 showed
    // New Zealand, Serbia and Montenegro next to Suriname and the Netherlands)
    {
      const x = await page(b, U + "history.html#day-20", { wait: 500 });
      const [opts, r] = await x.p.evaluate(() => { __hist.show(2); const o = [...document.querySelectorAll("#qbody .opt")], r = __hist.right(2).p; o[(r + 1) % o.length].click(); return [o.map((e) => e.textContent.trim()), r]; });
      await x.p.waitForFunction(() => { const c = document.querySelector("canvas.mx-mini"); return c && !c.hidden && c.getAttribute("aria-label"); }, null, { timeout: 8000 }).catch(() => {});
      const on = await x.p.evaluate(() => (document.querySelector("canvas.mx-mini") || document.body).getAttribute("aria-label") || "");
      check(opts.length === 4 && on.includes(opts[r]) && opts.every((o, k) => k === r || !o.split(" and ").some((n) => on.includes(n))), "logbook: the answer map shows the right option, not the wrong ones", JSON.stringify([opts, r, on])); check(!x.p.errs.length, "logbook: no errors", x.p.errs.join(";")); await x.ctx.close();
    }
    // ---- W19D (0.15.92): the moments when something is won. Crossings inks the finished route onto its map in travel order, while the
    // result is there at once; the Daily Voyage's strip carries the marks and the ship; the stamp is slate after a loss; nothing of it
    // moves with reduced motion or shows in the other looks
    {
      const st = { "dailycity:crossings:v1": '{"results":{},"seenHelp":true}' }, small = { viewport: { width: 375, height: 667 } };
      const cross = async (o = {}) => { const x = await page(b, U + "crossings.html#day-" + (o.day || 54), { storage: { ...st, ...(o.storage || {}) }, wait: 900, ctx: { ...small, ...(o.ctx || {}) } }); if (!o.plain) await x.p.waitForFunction(() => window.MXFinish && window.__WORLD && document.querySelector("#map svg")); return x; };
      // plays a shortest route and reads the page in the same breath, before anything has had time to move
      const win = () => { const X = __cross, P = X.P(), r = []; let at = P.from; while (X.dist[at][P.to] > 1) { at = X.C.map((_, i) => i).filter((n) => X.dist[at][n] === 1 && X.dist[n][P.to] === X.dist[at][P.to] - 1)[0]; r.push(at); } r.forEach((i) => X.guess(i)); return { shown: !document.querySelector("#done").hidden, big: document.querySelector("#bigScore").textContent, line: document.querySelector("#routeLine").textContent, n: r.length }; };
      const look = () => { const w = document.querySelector("#map .way"), b = w && w.getBoundingClientRect(), m = document.querySelector("#map").getBoundingClientRect(); return { names: w ? [...w.querySelectorAll(".lbs text:not(.was)")].sort((a, c) => a.getAttribute("data-s") - c.getAttribute("data-s")).map((t) => t.textContent) : null, stops: w ? w.querySelectorAll('[data-k="stop"]').length : 0, flag: w ? w.querySelectorAll('[data-k="flag"]').length : 0, turtle: w ? w.querySelectorAll(".mt").length : 0, inside: !!w && Math.abs(b.left - m.left) < 4 && Math.abs(b.width - m.width) < 8,
        moving: document.getAnimations().filter((a) => a.effect && a.effect.target && a.effect.target.closest && a.effect.target.closest(".way") && a.playState !== "finished").map((a) => a.effect.getComputedTiming().endTime), over: (() => { const T = w ? [...w.querySelectorAll(".lbs text")].map((t) => t.getBoundingClientRect()) : []; let n = 0; T.forEach((a, i) => T.slice(i + 1).forEach((c) => { if (a.left < c.right - 1 && c.left < a.right - 1 && a.top < c.bottom - 3 && c.top < a.bottom - 3) n++; })); return n; })(), focus: (document.activeElement || {}).id, lost: getComputedStyle(document.querySelector("#done .score > b")).color === "rgb(75, 90, 92)", press: getComputedStyle(document.querySelector("#done .score > b")).animationName }; };
      const drawn = (p) => p.waitForFunction(() => document.querySelector("#map .way") && document.activeElement && document.activeElement.id === "doneTitle", null, { timeout: 8000 }).catch(() => {}); // the route comes a frame after the result
      const x = await cross(), r = await x.p.evaluate(win); await drawn(x.p); const a = await x.p.evaluate(look);
      check(r.shown && r.big === "1,000" && a.focus === "doneTitle" && a.press === "mxPress", "crossings finish: the result is there with the last guess, stamped, and takes the focus; the route on the map waits for nothing", JSON.stringify([r, a.focus, a.press]));
      check(a.names && a.names.length === r.n + 2 && a.stops === r.n + 1 && a.flag === 1 && a.turtle === 1 && a.inside && !a.over && r.line.replace(/^[^:]*: |\.$/g, "").split(" \u2192 ").join() === a.names.join(), "crossings finish: every country of the route has its stop and its name on the map, in travel order", JSON.stringify([a.names, r.line, a.stops, a.over]));
      check(a.moving.length > 10 && Math.max(...a.moving) <= 2500, "crossings finish: the route is inked within two and a half seconds", JSON.stringify([a.moving.length, Math.max(...a.moving)]));
      await x.p.evaluate(() => document.body.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }))); const s2 = await x.p.evaluate(look);
      check(!s2.moving.length && s2.names.join() === a.names.join(), "crossings finish: a tap goes straight to the finished picture", JSON.stringify(s2.moving.length));
      await x.p.reload({ waitUntil: "domcontentloaded" }); await x.p.waitForSelector("#map .way", { timeout: 8000 }).catch(() => {}); const again = await x.p.evaluate(look);
      check(again.names && again.names.join() === a.names.join() && !again.moving.length, "crossings finish: a finished day opened again shows the still picture", JSON.stringify([again.names, again.moving.length])); check(!x.p.errs.length, "crossings finish: no errors", x.p.errs.join(";")); await x.ctx.close();
      const l = await cross({ day: 56 }); await l.p.evaluate(() => { const X = __cross, P = X.P(), off = X.C.map((_, i) => i).filter((i) => i !== P.from && i !== P.to && X.heat(i) > 1); for (let i = 0; !X.G().over && i < 40; i++) X.guess(off[i * 3]); }); await drawn(l.p); const lost = await l.p.evaluate(look);
      check(lost.names && lost.names.length === (await l.p.evaluate(() => __cross.P().par)) + 1 && !lost.turtle && lost.lost && Math.max(...lost.moving) <= 2500, "crossings finish: after a loss the shortest route is drawn, without the turtle, and the stamp is slate", JSON.stringify(lost));
      await l.p.click("#done .practiceBtn"); await l.p.waitForTimeout(400); const pw = await l.p.evaluate(win); await drawn(l.p); const pr = await l.p.evaluate(look);
      check(pw.shown && pr.names && pr.names.length === pw.line.split(". A shortest")[0].split(" \u2192 ").length /* a border that counts in practice only can make it shorter than what was played */ && pr.turtle === 1 && !pr.lost, "crossings finish: a practice crossing won after a lost day has its own route and a rust stamp", JSON.stringify([pw, pr.names, pr.turtle, pr.lost])); check(!l.p.errs.length, "crossings finish: no errors after a loss and a practice", l.p.errs.join(";")); await l.ctx.close();
      const calm = await cross({ ctx: { reducedMotion: "reduce" } }); await calm.p.evaluate(win); await drawn(calm.p); const c = await calm.p.evaluate(look);
      check(c.names && c.names.length > 3 && !c.moving.length, "crossings finish: with reduced motion the picture is simply there", JSON.stringify([c.names, c.moving.length])); await calm.ctx.close();
      // the keyboard closes just after the last guess, so the page and the map get taller: the route goes on where it was
      const kb = await cross({ ctx: { viewport: { width: 390, height: 500 } } }), high = () => document.querySelector("#map").clientHeight, h0 = await kb.p.evaluate(high); await kb.p.evaluate(win); await drawn(kb.p); await kb.p.setViewportSize({ width: 390, height: 844 }); await kb.p.waitForTimeout(80); const k = await kb.p.evaluate(look), h1 = await kb.p.evaluate(high);
      check(h1 > h0 && k.inside && k.moving.length > 10 && !kb.p.errs.length, "crossings finish: when the keyboard closes the route goes on drawing itself on the larger map", JSON.stringify([h0, h1, k.inside, k.moving.length]) + kb.p.errs.join(";")); await kb.ctx.close();
      // on a desktop the result stands above the list of guesses, so the stamp and the buttons are in view after three wrong ones too
      const wide = await cross({ day: 55, ctx: { viewport: { width: 1280, height: 720 } } }); await wide.p.evaluate(() => { const X = __cross, P = X.P(); X.C.map((_, i) => i).filter((i) => i !== P.from && i !== P.to && X.heat(i) > 0).slice(0, 3).forEach((i) => X.guess(i)); }); await wide.p.evaluate(win); await drawn(wide.p);
      const wd = await wide.p.evaluate(() => { const top = (q) => Math.round(document.querySelector(q).getBoundingClientRect().top), h = document.querySelector("#shareBtn").offsetHeight; return [top("#shareBtn") + h, document.querySelectorAll("#steps li").length, scrollY, top("#steps") > top("#done")]; }); check(wd[0] < 720 && wd[1] === 6 && wd[2] === 0 && wd[3], "crossings finish: on a desktop the score and Copy result are in view without scrolling, the list of guesses below", JSON.stringify(wd)); await wide.ctx.close();
      const old = await cross({ plain: 1, storage: { "dailycity:look": "night" } }); await old.p.evaluate(win); await old.p.waitForTimeout(300); const o = await old.p.evaluate(() => [!!window.MXFinish, !!document.querySelector("#map .way"), document.querySelectorAll("#map text").length]);
      check(!o[0] && !o[1] && o[2] >= 2, "crossings finish: the other looks keep their own map and load nothing", JSON.stringify(o)); await old.ctx.close();
      // the Daily Voyage's strip
      const dv = (g) => ({ "dailycity:dailyvoyage:v1": JSON.stringify(g) }), strip = () => { const s = document.querySelector("#route svg"), h = s.querySelector(".ship"), b = h && h.getBoundingClientRect(), v = s.getBoundingClientRect(); return { ship: b && Math.round((b.left + b.width / 2 - v.left) / v.width * 100), marks: s.querySelectorAll(".mk").length, h: Math.round(v.height / v.width * 1000), hidden: s.getAttribute("aria-hidden") }; };
      const d1 = await page(b, U + "daily.html#day-54", { storage: dv({ results: {}, game: { n: 54, at: 1, pts: [25], tries: 0 } }), wait: 900, ctx: small }), one = await d1.p.evaluate(strip); await d1.ctx.close();
      const d2 = await page(b, U + "daily.html#day-54", { storage: dv({ results: { 54: { score: 71, pts: [25, 25, 0, 21] } }, game: null }), wait: 1200, ctx: small }), end = await d2.p.evaluate(strip), big = await d2.p.evaluate(() => [document.querySelector("#big").textContent, document.querySelectorAll("#grid .seal").length, document.querySelector("#done").classList.contains("mx-lost")]);
      check(one.marks === 1 && one.ship > 24 && one.ship < 36 && end.marks === 4 && end.ship > 90 && one.h === end.h && Math.abs(end.h - 169) < 3 && end.hidden === "true" && big.join() === "71,4,false", "daily voyage: the strip of chart keeps its height, carries a mark for every stop done, and the ship sails on to the end", JSON.stringify([one, end, big])); check(!d2.p.errs.length, "daily voyage finish: no errors", d2.p.errs.join(";")); await d2.ctx.close();
    }
    // ---- W15g (0.15.90): Ballast's steeper week: each country waits beside the ship; two lost to the sea never make a small load
    // impossible; a name typed but not sent counts on Continue; the same cargo after a reload above level 12
    {
      const store = (x) => ({ "dailycity:ballast:v1": JSON.stringify({ tut: 1, results: {}, levels: {}, ...x }) });
      const start = async (n, x) => page(b, U + "ballast.html#day-" + n, { storage: store(x), wait: 800 });
      const o = await start(51), n = await start(52);
      const put = () => { const B = __ballast, out = []; for (let i = 0; i < 3; i++) { out.push(Math.round(B.hover()[0])); B.aim(0); B.flat(); B.drop(); B.settle(); if (B.asked()) B.answer(B.asked()); if (B.state() !== "aim") break; } return [B.L().deck, out, document.querySelector("#tip").hidden ? "" : document.querySelector("#tip").textContent]; };
      const po = await o.p.evaluate(put), pn = await n.p.evaluate(put);
      check(po[1].every((v) => v === 0) && pn[1].length >= 2 && pn[1].every((v) => Math.abs(v) > pn[0] / 2) && Math.sign(pn[1][0]) !== Math.sign(pn[1][1]) && /waits beside the ship/.test(pn[2]) && !/beside the ship/.test(po[2]), "ballast: from No. 52 each country waits past the deck's end, left and right in turn, and the first load says so", JSON.stringify([po, pn]));
      await o.ctx.close();
      const nd = await n.p.evaluate(() => { const B = __ballast, out = []; for (const d of [52, 54, 57]) for (let l = 1; l <= 6; l++) { B.startDaily(); B.run().lvl = l; B.start(B.dailyLevel(d, l)); const N = B.L().list.length, S = B.S(), spare = B.L().spare == null ? 2 : B.L().spare, a = B.needs(); while (S.lost.length < spare) S.lost.push(null); const back = B.needs(); S.lost.length = 0; while (S.lost.length < spare) S.lost.push(B.L().list[S.lost.length]); out.push([d, l, N, spare, a, B.needs(), back]); } return out; });
      check(nd.every(([, , N, spare, a, c, back]) => a >= Math.min(3, N) && c <= N - spare && c >= 1 && back === a), "ballast: after the losses the rules allow, a load can still be cleared with what is left; losses carried over by Menu don't lower the bar, as their countries are back in the hold", JSON.stringify(nd)); await n.ctx.close();
      const reload = async (lv) => { const x = await start(54, { run: { day: 54, lvl: lv, lives: 3, score: 0, lost: 0, seed: 54 } }), a = await x.p.evaluate((lv) => __ballast.dailyLevel(54, lv).list.join(), lv); await x.p.reload({ waitUntil: "domcontentloaded" }); await x.p.waitForTimeout(500); const all = await x.p.evaluate((lv) => { for (let i = 1; i < lv; i++) __ballast.dailyLevel(54, i); return __ballast.dailyLevel(54, lv).list.join(); }, lv); await x.ctx.close(); return [a, all]; };
      const same = [await reload(13), await reload(15)];
      check(same.every(([p, q]) => p === q && p.length > 0), "ballast: a run picked up above level 12 has the same cargo as one played through", JSON.stringify(same));
      const y = await start(52), last = await y.p.evaluate(() => { const B = __ballast; B.startDaily(); let l = 1; while (l < 14 && (B.run().lvl = l, B.start(B.dailyLevel(52, l)), B.L().name !== "type")) l++; const mode = B.L().name; let g = 0; while (g++ < 40 && ["aim", "fall", "wait"].includes(B.state())) { if (B.state() === "aim") { B.aim(0); B.flat(); if (B.asked()) B.answer(B.asked()); B.drop(); } B.settle(); } const cc = B.asked(), nm = B.S().named.length; return [mode, l, B.state(), cc, nm]; });
      await y.p.waitForTimeout(600); /* Continue takes no tap in its first 450 ms: it appears where Drop was */ const typed = last[3] ? await y.p.evaluate((cc) => { const B = __ballast, i = document.querySelector("#nin"), before = B.S().named.reduce((a, c) => a + c, 0); i.value = B.nameOf ? B.nameOf(cc) : new Intl.DisplayNames(["en"], { type: "region" }).of(cc); i.dispatchEvent(new Event("input", { bubbles: true })); document.querySelector("#contBtn").click(); return [i.value, document.querySelector("#nameSay").textContent, B.S().named.reduce((a, c) => a + c, 0) - before]; }, last[3]) : null;
      check(last[2] === "last" && typed && /^Right: /.test(typed[1]) && typed[2] === 1, "ballast: from No. 52 a full name typed but not sent counts when Continue is pressed", JSON.stringify([last, typed])); check(!y.p.errs.length, "ballast: no errors", y.p.errs.join(";")); await y.ctx.close();
      const z = await start(51), was = await z.p.evaluate((name) => { const B = __ballast; B.startDaily(); let l = 1; while (l < 14 && (B.run().lvl = l, B.start(B.dailyLevel(51, l)), B.L().name !== "type")) l++; let g = 0; while (g++ < 40 && ["aim", "fall", "wait"].includes(B.state())) { if (B.state() === "aim") { B.flat(); if (B.asked()) B.answer(B.asked()); B.drop(); } B.settle(); } const cc = B.asked(); if (!cc) return [B.state(), "no question"]; return new Promise((go) => setTimeout(() => go((() => { const i = document.querySelector("#nin"); i.value = new Intl.DisplayNames(["en"], { type: "region" }).of(cc); document.querySelector("#contBtn").click(); return [B.state(), document.querySelector("#nameSay").textContent]; })()), 600)); });
      check(/^Unnamed: /.test(was[1]), "ballast: on No. 51 it still doesn't, as on the live site", JSON.stringify(was)); await z.ctx.close();
    }
    // ---- W15l (0.15.90): Ballast's shorter run: from No. 52 a load is four countries, five from level 5, six from level 9, and its line
    // climbs with every level and with the week; a day before that keeps its loads
    {
      const y = await page(b, U + "ballast.html#day-52", { storage: { "dailycity:ballast:v1": JSON.stringify({ tut: 1, results: {}, levels: {} }) }, wait: 700 });
      const v = await y.p.evaluate(() => { const B = __ballast, size = (lv) => lv.list.reduce((s, cc) => s + Math.sqrt(B.area(cc)), 0), rows = [], share = {}; B.startDaily(); for (let d = 52; d <= 79; d++) for (let l = 1; l <= 12; l++) { const lv = B.dailyLevel(d, l); rows.push([d, l, lv.list.length, new Set(lv.list).size, lv.lineKm >= Math.min(B.tallest(lv), (l === 1 ? 0.5 : 0.65) * size(lv)) - 1 && lv.lineKm <= Math.max(0.65 * size(lv), 1.05 * B.tallest(lv)) + 1]); const w = (d + 5) % 7; (share[w] = share[w] || {})[l] = ((share[w] || {})[l] || 0) + lv.lineKm / size(lv) / 4; } return { rows, share, was: [1, 5, 9].map((l) => B.dailyLevel(51, l).list.length) }; });
      check(v.rows.length === 336 && v.rows.every(([, l, n, own, ok]) => n === 4 + Math.floor((l - 1) / 4) && own === n && ok) && v.was.join() === "4,7,9", "ballast: from No. 52 a load is 4 countries, 5 from level 5, 6 from level 9, none of them taller than the line (unless that asks more than half of a first load, or 65% of a later one), and the line is never out of reach; No. 51 keeps its own", JSON.stringify([v.was, v.rows.filter(([, l, n, own, ok]) => n !== 4 + Math.floor((l - 1) / 4) || own !== n || !ok).slice(0, 4)]));
      const up = [1, 2, 3, 4, 5, 6].every((w) => [6, 8].every((l) => v.share[w][l] > v.share[w][l - 4])), week = [3, 5].every((l) => v.share[6][l] > v.share[1][l] * 1.15); // (on level 1 the tallest country sets the line on every day)
      check(up && week, "ballast: the line takes more of the load as the levels go up, and more on a Saturday than on a Monday", JSON.stringify([up, week]));
      // a tall country (Chile, Argentina) must not push level 1's line past what a careful player can stack
      const high = await y.p.evaluate(() => { const B = __ballast, out = []; for (let d = 52; d <= 420; d++) for (let l = 1; l <= 12; l++) { const lv = B.dailyLevel(d, l), of = lv.lineKm / lv.list.reduce((s, cc) => s + Math.sqrt(B.area(cc)), 0); if (!(of <= (l === 1 ? 0.501 : 0.651))) out.push([d, l, +of.toFixed(2)]); } return out; });
      check(!high.length, "ballast: for a year the line never asks more than half of level 1's load, or 65% of a later one", JSON.stringify(high.slice(0, 6)));
      // the first country waits at the left, where the load line's label is: the label moves to the right end, and back for the next country
      const label = await y.p.evaluate(async () => { const B = __ballast, see = () => new Promise((r) => setTimeout(() => r([Math.sign(B.hover()[0]), B.tag(), B.boxes().tag]), 250)); B.startDaily(); B.run().lvl = 1; B.start(B.dailyLevel(52, 1)); const one = await see(); B.flat(); B.aim(0); B.drop(); B.settle(); if (B.asked()) B.answer(B.asked()); return [one, await see()]; });
      check(label[0][0] < 0 && label[0][1] === "right" && label[0][2][0] > 180 && label[0][2][2] < 344 && label[1][0] > 0 && label[1][1] === "left" && label[1][2][0] < 20, "ballast: a country waiting at the left never covers the load line's figure", JSON.stringify(label)); check(!y.p.errs.length, "ballast: no errors", y.p.errs.join(";")); await y.ctx.close();
      // (0.15.92) the "Next" ticket hangs opposite the waiting country, which it used to cover on a small phone
      const t = await page(b, U + "ballast.html#day-54", { storage: { "dailycity:ballast:v1": JSON.stringify({ tut: 1, results: {}, levels: {} }) }, wait: 700, ctx: { viewport: { width: 375, height: 667 }, reducedMotion: "reduce" } });
      const hang = await t.p.evaluate(async () => { const B = __ballast, see = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(B.boxes())))), over = [], side = [0, 0]; let n = 0; B.startDaily();
        for (const l of [1, 2, 3, 4]) { B.run().lvl = l; B.start(B.dailyLevel(54, l)); for (let i = 0; i < B.L().list.length && B.state() === "aim"; i++) { const q = await see(), a = q.wait, c = q.next; if (a && c) { n++; side[c[0] < 180 ? 0 : 1]++; if (a[0] < c[2] && c[0] < a[2] && a[1] < c[3] && c[1] < a[3]) over.push([l, i, a.map(Math.round), c]); } B.flat(); B.aim(((i * 7) % 5 - 2) * 9); B.drop(); B.settle(); if (B.asked()) B.answer(B.asked()); if (B.state() === "earn") B.earn(true); } } return { n, side, over }; });
      check(hang.n > 8 && hang.side[0] && hang.side[1] && !hang.over.length, "ballast: the Next ticket never covers the country that waits", JSON.stringify(hang)); check(!t.p.errs.length, "ballast: no errors", t.p.errs.join(";")); await t.ctx.close();
    }
    // ---- W15h (0.15.90): typing a full name never sends another country that contains it (Congo, Guinea, Niger), in every game you type in
    {
      const x = await page(b, U + "crossings.html#day-54", { storage: { "dailycity:crossings:v1": '{"results":{},"seenHelp":true}' }, wait: 700 }), top = {};
      for (const t of ["Niger", "Guinea", "Congo", "Dominica", "Sudan"]) { await x.p.fill("#cin", ""); await x.p.type("#cin", t); await x.p.waitForTimeout(80); top[t] = await x.p.evaluate(() => (document.querySelector("#sugs [aria-selected=true], #sugs .sug") || { textContent: "" }).textContent.trim()); }
      check(["Niger", "Guinea", "Dominica", "Sudan"].every((t) => top[t] === t) && /Congo/.test(top.Congo), "crossings: the country typed in full is first in its own list", JSON.stringify(top));
      // with the arrow keys a longer name in the list is taken, not the one typed (Sudan, one down: South Sudan)
      await x.p.fill("#cin", ""); await x.p.type("#cin", "Sudan"); await x.p.waitForTimeout(80); await x.p.keyboard.press("ArrowDown"); const on = await x.p.evaluate(() => document.querySelector("#sugs .on").textContent.trim()), was = await x.p.evaluate(() => __cross.G().steps.length); await x.p.keyboard.press("Enter"); await x.p.waitForTimeout(150);
      const took = await x.p.evaluate(() => { const g = __cross.G().steps; return [g.length, g.length ? __cross.name(g[g.length - 1].i) : ""]; }); check(on === "South Sudan" && took[0] === was + 1 && took[1] === "South Sudan", "crossings: a name picked with the arrow keys comes before the one typed", JSON.stringify([on, was, took])); await x.ctx.close();
      const y = await page(b, U + "ballast.html#day-52", { storage: { "dailycity:ballast:v1": JSON.stringify({ tut: 1, results: {}, levels: {} }) }, wait: 700 });
      const bt = await y.p.evaluate(async () => { const B = __ballast, i = document.querySelector("#nin"), out = {}; B.startDaily(); let l = 1; while (l < 14 && (B.run().lvl = l, B.start(B.dailyLevel(52, l)), B.L().name !== "type")) l++; B.aim(0); B.drop(); B.settle(); for (const t of ["Niger", "Guinea", "Sudan"]) { i.value = t; i.dispatchEvent(new Event("input", { bubbles: true })); await new Promise((r) => setTimeout(r, 60)); const o = document.querySelector("#nsugs").children[0]; out[t] = o ? o.textContent.trim() : ""; } return out; });
      check(["Niger", "Guinea", "Sudan"].every((t) => bt[t] === t), "ballast: the country typed in full is first in its own list", JSON.stringify(bt));
      // a typing load whose first country has a shorter country's name inside its own: type the short one, pick the long one, and it must be right
      const pick = await y.p.evaluate(async () => { const B = __ballast, short = { NG: "Niger", DO: "Dominica", SS: "Sudan", GW: "Guinea", PG: "Guinea", GQ: "Guinea" }; let cc = "";
        for (let n = 52; n < 300 && !cc; n++) for (let l = 1; l <= 14 && !cc; l++) { const lv = B.dailyLevel(n, l); if (lv.name === "type" && short[lv.list[0]]) { cc = lv.list[0]; B.run().lvl = l; B.start(lv); } }
        if (!cc) return null; B.flat(); B.aim(0); B.drop(); B.settle(); if (B.asked() !== cc) return [cc, B.asked()]; const i = document.querySelector("#nin"); i.value = short[cc]; i.dispatchEvent(new Event("input", { bubbles: true })); i.focus(); await new Promise((r) => setTimeout(r, 80));
        const want = new Intl.DisplayNames(["en"], { type: "region" }).of(cc), names = [...document.querySelector("#nsugs").children].map((o) => o.textContent.trim()); return [cc, cc, short[cc], names.findIndex((t) => t.toLowerCase() === want.toLowerCase()), names]; });
      if (pick && pick[3] > 0) { for (let k = 0; k < pick[3]; k++) await y.p.keyboard.press("ArrowDown"); await y.p.keyboard.press("Enter"); await y.p.waitForTimeout(150); }
      const gave = await y.p.evaluate(() => __ballast.S().named); check(pick && pick[3] > 0 && gave.length === 1 && !!gave[0], "ballast: a name picked with the arrow keys comes before the one typed", JSON.stringify([pick, gave])); await y.ctx.close();
    }
    // ---- W15i (0.15.90): Atlas: no prompt twice in a set or in another wording, every prompt has a 1,000 answer (practice too), an area
    // day goes by the UN's figures, the tiniest ten score the same, and the rule line says so only when it applies
    {
      const x = await page(b, U + "fathoms.html#day-52", { ctx: { viewport: { width: 1366, height: 768 } }, desktop: true, wait: 600 }), bad = [], tiny = ["VA", "MC", "NR", "TV", "SM", "LI", "MH", "KN", "MV", "MT"], note = {}, by = {};
      let areas = 0;
      for (const n of [42, 51, ...Array.from({ length: 7 }, (_, i) => 52 + i)]) { // from No. 59 one rule: nine.test.js
        await x.p.goto(U + "fathoms.html?w15=" + n + "#day-" + n, { waitUntil: "domcontentloaded" }); await x.p.waitForFunction(() => !!window.__fath);
        const r = await x.p.evaluate((tiny) => { const s = __fath.S(), rule = [...document.querySelectorAll("main *, .app *")].map((e) => e.children.length ? "" : e.textContent).find((t) => /count halfway/.test(t) && /deeper/.test(t)) || ""; const U = new Map(__fath.U.map((c) => [c.cc, c])), fig = { city: (c) => U.get(c).fame, area: (c) => (window.MXAREA && MXAREA[c]) || U.get(c).area, coast: (c) => { const w = __fath.why(c); return /coastline/.test(w) ? +w.replace(/[^0-9]/g, "") : 0; } };
          const runs = (g) => s.prompts.every((p, i) => { const l = p.answers.filter((c) => !tiny.includes(c)).sort((a, b) => fig[g](b) - fig[g](a)).map((c) => __fath.depth(i, c)); return l.every((v, j) => !j || v >= l[j - 1]); }), fits = ["city", "area", "coast"].filter((g) => (g !== "coast" || s.prompts.some((p) => p.answers.some((c) => /coastline|landlocked/.test(__fath.why(c))))) && runs(g));
          return { by: fits.join(), asks: s.prompts.map((p) => p.ask), sets: s.prompts.map((p) => p.answers.slice().sort().join()), best: s.prompts.map((p, i) => Math.max(...p.answers.map((c) => __fath.depth(i, c)))), small: s.prompts.map((p, i) => [...new Set(p.answers.filter((c) => tiny.includes(c)).map((c) => __fath.depth(i, c)))].length), all: s.prompts.map((p) => p.answers.every((c) => tiny.includes(c))), rule, area: /the smaller the country, the deeper/.test(rule) ? s.prompts.map((p) => { const v = p.answers.filter((c) => !tiny.includes(c) && MXAREA[c]).map((c) => +(Array.isArray(MXAREA[c]) ? MXAREA[c][0] : MXAREA[c].km || MXAREA[c])); return v.length > 1 && v.every((q) => q > 0) ? v.every((q, i) => !i || v[i - 1] >= q) : null; }) : [] }; }, tiny);
        note[n] = r.rule; by[n] = r.by; if (n >= 52 && (new Set(r.asks).size !== 7 || new Set(r.sets).size !== 7 || r.best.some((v) => v !== 1000) || r.small.some((c, i) => c > 1 && !r.all[i]))) bad.push([n, r.best, r.small, new Set(r.sets).size]);
        if (n >= 52) { areas += r.area.filter((v) => v !== null).length; if (r.area.includes(false)) bad.push([n, "area order"]); }
        if (n >= 52 && /unless only they fit/.test(r.rule) !== r.all.some(Boolean)) bad.push([n, "rule line", r.rule]);
      }
      check(!bad.length && areas > 12, "atlas: the week from No. 52: seven different sets a day, each with a 1,000 answer, the ten tiniest alike, areas in the UN's order", JSON.stringify([areas, bad.slice(0, 4)]));
      const said = Object.entries(note).map(([n, t]) => [+n, /smaller the country's biggest city/.test(t) ? "city" : /smaller the country, the deeper/.test(t) ? "area" : /shorter the coastline/.test(t) ? "coast" : "none"]);
      check(said.length === 9 && said.every(([n, w]) => w === by[n]) && ["city", "area", "coast"].every((w) => said.filter(([n, v]) => n >= 52 && v === w).length >= 2) && by[42] === "city" && by[51] === "city" && !/unless only/.test(note[42] + note[51]), "atlas: the rule line names the figure that really puts the day's answers in order (the biggest city on every day before No. 52)", JSON.stringify(said.filter(([n, w]) => w !== by[n]).slice(0, 4)));
      const pr = []; for (let i = 0; i < 12; i++) { await x.p.goto(U + "fathoms.html?practice=" + i, { waitUntil: "domcontentloaded" }); await x.p.waitForFunction(() => !!window.__fath); pr.push(...await x.p.evaluate(() => __fath.S().prompts.map((p, i) => [p.ask, Math.max(...p.answers.map((c) => __fath.depth(i, c)))]))); }
      check(pr.length === 84 && pr.every(([, v]) => v === 1000), "atlas practice: every prompt has a 1,000 answer", JSON.stringify(pr.filter(([, v]) => v !== 1000).slice(0, 4)));
      await x.p.goto(U + "fathoms.html?w15n#day-52", { waitUntil: "domcontentloaded" }); await x.p.waitForFunction(() => !!window.__fath); await x.p.click("#fpass"); await x.p.waitForTimeout(300);
      const nx = await x.p.evaluate(() => { const r = document.querySelector("#fnext").getBoundingClientRect(); return [r.top, r.bottom, innerHeight]; }); check(nx[1] <= nx[2] && nx[0] > 0, "atlas: Next is on a laptop's screen after an answer", JSON.stringify(nx));
      check(!x.p.errs.length, "atlas: no errors", x.p.errs.join(";")); await x.ctx.close();
    }
    // ---- W15j (0.15.90): the Daily Voyage has "Your streaks" too, in the footer above the site's own links
    {
      const x = await page(b, U + "daily.html#day-54", { wait: 900 }), r = await x.p.evaluate(() => { const l = [...document.querySelectorAll("button.mx-link")].filter((e) => e.textContent === "Your streaks"), r0 = l[0] && l[0].getBoundingClientRect(); if (l[0]) l[0].click(); return [l.length, r0 ? r0.height : 0, l[0] ? !!l[0].closest("footer") : false]; }); await x.p.waitForTimeout(300);
      const open = await x.p.evaluate(() => [...document.querySelectorAll('[role="dialog"], dialog[open], .mx-sheet')].some((d) => d.offsetParent !== null || d.open || d.getBoundingClientRect().height > 100));
      check(r[0] === 1 && r[1] >= 44 && r[2] && open, "daily voyage: one 'Your streaks' button, big enough to tap, opens the sheet", JSON.stringify([r, open])); await x.ctx.close();
    }
    // ---- W15k (0.15.90): the Daily Voyage's naming stop: full names typed any usual way, one flat 18 for the ten smallest, and the
    // rule under the question only from No. 52
    {
      const x = await page(b, U + "daily.html#day-52", { wait: 500 }), f = await x.p.evaluate(() => ["St. Vincent and the Grenadines", "Saint Vincent and the Grenadines", "Saint Kitts and Nevis", "St Lucia", "Trinidad & Tobago", "Cote d'Ivoire", "C\u00f4te d\u2019Ivoire", "T\u00fcrkiye", "canada", " Norway "].map((t) => { const c = __dv.find(t); return c ? c[0] : t; }));
      check(f.join() === "VC,VC,KN,LC,TT,CI,CI,TR,CA,NO", "daily voyage: the naming stop reads full names however they are usually typed", f.join());
      const TEN = ["VA", "MC", "NR", "TV", "SM", "LI", "MH", "KN", "MV", "MT"], flat = []; let rules = {};
      for (let n = 30; n <= 58 && (flat.length < 3 || !(51 in rules)); n++) {
        await x.p.goto(U + "daily.html?w15k=" + n + "#day-" + n, { waitUntil: "domcontentloaded" }); await x.p.waitForFunction(() => !!window.__dv);
        const L = await x.p.evaluate(() => { const l = __dv.LEGS.find((q) => q.kind === "deep"); return l ? l.answers : null; }); if (!L) continue; const at = n < 52 ? 3 : 2;
        const t = L.find((c) => TEN.includes(c)); if (n < 52 ? 51 in rules : !t || L.every((c) => TEN.includes(c))) continue;
        await x.p.evaluate(([n, at]) => localStorage.setItem("dailycity:dailyvoyage:v1", JSON.stringify({ results: {}, game: { n, at, pts: [25, 25, 18].slice(0, at), tries: 0 } })), [n, at]); await x.p.reload({ waitUntil: "domcontentloaded" }); await x.p.waitForFunction(() => !!window.__dv);
        if (n < 52) { rules[51] = await x.p.evaluate(() => !!document.querySelector(".dvrule")); continue; }
        flat.push(await x.p.evaluate((t) => { const nm = window.DV.C.concat(window.DVPLAN.C).find((c) => c[0] === t)[1], r = !!document.querySelector(".dvrule"); document.querySelector("#din").value = nm; document.querySelector("#dgo").click(); return [nm, r, __dv.total()]; }, t)); await x.p.evaluate(() => localStorage.removeItem("dailycity:dailyvoyage:v1"));
      }
      check(rules[51] === false && flat.length >= 1 && flat.every((r) => r[1] && r[2] === 50 + 18), "daily voyage: the ten smallest countries score a flat 18 at the naming stop, and its rule shows from No. 52 only", JSON.stringify([rules, flat])); check(!x.p.errs.length, "daily voyage: no errors at the naming stop", x.p.errs.join(";")); await x.ctx.close();
    }
    // ---- W15m (0.15.90): from No. 52 the Daily Voyage ends on the pin, its hardest stop (scorecard 6); No. 51 and before still open with it
    {
      const K = "dailycity:dailyvoyage:v1", kinds = async (n) => { const t = await page(b, U + "daily.html#day-" + n, { wait: 300 }), k = await t.p.evaluate(() => [__dv.LEGS.map((l) => l.name).join(), document.querySelector("#kind").textContent, [...document.querySelectorAll("#route .lab")].map((e) => e.textContent).join()]); await t.ctx.close(); return k; };
      const a = await kinds(51), z = await kinds(54);
      check(/^Pin,Bigger,Crossing,/.test(a[0]) && /^Stop 1 of 4 · Pin$/.test(a[1]) && /^Bigger,Crossing,.+,Pin$/.test(z[0]) && /^Stop 1 of 4 · Bigger$/.test(z[1]) && z[2] === z[0], "daily voyage: No. 51 opens with the pin, No. 54 ends with it, and the route says so", JSON.stringify([a, z]));
      const x = await page(b, U + "daily.html#day-54", { storage: { [K]: JSON.stringify({ results: {}, game: { n: 54, at: 3, pts: [25, 12, 0], tries: 0 } }) }, ctx: { viewport: { width: 375, height: 667 } }, wait: 700 }); await x.p.waitForFunction(() => window.__WORLD);
      await x.p.click("#pinmap", { position: { x: 120, y: 60 } }); const fit = await x.p.evaluate(() => document.querySelector("#lock").getBoundingClientRect().bottom <= innerHeight); await x.p.click("#lock"); await x.p.waitForTimeout(300);
      const e = await x.p.evaluate(() => [document.querySelector("#next").textContent, /km off/.test(document.querySelector("#say").textContent)]); await x.p.click("#next"); await x.p.waitForTimeout(300);
      const d = await x.p.evaluate(() => [[...document.querySelectorAll("#legs li")].map((l) => l.textContent.split(":")[0]).join(), document.querySelector("#shareText").textContent.split("\n")[2]]);
      check(fit && e[0] === "See the voyage" && e[1] && d[0] === z[0] && /^Bigger .+ · Crossing .+ · .+ · Pin .+$/.test(d[1]) && !x.p.errs.length, "daily voyage: the last pin fits a small phone, says how far off it was, and the list and the share line follow the order played", JSON.stringify([fit, e, d]) + x.p.errs.join(";")); await x.ctx.close();
      const w = await page(b, U + "daily.html#day-54", { wait: 200 }); check(await w.p.waitForFunction(() => !!window.__WORLD, null, { timeout: 8000 }).then(() => true, () => false), "daily voyage: the map for the last stop is fetched while the first is on screen"); await w.ctx.close();
      const said = async (date) => { const ctx = await b.newContext(PHONE), p = await ctx.newPage(); await p.clock.setFixedTime(new Date(date + "T18:00:00Z")); const o = []; for (const f of ["how-to-play/index.html", "games/index.html"]) { await p.goto(U + f, { waitUntil: "domcontentloaded" }); o.push(await p.evaluate((h) => (h ? [...document.querySelectorAll("#daily ~ ol")][0].innerText : document.querySelector("#daily").innerText), f.startsWith("how"))); } await ctx.close(); return o; };
      const old = await said("2027-01-03"), now = await said("2027-01-04"), pins = (t) => (t.match(/Pin\./g) || []).length;
      check(/^Pin\./.test(old[0].trim()) && pins(old[0]) === 1 && !/200 km/.test(old[0]) && /^Bigger\./.test(now[0].trim()) && pins(now[0]) === 1 && /Last and hardest/.test(now[0]) && /Put a place on a blank map, pick the bigger/.test(old[1]) && /finish by putting a place on a blank map/.test(now[1]) && !/finish by putting/.test(old[1]), "how to play and all games: the stops are listed in the order of the day", JSON.stringify([old, now]).slice(0, 900));
    }
    // ---- W15n (0.15.90): no pin or marked city of the 60-week plan names the wrong country (Panmunjom said South Korea; it is just north
    // of the line). Each point is looked up in the site's detailed shapes; the five below lie on or across the border their label shares
    {
      const vm = require("vm"), box = { window: {} }; for (const f of ["daily-data.js", "daily-plan.js", "world.js"]) vm.runInNewContext(fs.readFileSync(path.join(__dirname, "..", f), "utf8"), box); const D = box.window.DV, P = box.window.DVPLAN, W = box.window.__WORLD, T = W.transform;
      const arcs = W.arcs.map((a) => { let x = 0, y = 0; return a.map((q) => { x += q[0]; y += q[1]; return [x * T.scale[0] + T.translate[0], y * T.scale[1] + T.translate[1]]; }); }), ring = (ix) => ix.flatMap((i) => (i < 0 ? arcs[~i].slice().reverse() : arcs[i]));
      const shapes = W.objects.countries.geometries.map((g) => [g.properties.name, (g.type === "Polygon" ? [g.arcs] : g.arcs || []).map((p) => ring(p[0]))]), inside = (r, x, y) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [a, b] = r[i], [d, e] = r[j]; if (b > y !== e > y && x < ((d - a) * (y - b)) / (e - b) + a) c = !c; } return c; };
      const full = { "Dem. Rep. Congo": "Democratic Republic of the Congo", Congo: "Republic of the Congo", "Central African Rep.": "Central African Republic", "Dominican Rep.": "Dominican Republic", "Bosnia and Herz.": "Bosnia and Herzegovina", "S. Sudan": "South Sudan", "Eq. Guinea": "Equatorial Guinea", "Solomon Is.": "Solomon Islands", Macedonia: "North Macedonia", Czechia: "Czech Republic", "C\u00f4te d'Ivoire": "Ivory Coast", "W. Sahara": "Western Sahara", "United States of America": "United States" }, SHARED = ["K2", "Sundarbans", "Bia\u0142owie\u017ca Forest", "Mana Pools National Park", "Lake Kivu"];
      const at = new Set(); P.S.forEach((r, t) => { at.add(r[0]); if (t % 3 === 2) at.add(r[5]); }); let seen = 0; const wrong = [];
      for (const i of at) { const p = D.P[i], h = shapes.filter((s) => s[1].some((r) => inside(r, p[3], p[2]))).map((s) => full[s[0]] || s[0]); if (h.length) seen++; if (h.length && !SHARED.includes(p[0]) && !h.some((n) => n === p[1] || p[1].startsWith(n) || n.startsWith(p[1]) || (n === "Turkey" && p[1] === "T\u00fcrkiye"))) wrong.push([p[0], p[1], h.join()]); }
      check(seen >= 390 && !wrong.length, "daily voyage: every place the plan asks for lies in the country its label names", JSON.stringify([seen, wrong]));
    }
    // ---- W15o (0.15.90): every page preloads the three fonts it opens with, and nothing it doesn't (it was the old look's Overpass, a
    // quarter of a second on slow 4G, while the look's own fonts were only asked for once its stylesheet had arrived)
    {
      const PG = ["", "daily.html", "crossings.html", "city.html", "country.html", "ballast.html", "fathoms.html", "bigger.html", "how-to-play/", "games/", "about/", "teachers/", "privacy/", "offline.html"], off = [];
      for (const pg of PG) {
        const x = await page(b, U + pg, { wait: 300 }), r = await x.p.evaluate(async () => { await document.fonts.ready; const key = (t) => t.toLowerCase().replace(/[^a-z]+/g, "-");
          return { pre: [...document.querySelectorAll('link[rel="preload"][as="font"]')].map((l) => l.href.replace(/^.*\/fonts\/|-latin-400-normal\.woff2$/g, "")).sort().join(), used: [...document.fonts].filter((f) => f.status === "loaded").map((f) => key(f.family.replace(/["']/g, ""))) }; });
        if (r.pre !== "anton,patrick-hand,patrick-hand-sc" || r.pre.split(",").some((f) => !r.used.includes(f))) off.push(`${pg || "home"}: preloads ${r.pre}, uses ${[...new Set(r.used)].join()}`); await x.ctx.close();
      }
      check(!off.length, "fonts: every page preloads the look's own three fonts and uses all three", off.join("; "));
    }
    // ---- W15p (0.15.90): what the last review found: the pin by keyboard, no map left over from the stop before, the marked city's choices in
    // sight on a desktop, whole letters on the route, a wrong continent is simply wrong, and every rule said where the rules are
    {
      const K = "dailycity:dailyvoyage:v1", at = (n, at, pts) => ({ [K]: JSON.stringify({ results: {}, game: { n, at, pts, tries: 0 } }) });
      const k = await page(b, U + "daily.html#day-52", { storage: at(52, 3, [25, 25, 18]), desktop: true, wait: 600 }); await k.p.waitForFunction(() => window.__WORLD);
      const far = async () => k.p.evaluate(() => { const c = document.querySelector("#pinmap"); return [c.tabIndex, document.querySelector("#lock").disabled]; }), k0 = await far(); await k.p.focus("#pinmap");
      for (const key of ["ArrowRight", "ArrowRight", "ArrowUp", "Shift+ArrowRight"]) await k.p.keyboard.press(key); const k1 = await far(); await k.p.keyboard.press("Enter"); await k.p.waitForTimeout(300);
      const k2 = await k.p.evaluate((K) => [/km off/.test(document.querySelector("#say").textContent), !!JSON.parse(localStorage.getItem(K)).results[52], document.activeElement.id], K);
      check(k0[0] === 0 && k0[1] && !k1[1] && k2[0] && k2[1] && k2[2] === "next" && !k.p.errs.length, "daily voyage: the arrow keys move the pin, Enter locks it in and the day is saved", JSON.stringify([k0, k1, k2]) + k.p.errs.join(";")); await k.ctx.close();
      { const x = await page(b, U + "daily.html#day-53", { wait: 500 }); await x.p.evaluate(() => { const l = __dv.LEGS[0]; document.querySelectorAll("#leg .opt")[l.pair[0].area < l.pair[1].area ? 0 : 1].click(); }); await x.p.waitForTimeout(400);
        const low = await x.p.evaluate(() => { const rgb = (t) => t.match(/[\d.]+/g).map(Number), lum = (c) => c.slice(0, 3).reduce((s, v, i) => { v /= 255; return s + [0.2126, 0.7152, 0.0722][i] * (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); }, 0), out = [];
          document.querySelectorAll("#leg .opt").forEach((o) => { const c = getComputedStyle(o), bg = lum(rgb(c.backgroundColor)); [o, o.querySelector("span")].forEach((e) => { const f = lum(rgb(getComputedStyle(e).color)), k = (Math.max(f, bg) + 0.05) / (Math.min(f, bg) + 0.05); if (k < 4.5 || c.opacity !== "1" || /line/.test(c.textDecorationLine)) out.push(e.textContent + " " + k.toFixed(1)); }); }); return out; });
        check(!low.length, "daily voyage: after a wrong pick both names and both figures can be read", low.join("; ")); await x.ctx.close(); }
      // the first stop's answer map waits for the map file; a player who has sailed on must not get it under the next question
      { const ctx = await b.newContext(PHONE), p = await ctx.newPage(); let go; const held = new Promise((r) => { go = r; }); await p.route(/world-lite\.js/, async (r) => { await held; await r.continue().catch(() => {}); });
        await p.goto(U + "daily.html#day-52", { waitUntil: "domcontentloaded" }); await p.waitForFunction(() => !!window.__dv && document.querySelector("#leg .opt")); await p.click("#leg .opt"); await p.click("#next"); await p.waitForTimeout(200); go(); await p.waitForFunction(() => !!window.__WORLD); await p.waitForTimeout(500);
        const map = () => p.evaluate(() => { const m = document.querySelector("#play canvas.mx-mini"); return !!m && !m.hidden && !!m.offsetParent; }), s0 = [await p.textContent("#kind"), await map()]; await p.evaluate(() => { const L = __dv.LEGS[1], i = L.cross.opts.findIndex((o) => L.cross.links.includes(o)); document.querySelectorAll("#leg .opt")[i].click(); }); await p.waitForTimeout(400);
        check(/^Stop 2 of 4/.test(s0[0]) && !s0[1] && (await map()), "daily voyage: a map file that comes late never draws the last answer under the next question, and the next answer still gets its map", JSON.stringify(s0)); await ctx.close(); }
      for (const [w, h] of [[1280, 720], [1440, 789]]) { const x = await page(b, U + "daily.html#day-54", { storage: at(54, 2, [25, 25]), ctx: { viewport: { width: w, height: h }, isMobile: false, hasTouch: false }, wait: 700 });
        const r = await x.p.evaluate(() => [[...document.querySelectorAll("#leg .opt")].map((o) => o.getBoundingClientRect().bottom <= innerHeight), Math.round(document.querySelector("#pinmap").getBoundingClientRect().width), getComputedStyle(document.querySelector("#route svg")).overflow]);
        check(r[0].length === 4 && r[0].every(Boolean) && r[1] >= 380 && r[2] === "visible", `daily voyage: at ${w}x${h} the marked city's map and all four choices are on the screen, and the route's labels aren't cut off`, JSON.stringify(r)); await x.ctx.close(); }
      const g = await page(b, U + "fathoms.html#day-52", { wait: 500 }), near = await g.p.evaluate(() => { const c = (cc, name, continent, area) => ({ cc, name, continent, area }), no = () => false; return [
        MXS.nearly("Name a country in Asia that covers more land than Lebanon.", c("BS", "Bahamas", "North America", 13940), no, () => c("LB", "Lebanon", "Asia", 10452)), MXS.nearly("Name a country in Europe that covers more land than Malta.", c("MV", "Maldives", "Asia", 300), no, () => c("MT", "Malta", "Europe", 315)),
        MXS.nearly("Name a country in Africa that covers more land than Guinea-Bissau.", c("LS", "Lesotho", "Africa", 30355), no, () => c("GW", "Guinea-Bissau", "Africa", 36125)), MXS.nearly("Name a country that covers less land than Lebanon.", c("XK", "Kosovo", "Europe", 10887), no, () => c("LB", "Lebanon", "Asia", 10452))]; });
      check(near[0] === "" && near[1] === "" && /only if you count its water/.test(near[2]) && /almost the same size/.test(near[3]), "atlas and daily voyage: a country from another continent is simply wrong, whatever its size", JSON.stringify(near)); await g.ctx.close();
      // the rules: Atlas's lowest score, the second go on a near miss and Quick's last hundred, on the right days
      const said = async (date) => { const ctx = await b.newContext(PHONE), p = await ctx.newPage(); await p.clock.setFixedTime(new Date(date + "T18:00:00Z")); await p.goto(U + "how-to-play/", { waitUntil: "domcontentloaded" }); const o = [await p.evaluate(() => document.querySelector("main, body").innerText)];
        await p.goto(U + "fathoms.html", { waitUntil: "domcontentloaded" }); await p.waitForSelector("#mxHelpBtn"); await p.click("#mxHelpBtn"); await p.waitForTimeout(150); o.push(await p.evaluate(() => document.querySelector(".mx-help").innerText)); await ctx.close(); return o; };
      const old = await said("2027-01-02"), now = await said("2027-01-04"), miss = /edge of the continent asked for, gets another try/g, n = (t) => (t.match(miss) || []).length;
      check(old.every((t) => /The shallowest right answer scores 250, or 0 on a Saturday\./.test(t) && !n(t)) && now.every((t) => /The shallowest right answer scores 0\./.test(t)) && n(now[0]) === 2 && n(now[1]) === 1 && [old[0], now[0]].every((t) => (t.match(/Five misses still score up to 100/g) || []).length === 2), "how to play: Atlas's lowest score, the second go on a near miss and Quick's last hundred are all there", JSON.stringify([old, now].map((d) => d.map(n))));
      // every hand-written passage tied to the start of the steeper week moves with it (copy/apply.py renumbers those marked data-steep)
      const st = /var STEEP = (\d+);/.exec(fs.readFileSync(path.join(__dirname, "../site.js"), "utf8"))[1], loose = ["how-to-play/index.html"].flatMap((f) => [...fs.readFileSync(path.join(__dirname, "..", f), "utf8").replace(/<!-- rules:[\s\S]*?<!-- \/rules:\w+ -->/g, "").matchAll(new RegExp('data-(?:from|until)="' + st + '"(?! data-steep)[^>]*>[^<]{0,40}', "g"))].map((m) => f + ": " + m[0]));
      check(!loose.length, "how to play: every passage that starts with the steeper week is marked to move with it", loose.slice(0, 6).join(" | "));
    }
    // ---- W15q (0.15.90): what is marked hidden stays off the page (Ballast's board stood above its menu and its result on a desktop),
    // and Crossings' finish keeps every name of the route on the map (on a phone 23 days of 60 had one cut off)
    {
      const seen = () => [...document.querySelectorAll("[hidden]")].filter((e) => e.getClientRects().length && e.getBoundingClientRect().height > 1).map((e) => e.tagName.toLowerCase() + (e.id ? "#" + e.id : "." + e.className)), shown = [];
      for (const desktop of [false, true]) for (const f of ["index.html", "daily.html#day-54", "crossings.html#day-54", "city.html#day-54", "country.html#day-54", "fathoms.html#day-54"]) { const x = await page(b, U + f, { desktop, wait: 400 }); (await x.p.evaluate(seen)).forEach((e) => shown.push((desktop ? "desktop " : "phone ") + f + " " + e)); await x.ctx.close(); }
      { const x = await page(b, U + "ballast.html#day-54", { desktop: true, storage: { "dailycity:ballast:v1": JSON.stringify({ tut: 1, results: {}, levels: {} }) }, wait: 700 }), at = async (name) => (await x.p.evaluate(seen)).forEach((e) => shown.push("ballast " + name + " " + e));
        await x.p.evaluate(() => { const B = __ballast; B.startDaily(); B.run().lives = 1; }); await x.p.waitForTimeout(200); await at("playing");
        const end = await x.p.evaluate(async () => { const B = __ballast; let g = 0; while (g++ < 60 && document.querySelector("#done").hidden) { if (B.state() === "aim") { B.move(-400); B.drop(); } B.settle(); if (B.asked && B.asked()) B.answer(B.asked()); const c = document.querySelector("#contBtn"); if (c && !c.hidden) c.click(); await new Promise((r) => setTimeout(r, 120)); } const t = document.querySelector("#done").getBoundingClientRect(); return [!document.querySelector("#done").hidden, Math.round(t.top), innerHeight]; });
        await at("result"); const menu = await x.p.evaluate(async () => { [...document.querySelectorAll("#done button, #done a")].find((e) => /Ballast home/.test(e.textContent)).click(); await new Promise((r) => setTimeout(r, 200)); scrollTo(0, 0); const c = document.querySelector("#chart"); return [!c.hidden, Math.round(c.getBoundingClientRect().top)]; }); await at("menu");
        check(end[0] && end[1] < end[2] / 2 && menu[0] && menu[1] < end[2] / 2, "ballast: on a desktop the result of a run, and the menu after it, are at the top of the screen", JSON.stringify([end, menu])); check(!x.p.errs.length, "ballast: no errors", x.p.errs.join(";")); await x.ctx.close(); }
      check(!shown.length, "nothing marked hidden is on the page all the same, on a phone or a desktop", shown.slice(0, 8).join("; "));
      const x = await page(b, U + "crossings.html#day-54", { ctx: { viewport: { width: 375, height: 667 } }, wait: 600 }), cut = [];
      for (const n of [54, 56, 61, 79, 92]) {
        await x.p.evaluate(() => localStorage.clear()); await x.p.goto(U + "crossings.html?x=" + n + "#day-" + n, { waitUntil: "load" }); await x.p.waitForFunction(() => window.__cross && window.__WORLD && document.querySelector("#map svg"));
        const r = await x.p.evaluate(async () => { const P = __cross.P(), d = __cross.dist; let at = P.from; while (d[at][P.to] > 1) { const nx = __cross.C.map((_, k) => k).find((k) => d[at][k] === 1 && d[k][P.to] === d[at][P.to] - 1); __cross.guess(nx); at = nx; } await new Promise((f) => setTimeout(f, 400)); const m = document.querySelector("#map").getBoundingClientRect(), T = [...document.querySelectorAll("#map text")]; return [__cross.G().over, T.length, T.filter((t) => { const q = t.getBoundingClientRect(); return (Math.min(q.bottom, m.bottom) - Math.max(q.top, m.top)) / q.height < 0.75 || (Math.min(q.right, m.right) - Math.max(q.left, m.left)) / q.width < 0.75; }).map((t) => t.textContent), Math.round(Math.max(...[...document.querySelectorAll("#done button")].filter((e) => e.offsetParent && /Copy|Share/.test(e.textContent)).map((e) => e.getBoundingClientRect().bottom + scrollY)))]; });
        if (!r[0] || r[1] < 3 || r[2].length || r[3] > 667) cut.push([n, ...r]);
      }
      check(!cut.length, "crossings: the finish on a small phone shows every name of the route, and its share buttons", JSON.stringify(cut)); check(!x.p.errs.length, "crossings: no errors", x.p.errs.join(";")); await x.ctx.close();
    }
    // ---- W15r (0.15.90): the reveal's map across the date line, Mystery's tiles after a change of size, the offline page's links, a voyage left open overnight
    {
      { // a country that crosses the date line stands on the map once and fills it (Russia was drawn twice, small; Fiji's mark stood in the wrong ocean)
        const x = await page(b, U + "daily.html#day-52", { wait: 700 }), seen = {};
        for (const [set, least] of [["Russia Thailand", 0.7], ["Russia", 0.8], ["Fiji", 0.05], ["New Zealand", 0.03], ["United States Mexico", 0.3], ["France Spain", 0.2]]) {
          const r = await x.p.evaluate(async (t) => { const s = document.querySelector("#say"); s.hidden = false; s.textContent = "Test: " + t; MXMAP.show(s, t); await new Promise((f) => setTimeout(f, 350));
            const cv = document.querySelector("canvas.mx-mini"), g = cv.getContext("2d"), a = (getComputedStyle(document.documentElement).getPropertyValue("--accent") || "").trim(), q = document.createElement("canvas").getContext("2d"); q.fillStyle = a; q.fillRect(0, 0, 1, 1); const c = q.getImageData(0, 0, 1, 1).data, d = g.getImageData(0, 0, cv.width, cv.height).data, col = [];
            for (let i = 0; i < cv.width; i++) { let n = 0; for (let j = 0; j < cv.height; j++) { const o = 4 * (j * cv.width + i); if (Math.abs(d[o] - c[0]) + Math.abs(d[o + 1] - c[1]) + Math.abs(d[o + 2] - c[2]) < 12) n++; } if (n) col.push(i); }
            return col.length ? [(col[col.length - 1] - col[0]) / cv.width, col[0] / cv.width, col[col.length - 1] / cv.width] : null; }, set);
          if (!r || r[1] < 0.02 || r[2] > 0.98 || r[0] < Math.min(least, 0.02 + least * 0.6)) seen[set] = r && r.map((v) => +v.toFixed(2));
        }
        check(!Object.keys(seen).length, "daily voyage: the answer map shows a country across the date line once, whole and large", JSON.stringify(seen)); check(!x.p.errs.length, "daily voyage: no errors", x.p.errs.join(";")); await x.ctx.close();
      }
      for (const f of ["city", "country"]) { // the window changes while the tiles are hidden (a phone's address bar, a turned phone): they kept no size at all
        const x = await page(b, U + f + ".html#day-41", { ctx: { viewport: { width: 375, height: 667 } }, wait: 700 }), r = await x.p.evaluate(async () => { const go = (m) => { const e = document.querySelector('#mxMode button[data-m="' + m + '"]'); if (e) e.click(); }; go("quick"); await new Promise((r) => setTimeout(r, 150)); return document.documentElement.classList.contains("mx-quick"); });
        await x.p.setViewportSize({ width: 375, height: 610 }); await x.p.waitForTimeout(150);
        const t = await x.p.evaluate(async () => { document.querySelector('#mxMode button[data-m="tiles"]').click(); await new Promise((r) => setTimeout(r, 250)); const b = document.querySelector("#board"); return [b.clientWidth, Math.min(...[...document.querySelectorAll("#tiles > *")].map((e) => Math.round(parseFloat(getComputedStyle(e).fontSize)))), parseFloat(getComputedStyle(document.querySelector("#board")).getPropertyValue("--cell"))]; });
        check(r && t[0] > 150 && t[1] >= 14 && Math.abs(t[2] - t[0] * 0.2125) < 1, "mystery " + f + ": the tiles keep their size when the window changes while they are hidden", JSON.stringify([r, t])); check(!x.p.errs.length, "mystery " + f + ": no errors", x.p.errs.join(";")); await x.ctx.close();
      }
      { // the offline page is shown at any address, so its links must not depend on it; and each game is there once
        const x = await page(b, U + "games/", { wait: 300 }), html = await (await x.ctx.request.get(U + "offline.html")).text();
        const r = await x.p.evaluate((html) => { document.open(); document.write(html); document.close(); return [...document.querySelectorAll("a[href]")].map((a) => new URL(a.href).pathname); }, html), nav = r.filter((h) => /\.html$/.test(h));
        check(r.length > 8 && r.every((h) => !/^\/games\/.+/.test(h)) && new Set(nav).size === nav.length, "offline page: its links work from any address, each game once", JSON.stringify(r)); await x.ctx.close();
      }
      { // left open past midnight: back at it, every page opens the new day (the home page still said "Done for today"); a game under way is left alone
        const cross = () => { const P = __cross.P(), d = __cross.dist; __cross.guess(__cross.C.map((_, k) => k).find((k) => d[P.from][k] === 1 && d[k][P.to] === d[P.from][P.to] - 1)); }, voyage = { "dailycity:dailyvoyage:v1": JSON.stringify({ results: { 52: { score: 70, pts: [20, 20, 20, 10] } } }) }, seen = [];
        for (const [name, f, store, touch, sign, stays] of [
          ["the home page", "", voyage, null, () => document.querySelector("#dvLine").textContent], ["the Daily Voyage, finished", "daily.html", voyage, null, () => document.querySelector("#num").textContent], ["the Daily Voyage, untouched", "daily.html", null, null, () => document.querySelector("#num").textContent],
          ["the Daily Voyage, under way", "daily.html", null, () => { __dv.G().pts.push(25); }, () => document.querySelector("#num").textContent, true], ["Crossings, untouched", "crossings.html", null, null, () => document.querySelector("#num").textContent], ["Crossings, under way", "crossings.html", null, cross, () => document.querySelector("#num").textContent, true],
          ["Ballast, untouched", "ballast.html", { "dailycity:ballast:v1": JSON.stringify({ tut: 1, results: {}, levels: {} }) }, null, () => __ballast.L().list.join()], ["Ballast, under way", "ballast.html", { "dailycity:ballast:v1": JSON.stringify({ tut: 1, results: {}, levels: {} }) }, () => { __ballast.flat(); __ballast.drop(); __ballast.settle(); }, () => __ballast.L().list.join(), true],
          ["Ballast's menu", "ballast.html", { "dailycity:ballast:v1": JSON.stringify({ tut: 1, results: { 52: { score: 500, cleared: 3 } }, levels: {} }) }, null, () => String(document.querySelector("#chart").hidden)], ["the hints", "hints.html", null, null, () => document.querySelector("#when").textContent]]) {
          const x = await page(b, U + f, { clock: new Date("2027-01-04T23:50:00"), storage: store || undefined, wait: 700 }), back = async () => { await x.p.evaluate(() => document.dispatchEvent(new Event("visibilitychange"))).catch(() => {}); await x.p.waitForTimeout(700); };
          if (touch) await x.p.evaluate(touch); const a = await x.p.evaluate(sign); await back(); const same = await x.p.evaluate(sign); await x.p.clock.fastForward(8 * 36e5); await back(); const c = await x.p.evaluate(sign);
          if (a !== same || (stays ? c !== a : c === a)) seen.push([name, a, same, c]); if (x.p.errs.length) seen.push([name, x.p.errs.join(";")]); await x.ctx.close();
        }
        check(!seen.length, "left open overnight, every page opens the new day, but never in the middle of a game", JSON.stringify(seen));
      }
      { // Atlas in the Postcard look: the counter line fits a small phone at a four-digit score
        const x = await page(b, U + "fathoms.html#day-20", { ctx: { viewport: { width: 375, height: 667 } }, wait: 600 }), w = await x.p.evaluate(() => { document.documentElement.setAttribute("data-look", "postcard"); const s = document.querySelectorAll(".stat b"); if (s.length > 1) { s[0].textContent = "7"; s[1].textContent = "6,439"; } return [document.documentElement.scrollWidth, innerWidth, Math.round(document.querySelector(".status").scrollWidth - document.querySelector(".status").clientWidth), s.length]; });
        check(w[0] <= w[1] && w[2] <= 0 && w[3] > 1, "atlas: in the Postcard look the counter line fits a small phone", JSON.stringify(w)); await x.ctx.close();
      }
    }
    // ---- vx end ----
    // Dead Reckoning (tests/dead-reckoning.test.js)
    await require("./dead-reckoning.test.js")({ b, U, page, check });
    // Ballast (tests/ballast.test.js)
    await require("./ballast.test.js")({ b, U, page, check });
    // Item W's leftovers (tests/leftovers.test.js)
    await require("./leftovers.test.js")({ b, U, page, check });
    // Atlas's sounding chart and the pictures over the emoji (tests/sea.test.js)
    await require("./sea.test.js")({ b, U, page, check });
    // small things mended in 0.15.94 (tests/small.test.js)
    await require("./small.test.js")({ b, U, page, check });
    // the rules from No. 59 (tests/nine.test.js)
    await require("./nine.test.js")({ b, U, page, check });
  } finally { await b.close(); srv.close(); }
  console.log(`\n${passed} passed, ${failed.length} failed`);
  failed.forEach((f) => console.log("  FAIL " + f));
  process.exit(failed.length ? 1 : 0);
})();
