// Small things mended in 0.15.94, run from run.js: no place under the zoom buttons of the Daily Voyage's map, a phone held sideways, help
// that opens at its top, share pictures, and a few words, names and headings.
const fs = require("fs"), path = require("path"), J = JSON.stringify;
module.exports = async function ({ b, U, page, check }) {
  // the Daily Voyage at its pin, the fourth stop from MXS.steep
  const pin = { "dailycity:dailyvoyage:v1": J({ results: {}, game: { n: 52, at: 3, pts: [25, 25, 0], tries: 0 } }) }, bad = [], wide = [], side = [];
  const box = (p, l) => p.evaluate((l) => l.map((q) => { const r = document.querySelector(q).getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); }), l);
  for (const [w, h] of [[320, 568], [345, 700], [360, 640], [375, 667], [390, 844], [430, 932], [768, 1024], [1280, 800], [568, 320], [667, 331], [667, 375], [844, 390], [932, 430]]) {
    const { ctx, p } = await page(b, U + "daily.html#day-52", { ctx: { viewport: { width: w, height: h } }, storage: pin, wait: 900 }), at = w + "x" + h;
    const hid = await p.evaluate(() => { const c = document.querySelector("#pinmap").getBoundingClientRect(), z = [...document.querySelectorAll(".dvzoom button")].map((e) => e.getBoundingClientRect());
      return window.DV.P.filter((q) => q[2] > -58).filter((q) => { const x = c.left + (q[3] + 180) / 360 * c.width, y = c.top + (82 - q[2]) / 140 * c.height; return z.some((r) => x > r.left - 3 && x < r.right + 3 && y > r.top - 3 && y < r.bottom + 3); }).map((q) => q[0]); });
    if (hid.length) bad.push(at + ": " + hid.join(", ")); if (await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)) wide.push(at);
    if (w > h && h < 480) {
      const a = await box(p, [".dvmap", "#ask", "#lock"]);
      await p.evaluate(() => { const c = document.querySelector("#pinmap"), r = c.getBoundingClientRect(); c.dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: r.left + r.width * 0.3, clientY: r.top + r.height * 0.4 })); });
      await p.click("#lock"); await p.waitForTimeout(300); const c = await box(p, [".dvmap", "#say", "#next"]);
      if (![...a, ...c].every((r) => r[0] >= 0 && r[1] >= 0 && r[2] <= w && r[3] <= h && r[3] > r[1]) || a[0][2] > a[1][0]) side.push(at + " " + J([a, c]));
    }
    if (p.errs.length) wide.push(at + " " + p.errs.join(";")); await ctx.close();
  }
  check(!bad.length, "daily voyage: none of the places it can ask lies under the map's zoom buttons, on 13 screens (Nagoya, Kyoto and Osaka did on phones)", bad.join(" | "));
  check(!wide.length, "daily voyage: the pin's stop has no error and never scrolls sideways", wide.join(" | "));
  check(!side.length, "daily voyage on a phone held sideways: the map beside its question, with the button and then the answer on the same screen", side.join(" | "));

  // help that is longer than the screen starts at its first line
  const top = [];
  for (const f of ["ballast.html", "fathoms.html", "crossings.html"]) {
    const { ctx, p } = await page(b, U + f + "#day-52", { ctx: { viewport: { width: 667, height: 375 } }, storage: { "dailycity:ballast:v1": '{"tut":1}' }, wait: 900 });
    await p.click("[data-help], #helpBtn"); await p.waitForTimeout(250); const s = await p.evaluate(() => { const d = document.querySelector("dialog[open], .modal:not([hidden]) .sheet, .modal:not([hidden])"); return d && [d.scrollTop, d.scrollHeight > d.clientHeight]; });
    if (!s || s[0]) top.push(f + " " + J(s)); await ctx.close();
  }
  check(!top.length, "the rules behind the \"?\" open at their first line on a phone held sideways", top.join(" | "));

  // Ballast: a voyage has no result text, so no picture button either; the Daily has both
  {
    const { ctx, p } = await page(b, U + "ballast.html#day-52", { storage: { "dailycity:ballast:v1": '{"tut":1}' }, wait: 900 }), see = () => p.evaluate(() => ["#shareBtn", ".mx-img"].map((q) => { const e = document.querySelector(q); return !!e && !!e.offsetParent; }));
    await p.evaluate(() => document.querySelector('#chartList button[data-i="0"]').click()); await p.waitForTimeout(300); // the first voyage on the chart
    for (let i = 0; i < 3; i++) { await p.evaluate(() => __ballast.finish()); await p.waitForTimeout(1100); } // three hearts, then the result
    const over = await p.evaluate(() => !document.querySelector("#done").hidden && document.querySelector("#retryBtn").textContent), v = await see();
    await p.evaluate(() => { const B = __ballast; B.startDaily(); B.run().lives = 1; B.run().cleared = 3; B.run().lvl = 4; B.S().cleared = false; B.finish(); }); await p.waitForTimeout(500); const d = await see();
    check(/voyage/.test(over) && !v[0] && !v[1] && d[0] && d[1], "ballast: the picture button is there after the Daily and gone after a voyage, whose picture would be blank", J([over, v, d])); check(!p.errs.length, "ballast: no errors", p.errs.join(";")); await ctx.close();
  }
  // the words
  const the = ["ballast.js", "bigger.js", "daily.js"].map((f) => { const m = fs.readFileSync(path.join(__dirname, "..", f), "utf8").match(/\/\^\((?:United|Netherlands)[^/]*\)\$?\//g) || []; return [f, m.length > 0 && m.every((r) => { const x = new RegExp(r.slice(1, -1)); return !x.test("Czechia") && x.test("Netherlands") && x.test("Czech Republic"); })]; });
  check(the.every((x) => x[1]), "\"Czechia\", never \"the Czechia\"", J(the));
  {
    const { ctx, p } = await page(b, U + "fathoms.html#day-52", { wait: 700 });
    const said = await p.evaluate(async () => { const l = [], P = CanvasRenderingContext2D.prototype, f = P.fillText; P.fillText = function (t) { l.push(String(t)); return f.apply(this, arguments); }; await MXS.card("Mapelago Atlas No. 53 \u{1F422} 3,924 of 7,000\n\u{1F41F}\u{1F30A}\u{1F419}\nNavigator\nmapelago.com/fathoms.html#b-fa-53-0-3924", "fathoms"); P.fillText = f; return l; });
    check(said.includes("How deep can you go?") && !said.some((t) => /continued/.test(t)), "atlas: the share picture asks \"How deep can you go?\"", said.join("|").slice(0, 200)); await ctx.close();
  }
  // Mystery's result: the keyboard starts on Copy result (it started on a link further down)
  for (const f of ["city", "country"]) {
    const { ctx, p } = await page(b, U + f + ".html#day-52", { wait: 900 }); await p.evaluate((f) => __lf.confirmAt(f === "city" ? [__lf.P.lon, __lf.P.lat] : __lf.home()), f);
    const ok = await p.waitForFunction(() => document.activeElement && document.activeElement.id === "shareBtn", null, { timeout: 8000 }).then(() => true, () => false); check(ok, `mystery ${f}: the result opens with the keyboard on Copy result`); await ctx.close();
  }
  // headings, a link tall enough to tap, and a name clear of its neighbour
  const head = [];
  for (const f of ["daily", "crossings", "city", "country", "ballast", "fathoms"]) {
    const { ctx, p } = await page(b, U + f + ".html#day-52", { wait: 700 }), n = await p.evaluate(() => [document.querySelectorAll("h1, [role=heading][aria-level='1']").length, [...document.querySelectorAll(".mx-next a")].filter((e) => e.offsetParent).map((e) => Math.round(e.getBoundingClientRect().height))]);
    if (n[0] !== 1 || n[1].some((h) => h < 24)) head.push(f + " " + J(n)); await ctx.close();
  }
  check(!head.length, "every game's page has one main heading, and \"Next up\" is at least 24 px tall", head.join(" | "));
  {
    const { ctx, p } = await page(b, U + "dead-reckoning.html#day-10", { ctx: { viewport: { width: 320, height: 568 } }, wait: 900 });
    const g = await p.evaluate(() => { const r = document.createRange(); r.selectNodeContents(document.querySelector(".word")); return [Math.round(r.getBoundingClientRect().right), Math.round(document.querySelector(".tools button").getBoundingClientRect().left)]; });
    check(g[0] < g[1], "dead reckoning at 320 px: its name stays clear of the sound button", J(g)); await ctx.close();
  }
};
