// Item W's last points (0.15.91), run from run.js: how rare an Atlas pick is, Mystery's share picture, the Logbook's first 22 days, the
// finer outlines of Bahrain and Micronesia, and the names on Crossings' map.
const fs = require("fs"), path = require("path");
module.exports = async function ({ b, U, page, check }) {
  // ---- Atlas: the answer card says how rare a pick is, as an estimate, for an answer that fits and for nothing else ----
  {
    const words = {}, odd = []; let n = 0;
    const x = await page(b, U + "fathoms.html#day-54", { wait: 500 });
    const said = async (go) => { await go(); await x.p.waitForSelector("#shown:not([hidden])"); const t = await x.p.textContent("#shownNote"); await x.p.click("#fnext"); await x.p.waitForTimeout(150); return t; };
    const type = (name) => async () => { await x.p.fill("#fin", name); await x.p.waitForTimeout(120); await x.p.press("#fin", "Enter"); };
    for (const i of [0, 1, 2]) { // the deepest answer, one from the middle and the shallowest: each says the word worked out for it
      const [name, word] = await x.p.evaluate((i) => { const q = __fath.S().prompts[i], cc = q.answers[[q.answers.length - 1, q.answers.length >> 1, 0][i]]; return [__fath.name(i, cc), __fath.rare(i, cc)]; }, i), t = await said(type(name));
      if (!t.endsWith(` A ${word} pick, by our estimate.`)) odd.push(name + ": " + t); n++;
    }
    const wrong = await x.p.evaluate(() => { const q = __fath.S().prompts[3], c = __fath.U.find((c) => !q.answers.includes(c.cc) && c.continent !== "Europe" && !MXS.nearly(q.ask, c, () => false, () => null)); return q.domain === "capital" ? c.capital : c.name; });
    const no = [await said(type(wrong)), await said(() => x.p.click("#fpass"))];
    check(n === 3 && !odd.length, "atlas: a right answer's card says how rare the pick is, by our estimate", odd.join(" | "));
    check(no.every((t) => !/pick|estimate/.test(t)), "atlas: a wrong answer and a pass say nothing about rarity", no.join(" | "));
    check(!x.p.errs.length, "atlas: no errors", x.p.errs.join(";")); await x.ctx.close();
    // a week of prompts: every answer has one of the three words, all three are used, and the best-known countries are always "common"
    const y = await page(b, U + "fathoms.html#day-52", { wait: 300 }), bad = [];
    for (let d = 52; d < 59; d++) {
      await y.p.goto(U + "fathoms.html?r=" + d + "#day-" + d, { waitUntil: "domcontentloaded" }); await y.p.waitForFunction(() => window.__fath);
      (await y.p.evaluate(() => __fath.S().prompts.flatMap((q, i) => q.answers.map((cc) => [cc, __fath.rare(i, cc), q.answers.length])))).forEach(([cc, w, len]) => { words[w] = (words[w] || 0) + 1; if (/^(US|GB|FR|CN|BR|EG|AU)$/.test(cc) && w !== "common") bad.push(cc + " " + w); });
    }
    const all = Object.values(words).reduce((a, c) => a + c, 0), share = ["common", "less common", "rare"].map((w) => (words[w] || 0) / all);
    check(Object.keys(words).length === 3 && share.every((s) => s > 0.15) && !bad.length, "atlas: common, less common and rare picks all come up, and the best-known countries are always common", JSON.stringify([words, bad.slice(0, 5)]));
    await y.ctx.close();
  }
  // ---- Mystery's share picture is a JPEG a phone can send (it was a PNG of 0.9 MB), named .jpg ----
  for (const f of ["city.html", "country.html"]) {
    const x = await page(b, U + f + "#day-54", { wait: 900 }); await x.p.waitForFunction(() => window.__lf && window.__WORLD);
    await x.p.evaluate(() => { try { Object.defineProperty(navigator, "canShare", { value: undefined, configurable: true }); } catch (e) {} __lf.confirmAt([__lf.P.lon, __lf.P.lat]); });
    await x.p.waitForSelector("#imgBtn", { state: "visible", timeout: 8000 }); await x.p.click("#imgBtn");
    const r = await x.p.waitForFunction(() => { const e = document.querySelector("#shareImg"); return e && /^data:/.test(e.src) && e.naturalWidth ? [e.src.slice(0, 23), Math.round(e.src.length * 0.75 / 1024), e.naturalWidth, document.querySelector("#imgDl").download] : 0; }, null, { timeout: 10000 }).then((h) => h.jsonValue());
    check(r[0] === "data:image/jpeg;base64," && r[1] < 300 && r[2] === 1080 && /^mapelago-\d+\.jpg$/.test(r[3]), `${f}: the share picture is a JPEG under 300 KB, full size`, JSON.stringify(r));
    check(!x.p.errs.length, `${f}: no errors`, x.p.errs.join(";")); await x.ctx.close();
  }
  // plays the eight questions of the logbook on screen, right; presses "Lock in" once without sliding first, and says where that scored
  const playLog = async (p, day) => {
    const said = [];
    for (let i = 0; i < 8; i++) {
      const q = await p.evaluate((i) => ({ k: __hist.QS[i].k, r: __hist.right(i), lo: __hist.QS[i].lo }), i);
      if (q.k === "t" || q.k === "g") {
        const at = await p.evaluate(() => +document.querySelector("#slider").value); await p.click("#qnext"); const j = await p.evaluate((i) => __hist.judge(i).done, i); if (at !== q.lo || j) said.push(`No. ${day}, question ${i + 1}: starts at ${at}, ${j ? "scored" : "no score"}`);
        if (!j) { await p.evaluate((v) => { const s = document.querySelector("#slider"); s.value = v; s.dispatchEvent(new Event("input")); }, q.r.g[0]); await p.click("#qnext"); }
      } else { for (const k of [].concat(q.r.p)) await p.click(`#qbody .opt[data-k="${k}"]`); if (q.k === "o") await p.click("#qnext"); }
      await p.waitForTimeout(60); await p.click("#qnext"); await p.waitForTimeout(60);
    }
    return said;
  };
  // ---- the Logbook's first 22 days open from the Daily Voyage, on any later day (no test hook here: the hand-over is on) ----
  {
    const ctx = await b.rawContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }), p = await ctx.newPage(), errs = []; p.on("pageerror", (e) => errs.push(e.message));
    await p.clock.setFixedTime(new Date("2027-01-12T12:00:00Z")); await p.goto(U + "daily.html", { waitUntil: "load" });
    await p.click('footer a[href="history.html#past-22"]'); await p.waitForURL(/history\.html/); await p.waitForTimeout(700);
    const at = [new URL(p.url()).pathname, await p.textContent("#num")]; await p.click("#pastBtn"); await p.waitForTimeout(150);
    const list = await p.evaluate(() => [...document.querySelectorAll("#pastList a")].map((a) => a.getAttribute("href")));
    await p.click('#pastList a[href="#past-3"]'); await p.waitForTimeout(1100); const three = [new URL(p.url()).pathname, await p.textContent("#num")];
    check(/history\.html$/.test(at[0]) && /No\. 22/.test(at[1]), "daily voyage: its foot opens the Logbook's old days", at.join(" "));
    check(list.length === 22 && list[0] === "#past-22" && list[21] === "#past-1", "logbook: the list of past days holds the 22 that open there, and no day that leads away", list.length + " from " + list[0]);
    check(/history\.html$/.test(three[0]) && /No\. 3\b/.test(three[1]), "logbook: a day picked from the list opens", three.join(" "));
    await playLog(p, 3); await p.waitForSelector("#done:not([hidden])"); const end = await p.evaluate(() => [document.querySelector("#recapH").textContent, !!document.querySelector("#done .next").offsetParent, document.querySelector("#pastNote").textContent, document.querySelector("#bigScore").textContent]);
    check(end[0] === "This day's entries" && !end[1] && /^No\. 3 from the archive/.test(end[2]), "logbook: an old day's result speaks of that day, and promises no new logbook", JSON.stringify(end));
    await p.click("#moreBtn"); await p.waitForTimeout(200); await p.click("#practiceDone"); await p.waitForTimeout(1100); const back = [new URL(p.url()).pathname, await p.textContent("#num").catch(() => ""), await p.textContent("#bigScore").catch(() => "")];
    check(/history\.html$/.test(back[0]) && /No\. 3\b/.test(back[1]) && back[2] === end[3], "logbook: practice leads back to the day it was opened from, result and all", back.join(" "));
    await p.click("#todayLink"); await p.waitForURL(/daily\.html/, { timeout: 5000 }).catch(() => {}); check(/daily\.html/.test(p.url()) && !errs.length, "logbook: the way back leads to today's Daily Voyage", p.url() + " " + errs.join(";")); await ctx.close();
  }
  // ---- the old Logbook's slider starts where "Lock in" earns nothing: it used to start in the middle, which was the answer now and then ----
  {
    const window = {}; new Function("window", fs.readFileSync(path.join(__dirname, "..", "history-data.js"), "utf8"))(window); const D = window.MX_HIST, near = []; let n = 0;
    for (let d = 1; d <= 22; d++) for (const it of D.D[d - 1]) if (it[0] === "t" || it[0] === "g") { n++; const off = it[0] === "t" ? D.F[it[1]][0] - it[2] : Math.abs(D.F[it[1]][0] - D.F[it[2]][0]); if (off <= 5) near.push(`No. ${d}: ${off}`); }
    check(n === 55 && !near.length, "logbook: on the 22 days that still open, the slider's left end is never close enough to score", n + " " + near.join());
    const x = await page(b, U + "history.html#past-9", { wait: 500, clock: new Date("2027-01-12T12:00:00Z") }), said = [];
    said.push(...(await playLog(x.p, 9))); // the days where the old start scored: a gap of 47 years, and 1949 in a range whose middle is 1950
    await x.p.goto(U + "history.html?a=1#past-22", { waitUntil: "domcontentloaded" }); await x.p.waitForFunction(() => window.__hist && __hist.day === 22); said.push(...(await playLog(x.p, 22)));
    const tries = await x.p.evaluate(() => { let near = 0, n = 0; for (let i = 0; i < 4000; i++) { const q = __hist.practiceItem(); if (q && q[0] === "t") { n++; if (__hist.D.F[q[1]][0] - q[2] <= 5) near++; } } return [n, near]; });
    check(!said.length && !x.p.errs.length, "logbook: \"Lock in\" pressed without sliding never scores", said.concat(x.p.errs).join("; ")); check(tries[0] > 200 && !tries[1], "logbook: nor in practice", tries.join()); await x.ctx.close();
  }
  // ---- Bahrain and Micronesia's main island have a finer line (tools/outlines.js), and no other line of the map has moved ----
  {
    const cut = (f) => { const s = fs.readFileSync(path.join(__dirname, "..", f), "utf8"); return JSON.parse(s.slice(s.indexOf("{"), s.lastIndexOf("}") + 1)); }, fp = (v) => require("crypto").createHash("sha256").update(JSON.stringify(v)).digest("hex").slice(0, 16);
    for (const [f, rest] of [["world.js", "7c105a139847d5e4"], ["world-lite.js", "67f4a2e3fba62822"]]) {
      const T = cut(f), pts = [1770, 66].map((k) => T.arcs[k].length), others = fp([T.objects, T.transform, T.arcs.filter((_, k) => k !== 1770 && k !== 66)]);
      check(pts.every((k) => k >= 45), `${f}: Bahrain and Micronesia's main island have a finer outline`, pts.join()); check(others === rest, `${f}: no other line of the map has changed`, others);
    }
    const x = await page(b, U + "country.html#day-181", { wait: 900 }); await x.p.waitForFunction(() => window.__lf && window.__WORLD);
    const r = await x.p.evaluate(async () => { const far = __lf.far().filter((c) => /^(Bahrain|Micronesia)$/.test(c[0])); for (let i = 0; i < 5 && !document.querySelector("svg.sil"); i++) { __lf.confirmAt([((__lf.P.lon + 200) % 360) - 180, 0]); await new Promise((r) => setTimeout(r, 500)); } const s = document.querySelector("svg.sil path"); return [__lf.P.city, s ? (s.getAttribute("d").match(/[ML]/g) || []).length : 0, far]; });
    check(r[0] === "Micronesia" && r[1] >= 40 && r[1] < 60, "mystery country: No. 181's shape clue is the finer island, alone", JSON.stringify(r)); check(new Set(r[2].map((c) => c[0])).size === 2 && r[2].every((c) => c[1] >= 0 && c[1] < 25), "mystery country: Bahrain and Micronesia still sit on their own shapes", JSON.stringify(r[2].slice(0, 4))); await x.ctx.close();
  }
  // ---- Crossings: every name on the map can be read. Up to 0.15.90 two of them lay on top of each other on one finish in four ----
  {
    const days = [57, 63, 72, 76, 92, 96, 104], ask = (p, k) => p.goto(U + `crossings.html?n=${k}#day-${k}`, { waitUntil: "domcontentloaded" }).then(() => p.waitForFunction(() => window.__cross && document.querySelector("#map svg text")));
    // two wrong guesses beside the route, then the shortest way; half: only as far as the first right one
    const play = (p, half, own) => p.evaluate(([half, own]) => { const X = __cross, P = X.P(), G = X.G(), all = X.C.map((_, i) => i), way = []; let x = P.from; while (X.dist[x][P.to] > 1) { x = all.find((j) => X.dist[x][j] === 1 && X.dist[j][P.to] === X.dist[x][P.to] - 1); way.push(x); } const side = all.filter((j) => j !== P.from && j !== P.to && X.dist[P.from][j] + X.dist[j][P.to] > P.par && way.some((r) => X.dist[r][j] === 1)); if (!G.steps.length) (own ? own.map((cc) => X.C.findIndex((c) => c[0] === cc)).concat(way[0]) : [side[0], side[side.length >> 1], way[0]]).forEach((j) => X.guess(j)); if (!half) way.slice(1).forEach((j) => X.guess(j)); }, [half, own]);
    // At the end the standard look inks the route over the map (0.15.92, finish.js): every country of the route is named, and so is every
    // other guess whose land is in the picture. A name may lie on no other name and on no numbered stop.
    const look = (p) => p.evaluate(() => {
      document.dispatchEvent(new Event("pointerdown")); // the finished picture, not its first moment
      const b = document.querySelector("#map").getBoundingClientRect(), way = document.querySelector("#map .way"), S = "#map " + (way ? ".way " : ""), names = [...document.querySelectorAll(S + ".lbs text")], bad = [];
      const t = names.concat([...document.querySelectorAll("#map .way [data-k=stop]")]).map((e) => [e.textContent, e.getBoundingClientRect()]);
      t.forEach(([n, r], i) => { if (r.left < b.left - 1 || r.right > b.right + 1 || r.top < b.top - 1 || r.bottom > b.bottom + 1) bad.push(n + " cut off"); for (let j = 0; j < i && j < names.length; j++) { const c = t[j][1]; if (Math.min(r.right, c.right) - Math.max(r.left, c.left) > 3 && Math.min(r.bottom, c.bottom) - Math.max(r.top, c.top) > Math.min(r.height, c.height) * 0.35) bad.push(t[j][0] + " on " + n); } });
      if (!way) { const due = __cross.G().steps.length + 2 + (__cross.P().shut >= 0 ? 1 : 0); /* the closed country is named too, from No. 59 */ if (names.length !== due) bad.push(names.length + " names for " + due + " countries"); return bad; }
      const road = [...way.querySelectorAll("path[id^=way]")].map((e) => e.getAttribute("d")), was = way.querySelectorAll(".was").length; if (names.length - was !== road.length) bad.push(names.length - was + " names for a route of " + road.length);
      const seen = [...document.querySelectorAll('#map svg:not(.way) path[fill="#8C6B30"]')].filter((e) => { if (road.includes(e.getAttribute("d"))) return false; const m = e.getScreenCTM().inverse(); let hit = 0; for (let y = b.top + 2; y < b.bottom - 1; y += 2) for (let x = b.left + 2; x < b.right - 1; x += 2) if (e.isPointInFill(new DOMPoint(x, y).matrixTransform(m)) && ++hit > 2) return true; return false; }).length;
      if (was < seen) bad.push(was + " of " + seen + " other guesses named"); return bad;
    });
    const bad = [], errs = [];
    await Promise.all([[320, 568], [375, 667], [390, 844], [1280, 800]].map(async ([w, h]) => { const x = await page(b, U + "crossings.html#day-55", { ctx: { viewport: { width: w, height: h }, isMobile: w < 700, hasTouch: w < 700 }, wait: 300 });
      for (const k of days) { await ask(x.p, k); for (const half of [true, false]) { if (!half) await x.p.waitForFunction(() => window.MXFinish); await play(x.p, half, k === 104 && ["LI", "EE", "IT"]); /* three at the edge of the map: no room for Italy near Italy */ await x.p.waitForTimeout(80); const r = await look(x.p); if (r.length) bad.push(`${w}x${h} No. ${k}${half ? " halfway" : ""}: ${r.join(", ")}`); } } errs.push(...x.p.errs); await x.ctx.close(); }));
    check(!bad.length && !errs.length, "crossings: no name on the map is covered or cut off, halfway or at the end", bad.concat(errs).join("; "));
    // the map's own font can arrive after the first names are drawn
    const y = await b.newContext({ viewport: { width: 375, height: 667 }, hasTouch: true, isMobile: true, serviceWorkers: "block" }), p = await y.newPage(); let late = 0; await y.route(/overpass/, async (r) => { late++; await new Promise((z) => setTimeout(z, 900)); r.continue().catch(() => {}); });
    await ask(p, 63); await play(p, false); await p.waitForFunction(() => document.fonts.check("800 20px Overpass"), null, { timeout: 8000 }); await p.waitForTimeout(250); const r = await look(p); check(late && !r.length, "crossings: nor when the map's font arrives late", late + " " + r.join(", ")); await y.close();
  }
  // ---- Crossings: the finish fits a small phone, down to the line about today, on the days with the longest routes too. 0.15.90's taller map
  // pushed that line off the screen on one day in five, and tests/screen.js plays only the day it is run on ----
  {
    const over = [], one = async (n) => { const x = await page(b, U + "crossings.html", { ctx: { viewport: { width: 375, height: 667 } }, clock: new Date(Date.UTC(2026, 10, 13 + n, 12)), wait: 300 }); await x.p.waitForFunction(() => window.__cross && document.querySelector("#map svg"));
      await x.p.evaluate(() => { const X = __cross, P = X.P(); for (let i = 0, k = 0; k < 4; i++) if (i !== P.from && i !== P.to) { X.guess(i); k++; } for (let i = 0; i < 12 && !X.G().over; i++) X.hint(); }); await x.p.waitForSelector("#done .mx-daily", { timeout: 6000 }).catch(() => {}); await x.p.waitForTimeout(400);
      const low = await x.p.evaluate(() => Math.max(...["#doneTitle", "#done .score", "#shareBtn", "#done a.act", "#done .mx-daily"].map((q) => { const e = [...document.querySelectorAll(q)].find((e) => e.getClientRects().length); return e ? Math.round(e.getBoundingClientRect().bottom + scrollY) : 9999; }))); if (low > 667 || x.p.errs.length) over.push(`No. ${n}: ${low} ${x.p.errs.join(";")}`); await x.ctx.close(); };
    for (const l of [[42, 43, 46, 51], [55, 88, 99, 124]]) await Promise.all(l.map(one));
    check(!over.length, "crossings: on a small phone the finish fits on one screen, on the days with the longest routes too", over.join("; "));
  }
};
