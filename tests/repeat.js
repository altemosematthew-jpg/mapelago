// Standard 13, never the same twice: builds every game's schedule for the next 365 days and reports
//   - anything that appears twice in one day
//   - anything that comes back within the 365 days
// and prints the pool table (how many different items a year uses, and the first day something returns).
// Run: node tests/repeat.js [firstDay] [days]   (exit 1 if a game listed in MUST repeats)
process.env.TZ = "UTC"; // the tests count days in UTC, whatever the machine's own timezone (set before the browser starts)
const { chromium } = require("playwright"); const start = require("./server.js");
const FIRST = +process.argv[2] || 20, DAYS = +process.argv[3] || 365;
// how each game's content for one day is read: an array of keys (one per question, pair, place, route or piece set)
// since: the days before `from` count as asked already, so nothing from them may come back within the days measured
// near: a place asked in one way (a pin) may not be asked in the other (the marked city) for that many days
const GAMES = [
  { id: "city", name: "Mystery city", page: "city.html", unit: "city", hook: "__lf", key: () => [__lf.P.city + ", " + __lf.P.country] },
  { id: "country", name: "Mystery country", page: "country.html", unit: "country", gap: 90, why: "193 countries: one full cycle, then a reshuffle that holds the last 95 back", hook: "__lf", key: () => [__lf.P.city] },
  { id: "bigger", name: "Bigger? (cities and countries)", page: "bigger.html", unit: "pair", hook: "__big", key: () => __big.S().pairs.map((p) => p.map((c) => c.name + "," + (c.country || "")).sort().join(" | ")) },
  { id: "fathoms", name: "Fathoms", page: "fathoms.html", unit: "prompt", gap: 20, why: "329 prompts at seven a day last 47 days; from No. 45 to No. 600 the soonest return is 23 days", hook: "__fath", key: () => __fath.S().prompts.map((q) => q.ask) },
  { id: "stamps", name: "Stamps", page: "stamps.html", unit: "question", gap: 30, why: "six wedges, two questions each, from pools of 100 to 200", hook: "__stamp", key: () => { const q = __stamp.S().q, out = []; Object.keys(q).forEach((c) => q[c].forEach((x) => out.push(x.ask + " [" + x.options[x.answer] + (/Which of these|Three of these|largest|smallest/.test(x.ask) ? "; " + x.options.slice().sort().join(", ") : "") + "]"))); return out; } },
  { id: "history", name: "Logbook", page: "history.html", unit: "question", hook: "__hist", key: () => __hist.QS.map((q) => q.k === "m" ? "m:" + q.q : q.k + ":" + q.f.slice().sort((a, c) => a - c).join(",")) },
  { id: "crossings", name: "Crossings", page: "crossings.html", unit: "route", hook: "__cross", inPage: (n) => { const d = __cross.daily(n); return [[__cross.name(d.from), __cross.name(d.to)].sort().join(" | ")]; } },
  { id: "reckoning", name: "Dead Reckoning", page: "dead-reckoning.html", unit: "place", gap: 75, why: "its smallest pool (the hardest places) has 83", hook: "__dr", inPage: (n) => __dr.daily(n).map((i) => __dr.P[i].name + ", " + __dr.P[i].country) },
  { id: "daily", name: "Daily Voyage", page: "daily.html", unit: "stop", from: 45, since: 1, near: 45, why: "from No. 45 its stops come from a plan (daily-plan.js); before that they were drawn at random, and the plan keeps those away for a year too", hook: "__dv", key: () => __dv.LEGS.map((l) => l.kind + ": " + (l.kind === "pin" ? l.place[0] + ", " + l.place[1] : l.kind === "pair" ? l.pair.map((c) => c.name).sort().join(" | ") : l.kind === "cross" ? [l.cross.a.cc, l.cross.b.cc].sort().join("-") : l.kind === "mark" ? l.at[0] : l.kind === "deep" ? l.ask : l.ev.map((x) => x[1]).sort().join(" | "))) },
  { id: "ballast", name: "Ballast", page: "ballast.html", unit: "piece set", hook: "__ballast", inPage: (n) => [1, 2, 3, 4, 5, 6, 7, 8].map((l) => __ballast.daily(n, l).list.slice().sort().join("")) },
];
// games that must never repeat (within a year, or within their stated gap where the pool is smaller than a year)
const MUST = (process.env.MUST || "city,country,bigger,fathoms,stamps,history,crossings,reckoning,ballast,daily").split(",").filter(Boolean);
(async () => {
  const srv = await start(), b = require("./stay.js")(await chromium.launch()), only = process.env.ONLY, rows = [];
  for (const g of GAMES) { if (only && g.id !== only) continue; const from = Math.max(FIRST, g.from || 0), pre = g.since ? from - g.since : 0; // pre: how many days before count as asked
    const days = [];
    if (g.inPage) { const p = await (await b.newContext()).newPage(); await p.route(/analytics|woff/, (r) => r.abort()); await p.goto(srv.url + g.page); await p.waitForFunction((h) => !!window[h], g.hook, { timeout: 20000 }); for (let d = 0; d < DAYS; d++) days.push(await p.evaluate(g.inPage, from + d)); await p.context().close(); }
    else { const W = 4, ctxs = []; for (let w = 0; w < W; w++) { const p = await (await b.newContext()).newPage(); await p.route(/analytics|woff|world(-lite)?\.js/, (r) => r.abort()); ctxs.push(p); }
      await Promise.all(ctxs.map(async (p, w) => { for (let d = w - pre; d < DAYS; d += W) { await p.goto(srv.url + g.page + "?d=" + (d + pre) + "#day-" + (from + d), { waitUntil: "domcontentloaded" }); await p.waitForFunction((h) => !!window[h], g.hook, { timeout: 20000 }); days[d + pre] = await p.evaluate(g.key); } }));
      for (const p of ctxs) await p.context().close(); }
    const seen = new Map(), last = new Map(); let sameDay = 0, back = 0, firstBack = null; const ex = [];
    const plain = (k) => k.normalize("NFD").replace(/[\u0300-\u036f]/g, ""); // São Paulo and Sao Paulo are one place
    const before = days.splice(0, pre); before.forEach((keys, i) => keys.forEach((k) => last.set(plain(k), i - pre)));
    days.forEach((keys, d) => { const today = new Set(); keys.map(plain).forEach((k) => { if (today.has(k)) { sameDay++; if (ex.length < 3) ex.push("twice on No. " + (from + d) + ": " + k); } else if (last.has(k) && d - last.get(k) < Math.min(g.gap || 1e9, DAYS)) { back++; if (firstBack === null) firstBack = d; if (ex.length < 3) ex.push("No. " + (from + last.get(k)) + " and No. " + (from + d) + ": " + k); } today.add(k); }); today.forEach((k) => { if (!seen.has(k)) seen.set(k, d); last.set(k, d); }); });
    if (g.near) { const was = new Map(); before.concat(days).forEach((keys, i) => keys.forEach((k) => { const m = /^(pin|mark): ([^,]+)/.exec(plain(k)), d = i - pre; if (!m) return; const [kind, at] = was.get(m[2]) || []; if (kind && kind !== m[1] && d >= 0 && d - at < g.near) { back++; if (firstBack === null) firstBack = d; ex.push(m[2] + ": " + kind + " on No. " + (from + at) + ", " + m[1] + " on No. " + (from + d)); } was.set(m[2], [m[1], d]); })); }
    const per = days.reduce((s, k) => s + k.length, 0) / DAYS;
    rows.push({ g, per, used: seen.size, sameDay, back, firstBack, ex });
    console.log(`${g.name}: ${per.toFixed(1)} ${g.unit}s a day, ${seen.size} different in ${DAYS} days, ${sameDay} twice in a day, ${back} came back` + (g.gap ? ` within ${g.gap} days (${g.why})` : "") + (firstBack !== null ? ` (first on day ${firstBack + 1})` : "") + (ex.length ? "\n    " + ex.join("\n    ").slice(0, 500) : ""));
  }
  await b.close(); srv.close();
  const bad = rows.filter((r) => MUST.includes(r.g.id) && (r.sameDay || r.back)).length;
  console.log(`\n${rows.filter((r) => !r.sameDay && !r.back).length} of ${rows.length} games never repeat in ${DAYS} days` + (bad ? `; ${bad} regressions` : "")); process.exit(bad ? 1 : 0);
})();
