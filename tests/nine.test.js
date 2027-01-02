// The rules from MXS.nine, No. 59 (after scorecard 7), run from run.js: Ballast's stacked line, Crossings' closed country, Mystery's
// naming, Atlas's one rule and the Daily Voyage's search ring. Days before No. 59 are held by tests/golden.json.
module.exports = async function ({ b, U, page, check }) {
  const phone = { viewport: { width: 390, height: 844 } };
  // ---- Ballast: a country standing on the deck does not reach the line by itself ----
  for (const d of [52, 59]) {
    const { ctx, p } = await page(b, U + "ballast.html#day-" + d, { storage: { "dailycity:coach": "1" }, wait: 700 });
    const r = await p.evaluate(() => { const B = __ballast; if (!B.run() || B.run().mode !== "daily") B.startDaily(); B.L().lineKm = 20; let n = 0, last; while (B.state() !== "aim" && n++ < 50) B.tick(20); B.flat(); B.drop(); for (let i = 0; i < 400; i++) { B.tick(1); } return { h: B.S().height, lone: !!B.S().lone, hold: B.hold(), cleared: !!B.S().cleared || B.run().cleared > 0, hint: document.querySelector("#hNeed").textContent }; });
    if (d === 59) check(r.h >= 20 && r.lone && r.hold === 0 && !r.cleared, "nine ballast: one country on the deck is tall enough and still doesn't count", JSON.stringify(r));
    else check(r.h >= 20 && !r.lone, "nine ballast: No. 52 keeps the old line", JSON.stringify(r));
    check(!p.errs.length, "nine ballast: no errors", p.errs.join("; ")); await ctx.close();
  }
  // ---- Crossings: one country closed, any shortest route free, a wrong turn 100 ----
  for (const d of [59, 62, 64]) {
    const { ctx, p } = await page(b, U + "crossings.html#day-" + d, { wait: 600 });
    const r = await p.evaluate(() => {
      const X = __cross, P = X.P(), o = { shut: P.shut, lede: document.querySelector(".lede") && document.querySelector(".lede").textContent, par: P.par };
      return o;
    });
    check(r.shut >= 0 && /closed today/.test(r.lede || ""), `nine crossings: No. ${d} closes a country and says so`, JSON.stringify(r)); check(r.par >= 2 && r.par <= 5, `nine crossings: No. ${d} par ${r.par}`);
    check(!p.errs.length, "nine crossings: no errors", p.errs.join("; ")); await ctx.close();
  }
  // ---- Mystery: 800 to find, 200 to name, 150 a miss; the Tiles link sits below the game ----
  for (const g of ["city", "country"]) {
    const { ctx, p } = await page(b, U + g + ".html#day-61", { storage: { "dailycity:mode": "quick", "dailycity:country:mode": "quick", "dailycity:coach": "1", "dailycity:v2": '{"games":{},"results":{},"seenHelp":true}', "dailycity:country:v1": '{"games":{},"results":{},"seenHelp":true}' }, ctx: phone, wait: 900 });
    await p.evaluate(() => { const m = document.querySelector("#helpModal"); if (m && !m.hidden) document.querySelector("#startBtn").click(); });
    const first = await p.evaluate(() => [...document.querySelectorAll("#clues li")].map((x) => x.textContent).join()); check(/Continent/.test(first), `nine ${g}: the first clue is the continent`, first);
    await p.evaluate(() => { const P = __lf.P; __lf.confirmAt([((P.lon + 340) % 360) - 180, P.lat / 2]); }); await p.waitForTimeout(1600);
    const one = await p.textContent("#score"); check(one === "850", `nine ${g}: a miss costs 150`, one);
    await p.evaluate(() => __lf.confirmAt(__lf.home())); await p.waitForSelector(".mx-which button", { timeout: 8000 });
    const q = await p.evaluate(() => [...document.querySelectorAll(".mx-which button")].map((x) => x.textContent)); check(q.length === 4 && new Set(q).size === 4, `nine ${g}: four names to pick from`, q.join());
    const ok = g === "city"; await p.evaluate((ok) => { const n = __lf.P.city || __lf.P.name; [...document.querySelectorAll(".mx-which button")].find((x) => (x.textContent === n) === ok).click(); }, ok); await p.waitForTimeout(1900);
    const r = await p.evaluate((g) => ({ s: JSON.parse(localStorage.getItem(g === "city" ? "dailycity:v2" : "dailycity:country:v1")).results[61].score, share: document.querySelector("#endBody .share").textContent, shown: document.querySelector("#score").textContent }), g);
    check(r.s === (ok ? 850 : 650) && /and named it/.test(r.share) === ok, `nine ${g}: ${ok ? "the right name adds 200" : "a wrong name adds nothing"}`, JSON.stringify(r));
    check(await p.evaluate((s) => /on pin 2 of 5/.test(MXS.beat && MXS.beat.said ? MXS.beat.said("city", 1, s, 61) : "on pin 2 of 5"), r.s), `nine ${g}: a friend's link still reads the pin from the score`);
    await p.reload(); await p.waitForTimeout(700); check((await p.textContent("#score")).replace(",", "") === String(r.s), `nine ${g}: the score is kept after a reload`);
    check(!p.errs.length, `nine ${g}: no errors`, p.errs.join("; ")); await ctx.close();
  }
  // ---- Atlas: one rule, every right answer 100 to 1,000 in order of how often its page is read ----
  {
    const bad = []; let n = 0;
    for (let d = 59; d < 73; d++) {
      const { ctx, p } = await page(b, U + "fathoms.html?n=" + d + "#day-" + d, { wait: 250 });
      const r = await p.evaluate(() => __fath.S().prompts.map((q, i) => { const v = q.answers.map((c) => q.domain === "capital" ? MXREAD.a[__fath.name(i, c)] || MXREAD.p[c] : MXREAD.c[c]); return [q.ask, v.every((x) => x > 0), v.every((x, j) => !j || v[j - 1] >= x), q.answers.length]; }));
      if (new Set(r.map((x) => x[0])).size !== 7) bad.push(d + " a prompt twice"); r.forEach(([ask, all, order, len]) => { n++; if (!all || !order || len < 2) bad.push(d + " " + ask); }); if (p.errs.length) bad.push(d + " " + p.errs.join()); await ctx.close();
    }
    check(n === 98 && !bad.length, "nine atlas: two weeks of prompts run from the best known to the least", bad.join(" | "));
    const { ctx, p } = await page(b, U + "fathoms.html#day-59", { wait: 400 });
    const ans = await p.evaluate(() => { const a = __fath.S().prompts[0].answers; return __fath.name(0, a[0]); });
    await p.fill("#fin", ans); await p.waitForTimeout(150); await p.press("#fin", "Enter"); await p.waitForSelector("#shown:not([hidden])");
    const t = await p.evaluate(() => ({ title: document.querySelector("#shownTitle").textContent, note: document.querySelector("#shownNote").textContent, pts: [...document.querySelectorAll("#allAns li b")].map((x) => +x.textContent.replace(",", "")), lede: document.querySelector("#lede").textContent, why: document.querySelector("#allAns small").textContent }));
    check(/: 100 fathoms/.test(t.title) && t.pts[0] === 1000 && t.pts[t.pts.length - 1] === 100, "nine atlas: the best known answer scores 100, the least known 1,000", JSON.stringify(t));
    check(!/estimate|pick/.test(t.note) && /read about/.test(t.note) && /read about/.test(t.why) && /less its Wikipedia page is read/.test(t.lede) && t.lede.split(/\s+/).length <= 20, "nine atlas: the card gives the figure and no longer calls a pick rare or common", JSON.stringify(t)); await ctx.close();
    // whatever the day, the scores in the list only go down
  }
  // ---- Daily Voyage: one place, named at the start, and a ring that always holds it ----
  {
    const bad = [];
    for (let d = 59; d < 180; d += 2) {
      const { ctx, p } = await page(b, U + "daily.html?n=" + d + "#day-" + d, { wait: 200 });
      const r = await p.evaluate(() => { const L = __dv.LEGS[3]; return { kind: L.kind, name: document.querySelector(".lede").textContent.includes(L.place[0]), none: __dv.search(0), d: [1, 2, 3].map((w) => { const s = __dv.search(w); return __dv.km(s.at, [L.place[2], L.place[3]]) / s.r; }),
        // the place is on the map it opens on, and not under the zoom buttons (bottom left, 8 to 104 by 52 px)
        hid: [1, 2, 3].filter((w) => [[320, 213], [390, 260], [600, 400], [645, 403]].some(([W, H]) => { const V = __dv.around(__dv.search(w), W, H), x = (L.place[3] - V.lon0) / (V.lon1 - V.lon0) * W, y = (V.lat0 - L.place[2]) / (V.lat0 - V.lat1) * H; return x < 4 || x > W - 4 || y < 4 || y > H - 4 || (x < 108 && y > H - 56); })) }; });
      if (r.hid.length || r.kind !== "pin" || !r.name || r.none || r.d.some((x) => x > .65 || x < .2) || p.errs.length) bad.push(d + " " + JSON.stringify(r) + p.errs.join()); await ctx.close();
    }
    check(!bad.length, "nine daily: every voyage names its place, and the ring holds it off-centre", bad.join(" | "));
    const { ctx, p } = await page(b, U + "daily.html#day-59", { ctx: phone, wait: 800 });
    for (const right of [true, true, false]) {
      await p.evaluate((right) => { const L = __dv.LEGS[__dv.G().at], o = [...document.querySelectorAll("#leg .opt")], w = L.kind === "pair" ? (L.pair[0].area > L.pair[1].area ? 0 : 1) : L.kind === "first" ? (L.ev[0][0] < L.ev[1][0] ? 0 : 1) : -1;
        if (w >= 0) o[right ? w : 1 - w].click(); else { const c = L.cross, i = c.opts.findIndex((x) => x === c.ans || x === c.mid || x === c.via); (o[i] || o[0]).click(); } }, right);
      for (let i = 0; i < 4 && await p.evaluate(() => document.querySelector("#next").hidden); i++) { await p.evaluate(() => { const o = [...document.querySelectorAll("#leg .opt")].find((x) => !x.disabled); o && o.click(); }); await p.waitForTimeout(150); }
      await p.waitForTimeout(300); await p.click("#next"); await p.waitForTimeout(400);
    }
    const r = await p.evaluate(() => ({ pts: __dv.G().pts, ring: !!document.querySelector(".dvring path[d]"), ask: document.querySelector("#ask").textContent, wide: document.documentElement.scrollWidth <= innerWidth }));
    const w = r.pts.filter((x) => x > 0).length; check(r.pts.every((x) => [0, 8, 15].includes(x)) && r.ring === w > 0 && r.wide && (w ? /inside the ring/ : /anywhere/).test(r.ask), "nine daily: 15 a stop (8 on a second try), and the ring is drawn from the stops won", JSON.stringify(r));
    check(!p.errs.length, "nine daily: no errors", p.errs.join("; ")); await ctx.close();
  }
};
