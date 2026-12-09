// one-off: refresh golden.json fingerprints for days >= 28 of the games whose rules change at No. 28; Nos. 1-27 must match
const { chromium } = require("playwright"); const fs = require("fs"), path = require("path"); const start = require("./server.js");
const GOLDEN = path.join(__dirname, "golden.json"), gold = JSON.parse(fs.readFileSync(GOLDEN, "utf8"));
const GAMES = { city: "city.html", country: "country.html", bigger: "bigger-city.html", biggercountry: "bigger-country.html", fathoms: "fathoms.html", stamps: "stamps.html", crossings: "crossings.html" };
const DAYS = [...Array(30).keys()].map((i) => i + 1).concat([60, 100, 200, 365]);
const PUZZLE = { city: () => __lf.P.city, country: () => __lf.P.city, bigger: () => __big.S().pairs.map((p) => p.map((x) => x.name).join(" | ")), biggercountry: () => __big.S().pairs.map((p) => p.map((x) => x.name).join(" | ")),
  fathoms: () => __fath.S().prompts.map((p) => p.ask + " = " + p.answers.join(",")), stamps: () => Object.entries(__stamp.S().q).map(([k, qs]) => k + ": " + qs.map((q) => q.ask + " = " + q.options[q.answer]).join(" / ")),
  crossings: () => { const P = __cross.P(); return __cross.name(P.from) + " > " + __cross.name(P.to) + " par " + P.par; } };
const ALLOW = new Set((process.env.ALLOW || "country,fathoms,crossings").split(","));
(async () => { const srv = await start(), U = srv.url, b = require("./stay.js")(await chromium.launch()); const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }); const p = await ctx.newPage();
  const fp = (v) => require("crypto").createHash("sha256").update(JSON.stringify(v)).digest("hex").slice(0, 16); const bad = [], changed = [];
  for (const [g, file] of Object.entries(GAMES)) for (const d of DAYS) {
    await p.goto(`${U}${file}?t=${d}#day-${d}`, { waitUntil: "domcontentloaded" });
    await p.waitForFunction((g) => (g === "city" || g === "country" ? window.__lf : g.startsWith("bigger") ? window.__big : window[{ fathoms: "__fath", stamps: "__stamp", crossings: "__cross" }[g]]), g);
    const v = fp(await p.evaluate(PUZZLE[g])); if (v === gold[g][d]) continue;
    if (d >= 28 && ALLOW.has(g)) { gold[g][d] = v; changed.push(g + ":" + d); } else bad.push(g + ":" + d); }
  console.log("changed", changed.join(" ")); console.log("unexpected", bad.join(" ") || "none");
  if (!bad.length && process.argv.includes("--write")) { fs.writeFileSync(GOLDEN, JSON.stringify(gold, null, 1)); console.log("golden.json written"); }
  await b.close(); srv.close(); })();
