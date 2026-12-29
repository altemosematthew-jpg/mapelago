// iPhone check (0.15.69, after an iPhone tab crash on Crossings): every game in WebKit, Playwright's Safari engine, as an
// iPhone 13 and an iPhone SE at 3x. Each page loads fresh and must stay up with no script errors, inside a memory budget
// that iOS keeps (canvas backing at most 4.2 million pixels each and 8 million in all, map path data under 450 KB, and no
// hatch texture on a 3x screen; every visible canvas at least as large as it shows). Crossings is played through and its Share image opened; every game draws its share card.
// Run: node tests/iphone.js   (needs Playwright's WebKit: npx playwright install webkit && npx playwright install-deps webkit)
process.env.TZ = "UTC"; // the tests count days in UTC, whatever the machine's own timezone (set before the browser starts)
const { webkit, devices } = require("playwright"); const start = require("./server.js");
const DAY = 20;
const PAGES = [
  ["daily", "daily.html"], ["city", "city.html"], ["country", "country.html"], ["bigger", "bigger.html"], ["fathoms", "fathoms.html"],
  ["stamps", "stamps.html"], ["crossings", "crossings.html"], ["history", "history.html"], ["reckoning", "dead-reckoning.html"],
  ["ballast", "ballast.html"], ["home", "index.html"]
];
const CARD = "Mapelago Daily Voyage No. 20 \u{1F422} 78 of 100\n⚓\u{1F9ED}⚓\u{1F30A}\nPin ⚓ · Bigger \u{1F9ED} · Crossing ⚓ · Logbook \u{1F30A}\nFour stops, one voyage. mapelago.com/daily.html";
(async () => {
  const srv = await start(), b = require("./stay.js")(await webkit.launch(), { stall: 120 }); let bad = 0; const rows = [];
  for (const dev of ["iPhone 13", "iPhone SE"]) {
    for (const [id, f] of PAGES) {
      const ctx = await b.newContext(Object.assign({}, devices[dev], { deviceScaleFactor: 3 }));
      await ctx.addInitScript(() => { try { localStorage.setItem("dailycity:ballast:v1", '{"tut":1}'); } catch (e) {} });
      const p = await ctx.newPage(), errs = []; let crashed = false;
      p.on("pageerror", (e) => errs.push(e.message)); p.on("crash", () => { crashed = true; });
      try {
        await p.goto(srv.url + f + (f === "index.html" ? "" : "#day-" + DAY), { waitUntil: "load", timeout: 30000 });
        await p.waitForTimeout(2500);
        if (id === "crossings") {
          await p.evaluate(() => { const X = __cross, P = X.P(); let x = P.from; const r = []; while (X.dist[x][P.to] > 1) { x = X.C.map((_, i) => i).find((n) => X.dist[x][n] === 1 && X.dist[n][P.to] === X.dist[x][P.to] - 1); r.push(x); } r.forEach((i) => X.guess(i)); });
          await p.waitForTimeout(2000);
          const ib = await p.$("#imgBtn, .mx-img"); if (ib) { await ib.click(); await p.waitForTimeout(3000); }
        }
        const card = await p.evaluate(async (t) => { if (!window.MXS || !MXS.card) return 0; const c = await MXS.card(t, "daily"); return c.width * c.height; }, CARD).catch(() => -1);
        const m = await p.evaluate((id) => {
          const cv = [...document.querySelectorAll("canvas")].map((c) => c.width * c.height);
          const svgs = [...document.querySelectorAll("svg")].map((s) => [...s.querySelectorAll("path")].reduce((t, x) => t + (x.getAttribute("d") || "").length, 0));
          const blurry = [...document.querySelectorAll("canvas")].filter((c) => c.clientWidth > 100 && c.offsetParent && c.width < c.clientWidth).map((c) => (c.id || c.className || "canvas") + " " + c.width + " for " + c.clientWidth + " px");
          return { blurry, canvasMax: Math.max(0, ...cv), canvasAll: cv.reduce((a, x) => a + x, 0), pathKB: Math.round(Math.max(0, ...svgs) / 1024), hatch: !!document.querySelector("pattern[id^=inkHatch]"), nodes: document.getElementsByTagName("*").length,
            done: id === "crossings" ? !document.querySelector("#done").hidden : null };
        }, id);
        const why = [];
        if (crashed) why.push("the page crashed");
        if (errs.length) why.push("errors: " + errs.slice(0, 2).join("; "));
        if (m.canvasMax > 4.2e6) why.push("a canvas of " + (m.canvasMax / 1e6).toFixed(1) + " million pixels");
        if (m.canvasAll > 8e6) why.push("canvases of " + (m.canvasAll / 1e6).toFixed(1) + " million pixels in all");
        if (m.pathKB > 450) why.push("map path data " + m.pathKB + " KB");
        if (m.hatch) why.push("a hatch texture on a 3x screen");
        if (m.blurry.length) why.push("a canvas drawn smaller than it shows: " + m.blurry.join(", "));
        if (card <= 0) why.push("no share card");
        if (id === "crossings" && !m.done) why.push("Crossings did not finish");
        if (why.length) bad++;
        rows.push(`  ${dev.padEnd(10)} ${f.padEnd(20)} ${why.length ? "FAIL" : "pass"}  canvas ${(m.canvasAll / 1e6).toFixed(1)}M px, map ${m.pathKB} KB, ${m.nodes} nodes${why.length ? "  (" + why.join("; ") + ")" : ""}`);
      } catch (e) { bad++; rows.push(`  ${dev.padEnd(10)} ${f.padEnd(20)} FAIL  ${crashed ? "the page crashed" : e.message.split("\n")[0]}`); }
      await ctx.close();
    }
  }
  await b.close(); srv.close();
  console.log("I. iPhone (WebKit, 3x)\n" + rows.join("\n") + `\n${rows.length - bad} of ${rows.length} pass`);
  process.exit(bad ? 1 : 0);
})();
