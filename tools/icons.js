#!/usr/bin/env node
// The app icon (redrawn in 0.15.93). The one drawing is favicon.svg; this bakes the pictures that phones and app stores ask for:
//   icon-180.png (iPhone home screen), icon-512.png and icon-1024.png. There is no "maskable" picture for Android's round icons, on purpose:
//   review/plan.md, 0.15.93, says why.
// Every address of them ends in ?i= and a number. Browsers and installed apps keep an icon until its address changes, so after a change
// to the drawing give it the next number; it is not the release number, or an installed app would report a new icon at every release:
//   node tools/icons.js 3      (needs Playwright, as the tests do, and Python's Pillow, which halves the files; without a number the
//                               addresses stay as they are)
const fs = require("fs"), path = require("path"), { execFileSync } = require("child_process"), ROOT = path.join(__dirname, ".."), at = (f) => path.join(ROOT, f);
const { chromium } = require(require.resolve("playwright", { paths: [at("tests"), "/opt/npm-tools"] }));
const svg = fs.readFileSync(at("favicon.svg"), "utf8");
(async () => {
  const b = await chromium.launch();
  for (const [file, size] of [["icon-180.png", 180], ["icon-512.png", 512], ["icon-1024.png", 1024]]) {
    const p = await b.newPage({ viewport: { width: size, height: size } });
    await p.setContent(`<style>*{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>` + svg);
    await p.screenshot({ path: at(file) }); await p.close();
    execFileSync("python3", ["-c", "import sys; from PIL import Image; f = sys.argv[1]; Image.open(f).convert('RGB').save(f, optimize=True)", at(file)]); // full colour: with 256 the lamp light has rings
    console.log(file, Math.round(fs.statSync(at(file)).size / 1024) + " KB");
  }
  await b.close();
  const n = process.argv[2]; if (!n) return;
  const files = execFileSync("git", ["ls-files", "*.html", "*.js", "*.webmanifest"], { cwd: ROOT, encoding: "utf8" }).trim().split("\n").filter((f) => !/^(review|tests)\/|^tools\/icons\.js$/.test(f)); let done = 0;
  files.forEach((f) => { const old = fs.readFileSync(at(f), "utf8"), now = old.replace(/((?:favicon\.svg|icon-\d+\.png)(?:\?i=\d+)?)(?=["'])/g, (x) => x.split("?")[0] + "?i=" + n); if (now !== old) { fs.writeFileSync(at(f), now); done++; } });
  console.log("addresses with ?i=" + n + " in " + done + " files");
})();
