#!/usr/bin/env node
// Draws the preview pictures that search and chat apps show for a link (1200 x 630), in the site's Ink & Lantern style:
// the game's own art from ink/art/, its name, and one line of its own words from site.js.
// Run: node tools/og.js      (needs Playwright, as the tests do)
const fs = require("fs"), path = require("path"), ROOT = path.join(__dirname, "..");
const { chromium } = require(require.resolve("playwright", { paths: [path.join(ROOT, "tests"), "/opt/npm-tools"] }));
const site = fs.readFileSync(path.join(ROOT, "site.js"), "utf8");
const about = (id) => new RegExp('id: "' + id + '"[^\\n]*? about: "([^"]+)"').exec(site)[1];
const CARDS = [ // file, art, title, line, and what stands over the title (0.15.92: every page's picture; the og-*.png files are the earlier white cards, kept for links already posted)
  ["og.jpg", "home", "Mapelago", "Free daily geography games", "mapelago.com"],
  ["og-daily.jpg", "daily", "Daily Voyage", about("daily")],
  ["og-atlas.jpg", "fathoms", "Atlas", about("fathoms")],
  ["og-crossings.jpg", "crossings", "Crossings", about("crossings")],
  ["og-ballast.jpg", "ballast", "Ballast", about("ballast")],
  ["og-city.jpg", "city", "Mystery city", about("city")],
  ["og-country.jpg", "country", "Mystery country", "Read the clue, drop a pin, get warmer with every miss."],
  ["og-bigger.jpg", "bigger", "Bigger?", about("bigger")],
  ["og-bigger-country.jpg", "bigcountry", "Bigger country?", about("bigcountry")],
  ["og-history.jpg", "history", "Logbook", about("history")],
  ["og-voyage.jpg", "voyage", "Voyage", about("voyage")],
  ["og-stamps.jpg", "stamps", "Stamps", "Spin the wheel, answer, collect six stamps."],
  ["og-dead-reckoning.jpg", "reckoning", "Dead Reckoning", about("reckoning")]
];
const font = (name, file) => `@font-face{font-family:${name};src:url(file://${ROOT}/fonts/${file}.woff2)}`;
const page = ([, art, title, line, over]) => `<!DOCTYPE html><html><head><style>${font("A", "anton-latin-400-normal")}${font("P", "patrick-hand-sc-latin-400-normal")}
body{margin:0;width:1200px;height:630px;overflow:hidden;background:radial-gradient(900px 620px at 96% 0,rgba(255,196,120,.36),rgba(255,170,90,.1) 45%,transparent 72%),#101316}
.frame{position:absolute;inset:26px;border:16px solid transparent;border-image:url(file://${ROOT}/ink/frame.svg) 12 stretch}
.art{position:absolute;left:78px;top:112px;width:560px;height:392px;transform:rotate(-1.2deg);background:#000;box-shadow:12px 12px 0 #000}.art svg{display:block;width:560px;height:392px}
.by{position:absolute;left:696px;top:104px;color:#F0B070;font:44px P}
h1{position:absolute;left:692px;top:156px;width:450px;margin:0;color:#F3EAD3;font:400 ${title.length > 12 ? 92 : title.length > 7 ? 104 : 118}px/1.08 A;text-shadow:6px 6px 0 #000}
.cap{position:absolute;left:692px;bottom:104px;width:396px;padding:14px 20px;background:#EFE6CF;color:#14110d;font:34px/1.16 P;box-shadow:8px 8px 0 #000;border:3px solid #14110d}
</style></head><body><div class="frame"></div><div class="art">${fs.readFileSync(path.join(ROOT, "ink/art", art + ".svg"), "utf8")}</div><div class="by">${over || "Mapelago"}</div><h1>${title}</h1><div class="cap">${line}</div></body></html>`;
(async () => {
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1200, height: 630 } }), f = path.join(__dirname, ".og.html");
  for (const c of CARDS) {
    fs.writeFileSync(f, page(c)); await p.goto("file://" + f); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(150);
    const fits = await p.evaluate(() => { const h = document.querySelector("h1").getBoundingClientRect(), c = document.querySelector(".cap").getBoundingClientRect(); return h.bottom <= c.top && h.right <= 1160 && document.querySelector("h1").scrollWidth <= 451; });
    if (!fits) throw new Error(c[0] + ": the title and its line overlap");
    // the soft light makes a PNG four times as big; the quality goes down in steps until the file is small enough
    for (let q = 88, n = 1e9; n > 61700 && q > 50; q -= 2) n = (await p.screenshot({ path: path.join(ROOT, c[0]), type: "jpeg", quality: q })).length;
  }
  fs.unlinkSync(f); await b.close(); console.log(CARDS.map((c) => c[0] + " " + Math.round(fs.statSync(path.join(ROOT, c[0])).size / 1024) + " KB").join(", "));
})();
