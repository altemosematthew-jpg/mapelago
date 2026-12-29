// Tests the app's web side in a phone-sized browser, with a stand-in for the iPhone around it.
//   npm i playwright && npx playwright install chromium
//   node web-tests/run.mjs [folder of the website, for its record of every day's puzzle]
import http from "node:http"; import fs from "node:fs"; import path from "node:path"; import crypto from "node:crypto"; import { createRequire } from "node:module"; import { fileURLToPath } from "node:url";
const here = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.join(here, "../Web"), SITE = process.argv[2];
const need = createRequire(process.env.PLAYWRIGHT_AT ? path.join(process.env.PLAYWRIGHT_AT, "x.js") : import.meta.url), { chromium } = need("playwright");
const T = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".woff2": "font/woff2" };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split("?")[0]); if (p.endsWith("/")) p += "index.html"; const f = path.join(ROOT, p); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end("not found"); } r.writeHead(200, { "Content-Type": T[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(r); });
await new Promise((ok) => srv.listen(0, "127.0.0.1", ok)); const U = `http://localhost:${srv.address().port}/`;
let bad = 0, n = 0; const check = (ok, what, more) => { n++; if (!ok) bad++; console.log((ok ? "ok   " : "FAIL ") + what + (ok || more === undefined ? "" : "  " + String(typeof more === "string" ? more : JSON.stringify(more)).slice(0, 700))); };

// the iPhone's half of the conversation, as Sources/GameController.swift holds it
const PHONE = (o) => {
  const st = JSON.parse(sessionStorage.__phone || "null") || Object.assign({ plus: false, price: "$6.99", version: "1.0", reminder: { on: false, h: 9, m: 0 }, saved: null, log: [], next: {} }, o); const keep = () => { sessionStorage.__phone = JSON.stringify(st); }; keep();
  window.__phone = st; window.__MXN = { plus: st.plus, price: st.price, version: st.version, reminder: st.reminder };
  window.webkit = { messageHandlers: { mx: { postMessage: async (m) => {
    st.log.push(m.t); if (m.t === "save") st.saved = m.d; if (m.t === "share" || m.t === "copy" || m.t === "tap") st.last = m; let r = true;
    if (m.t === "buy") { r = st.next.buy || { plus: true }; if (r.plus) st.plus = true; } if (m.t === "restore") { r = st.next.restore || { plus: st.plus }; st.plus = !!r.plus; }
    if (m.t === "remind") { r = st.next.remind || { on: m.on, h: m.h, m: m.m }; st.reminder = { on: !!r.on, h: m.h, m: m.m }; } keep(); return r; } } } };
  const pr = window.prompt; window.prompt = (t) => (t === "mxapp:restore" ? (st.log.push("restore?"), st.saved) : pr(t));
};
const b = await chromium.launch(), CTX = { viewport: { width: 390, height: 763 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, timezoneId: "America/Chicago" };
async function open(url, o = {}) {
  const ctx = o.ctx || await b.newContext({ ...CTX, ...(o.size ? { viewport: o.size } : {}) }), p = await ctx.newPage(); p.errs = [];
  if (!o.ctx) { if (o.plain) await ctx.addInitScript((s) => localStorage.setItem("mxapp:test", s), JSON.stringify(o.plain)); else await ctx.addInitScript(PHONE, o.phone || {}); if (o.store) await ctx.addInitScript((s) => { if (!sessionStorage.__st) { sessionStorage.__st = 1; for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); } }, o.store); }
  p.on("pageerror", (e) => p.errs.push(String(e))); p.on("response", (r) => { if (r.status() >= 400) p.errs.push(r.status() + " " + r.url()); }); p.on("request", (r) => { if (!r.url().startsWith(U) && !/^(data|blob):/.test(r.url())) p.errs.push("outside: " + r.url()); });
  if (o.at) await p.clock.setFixedTime(new Date(o.at)); await p.goto(U + url); await p.waitForTimeout(o.wait || 700); return { p, ctx };
}
const TODAY = (() => { const d = new Date(new Date().toLocaleString("en-US", { timeZone: "America/Chicago" })); return Math.round((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(2026, 10, 14)) / 864e5) + 1; })();
const GAMES = ["daily.html", "crossings.html", "ballast.html", "fathoms.html", "city.html", "country.html"];

// 1. every page: no errors, nothing fetched from outside, nothing wider than the screen, on the smallest iPhone and on an iPad
for (const size of [{ width: 375, height: 647 }, { width: 430, height: 839 }, { width: 1024, height: 1310 }]) for (const u of ["", ...GAMES, "games/", "how-to-play/", "about/", "privacy/", "school.html", "past.html", "plus.html", "settings.html", "daily.html?past=" + (TODAY - 1), "ballast.html?past=" + (TODAY - 2)]) {
  const { p, ctx } = await open(u, { size }); const v = await p.evaluate(() => ({ wide: document.documentElement.scrollWidth - innerWidth, len: document.body.innerText.length, web: [...document.querySelectorAll('a[href*="teachers"],a[href*="hints.html"],a[href^="history.html"],.mx-ver')].filter((e) => e.offsetParent).length }));
  if (p.errs.length || v.wide > 0 || v.len < 60 || v.web) check(false, `${size.width}: ${u || "home"}`, { errs: p.errs, ...v }); await ctx.close();
}
check(!bad, "every page opens cleanly at three sizes, with nothing from outside and no website-only links");

// 2. past days: the same puzzle the website dealt that day, saved apart, and the streak left alone
if (SITE) {
  const golden = JSON.parse(fs.readFileSync(path.join(SITE, "tests/golden.json"), "utf8")), src = fs.readFileSync(path.join(SITE, "tests/run.js"), "utf8"), at = src.indexOf("const PUZZLE = {");
  const PUZZLE = new Function("return " + src.slice(at + "const PUZZLE = ".length, src.indexOf("\n};", at) + 2))(), HOOK = { city: "__lf", country: "__lf", fathoms: "__fath", crossings: "__cross", daily: "__dv", ballast: "__ballast" };
  const fp = (v) => crypto.createHash("sha256").update(JSON.stringify(v)).digest("hex").slice(0, 16), wrong = []; let days = 0;
  const ctx = await b.newContext(CTX); await ctx.addInitScript(PHONE, { plus: true });
  for (const [g, file] of [["daily", "daily.html"], ["crossings", "crossings.html"], ["ballast", "ballast.html"], ["fathoms", "fathoms.html"], ["city", "city.html"], ["country", "country.html"]]) for (let d = 1; d < TODAY; d++) {
    const p = await ctx.newPage(); await p.goto(`${U}${file}?past=${d}`, { waitUntil: "domcontentloaded" }); await p.waitForFunction((h) => window[h], HOOK[g], { timeout: 15000 }); if (g === "ballast") await p.evaluate((d) => history.replaceState(null, "", "#day-" + d), d);
    const v = fp(await p.evaluate(PUZZLE[g])); days++; if (golden[g][d] && v !== golden[g][d]) wrong.push(g + " " + d); await p.close();
  }
  await ctx.close(); check(!wrong.length && days === 6 * (TODAY - 1), `past days: all ${days} puzzles match the website's own record`, wrong);
}
{
  const { p, ctx } = await open(`daily.html?past=${TODAY - 1}`, { store: { "dailycity:dailyvoyage:v1": JSON.stringify({ results: { [TODAY - 3]: { score: 70, pts: [20, 20, 20, 10] } } }), "dailycity:sound": "off" } });
  await p.evaluate(() => { for (let i = 0; i < 4; i++) { const g = __dv.G(); } });
  const s = await p.evaluate(() => { __dv.save().results[__dv.N] = { score: 88, pts: [25, 25, 25, 13] }; localStorage.setItem("dailycity:dailyvoyage:v1", JSON.stringify(__dv.save())); return { main: Object.keys(JSON.parse(Object.entries(localStorage).find(([k]) => k === "dailycity:dailyvoyage:v1")[1]).results), arch: Object.keys(JSON.parse(localStorage["arch:dailycity:dailyvoyage:v1"]).results), num: document.querySelector("#num").textContent, rib: document.querySelector(".mxa-ribbon").textContent, today: [...document.querySelectorAll(".mx-today,.mx-site")].filter((e) => e.offsetParent).length, sound: localStorage.getItem("dailycity:sound") }; });
  check(s.main.join() === String(TODAY - 3) && s.arch.join() === String(TODAY - 1), "a past day's result is saved apart, and never copies old results along", s);
  check(s.num.startsWith(`No. ${TODAY - 1} `) && s.rib.includes(`No. ${TODAY - 1}`) && !s.today && s.sound === "off", "a past day says which day it is, shows no streaks, and keeps the player's settings", s);
  await p.reload(); await p.waitForTimeout(700); check(await p.evaluate(() => !document.querySelector("#done").hidden && document.querySelector("#big").textContent === "88"), "a past day opened again shows its result");
  await p.goto(U + "past.html"); await p.waitForTimeout(400); const c = await p.evaluate(() => [document.querySelector("#sub").textContent, document.querySelector("#games a.done span").textContent, document.querySelectorAll(".pd-day").length, document.querySelectorAll(".pd-day.locked").length]);
  check(c[0].startsWith("2 of ") && c[1].includes("88 of 100") && c[2] === TODAY - 1 && c[3] === TODAY - 4, "the calendar counts what was played and locks all but the last three days", c);
  await p.tap(".pd-day.locked"); await p.waitForTimeout(500); check(/plus\.html\?from=past/.test(p.url()), "a locked day opens the Plus page");
  await p.goto(U + "city.html?past=" + (TODAY - 1)); await p.waitForTimeout(900); await p.tap('.mx-find a[href="country.html"]'); await p.waitForTimeout(900); check(p.url().endsWith("country.html?past=" + (TODAY - 1)), "Mystery's Country tab stays on the same past day", p.url()); check(!p.errs.length, "no errors on past days", p.errs); await ctx.close();
}
for (const q of ["0", String(TODAY), String(TODAY + 5), "9999"]) { const { p, ctx } = await open("daily.html?past=" + q, { phone: { plus: true } }); check(await p.evaluate((t) => MXApp.past === 0 && __dv.N === t, TODAY), `past=${q} is not a past day: today's puzzle opens`); await ctx.close(); }

// 3. Plus: price, buying, asking a parent, failing, restoring
{
  const { p, ctx } = await open("school.html"); check(await p.evaluate(() => document.querySelectorAll(".ms-reg.locked").length) === 17, "without Plus, Map School opens one region of 18");
  await p.tap('[data-r="weu"]'); await p.waitForTimeout(500); check(/plus\.html\?from=school/.test(p.url()) && await p.innerText("#buy") === "Get Plus for $6.99", "a locked region leads to Plus, with the App Store's price", await p.innerText("#buy"));
  await p.evaluate(() => { __phone.next.buy = { plus: false, cancelled: true }; }); await p.tap("#buy"); await p.waitForTimeout(200); check(await p.innerText("#msg") === "" && await p.innerText("#buy") === "Get Plus for $6.99", "a cancelled purchase leaves everything as it was");
  await p.evaluate(() => { __phone.next.buy = { plus: false, pending: true }; }); await p.tap("#buy"); await p.waitForTimeout(200); check(/Waiting for approval/.test(await p.innerText("#msg")), "Ask to Buy says it is waiting");
  await p.evaluate(() => { __phone.next.buy = { plus: false, error: "The purchase didn't go through. Nothing was charged." }; }); await p.tap("#buy"); await p.waitForTimeout(200); check(/Nothing was charged/.test(await p.innerText("#msg")), "a failed purchase says nothing was charged");
  await p.evaluate(() => { __phone.next.restore = { plus: false }; }); await p.tap("#restore"); await p.waitForTimeout(200); check(/No purchase was found/.test(await p.innerText("#msg")), "Restore says when there is nothing to restore");
  await p.evaluate(() => { __phone.next = {}; }); await p.tap("#buy"); await p.waitForTimeout(200); check(/yours/.test(await p.innerText("#msg")) && await p.innerText("#buy") === "Open Map School", "a purchase opens Plus at once"); await p.tap("#buy"); await p.waitForTimeout(500);
  check(/school\.html$/.test(p.url()) && await p.evaluate(() => document.querySelectorAll(".ms-reg.locked").length) === 0, "and every region is open"); await p.evaluate(() => MXApp._set({ plus: false })); check(await p.evaluate(() => document.querySelectorAll(".ms-reg.locked").length) === 17, "a refund closes them again"); check(!p.errs.length, "no errors while buying", p.errs); await ctx.close();
}
{ const { p, ctx } = await open("plus.html", { phone: { price: "" } }); check(await p.evaluate(() => document.querySelector("#buy").disabled) && /isn't answering/.test(await p.innerText("#buy")), "with no price from the App Store the button can't be pressed"); await p.evaluate(() => MXApp._set({ price: "$6.99" })); check(await p.innerText("#buy") === "Get Plus for $6.99", "and it wakes up when the price arrives"); await ctx.close(); }

// 4. the app keeps the saves, and brings them back to a cleared page
{
  const { p, ctx } = await open("school.html"); await p.evaluate(() => { localStorage.setItem("mxschool:v1", '{"v":1,"k":{"BR":[[1,1],[1,1],[1,1]]},"n":1}'); localStorage.setItem("dailycity:v2", '{"results":{}}'); }); await p.waitForTimeout(1100);
  const saved = await p.evaluate(() => JSON.parse(__phone.saved)); check(saved["dailycity:v2"] && saved["mxschool:v1"] && !("mxapp:alive" in saved), "every save goes to the app within a second", Object.keys(saved));
  await p.evaluate(() => { localStorage.clear(); }); await p.reload(); await p.waitForTimeout(600); check(/1 of 194/.test(await p.innerText("#count")), "a cleared page gets its saves back", await p.innerText("#count")); await ctx.close();
}

// 5. Map School's rules
{
  const { p, ctx } = await open("school.html", { phone: { plus: true } }), D = (cc) => p.evaluate((cc) => __ms.S().k[cc], cc);
  const q = (cc, i, r) => p.evaluate(([cc, i, r]) => __ms.set({ cc, i, r: __ms.R.find((x) => x.id === r) }), [cc, i, r]), right = (cc) => p.tap(`#opts button[data-cc=${cc}]`), wrong = (cc) => p.evaluate((cc) => [...document.querySelectorAll("#opts button")].find((b) => b.dataset.cc !== cc).click(), cc);
  await q("PE", 0, "sam"); await right("PE"); check((await D("PE"))[0].join() === "1," + (TODAY + 1), "a first right answer comes back tomorrow", await D("PE"));
  await q("PE", 0, "sam"); await right("PE"); check((await D("PE"))[0].join() === "1," + (TODAY + 1), "answering again before it is due doesn't rush it", await D("PE"));
  for (const [box, wait] of [[2, 3], [3, 7], [4, 21], [5, 60], [5, 60]]) { await p.evaluate(([b]) => { const k = __ms.S().k.PE[0]; k[1] = MXApp.today(); }, [box]); await q("PE", 0, "sam"); await right("PE"); const d = (await D("PE"))[0]; if (d[0] !== box || d[1] !== TODAY + wait) check(false, `box ${box} waits ${wait} days`, d); }
  check(true, "then after 3, 7, 21 and 60 days");
  await q("PE", 0, "sam"); await wrong("PE"); const m = await p.evaluate(() => ({ b: __ms.S().k.PE[0], q: __ms.L().q.length, say: document.querySelector("#say").textContent })); check(m.b[0] === 0 && m.q === 2 && /^It's Peru, not /.test(m.say), "a miss starts the step over and asks it again in the same lesson", m);
  await p.evaluate(() => __ms.next()); await right("PE"); check((await D("PE"))[0].join() === "1," + (TODAY + 1), "getting it right then counts as learned, due tomorrow", await D("PE"));
  await q("CO", 1, "sam"); await p.waitForTimeout(80); const tap = async (x, y) => { const r = await p.evaluate(() => { const r = document.querySelector("#msMap").getBoundingClientRect(); return [r.left, r.top]; }), z = await p.evaluate(([x, y]) => __ms.map().xy(x, y), [x, y]); await p.touchscreen.tap(r[0] + z[0], r[1] + z[1]); return p.innerText("#say"); };
  check(/open water/i.test(await tap(-40, -45)) && !(await p.evaluate(() => __ms.L().done)), "a tap on the sea costs nothing"); check(/French Guiana/i.test(await tap(-53.1, 4)) && !(await p.evaluate(() => __ms.L().done)), "nor does French Guiana, which is France"); check(/outside South America/i.test(await tap(-80.3, 8.4)), "nor a country outside the region");
  check(/That's Venezuela/i.test(await tap(-66, 7)) && await p.evaluate(() => __ms.L().marks[0] === 0), "a wrong country is a miss, and it is named", await p.innerText("#say"));
  await q("CO", 1, "sam"); const v0 = await p.evaluate(() => __ms.map().v.sx); await p.tap("#zin"); await p.tap("#zin"); check(await p.evaluate((v) => __ms.map().v.sx / v > 2.5, v0), "the map zooms");
  const drag = await p.evaluate(() => { const c = document.querySelector("#msMap"), r = c.getBoundingClientRect(), f = (t, x, y) => c.dispatchEvent(new PointerEvent(t, { pointerId: 7, clientX: r.left + x, clientY: r.top + y, bubbles: true })), a = __ms.map().v.x; f("pointerdown", 150, 150); f("pointermove", 120, 150); f("pointermove", 80, 150); f("pointerup", 80, 150); return [__ms.map().v.x - a, __ms.L().done]; }); check(drag[0] > 0 && !drag[1], "dragging moves the map and never answers", drag);
  check(await p.evaluate(() => __ms.decode().filter((s) => s.cc).length === 194 && !__ms.R.some((r) => r.cc.includes("IL") && __ms.C.IL.c)), "all 194 have a place on the map, and no disputed capital is asked"); check(!p.errs.length, "no errors in Map School", p.errs); await ctx.close();
}
{ // review: only what is due, at most 15, oldest first
  const k = {}; "AR BO BR CL CO EC GY PY PE SR UY VE".split(" ").forEach((c, i) => { k[c] = [[1, TODAY - (i % 4)], [2, TODAY], [1, TODAY + 2]]; }); const { p, ctx } = await open("school.html", { store: { "mxschool:v1": JSON.stringify({ v: 1, k, n: 4 }) } });
  check(await p.innerText("#go") === "Review 24 steps due today" && /12 of 194/.test(await p.innerText("#count")), "the front page offers what is due", await p.innerText("#go")); await p.tap("#go"); check(await p.evaluate(() => __ms.L().q.length === 15 && __ms.L().q.every((q) => q.i !== 2)), "a review asks at most 15, and nothing that isn't due"); await ctx.close();
}

// 6. sharing, copying, taps, reminders, the rating sheet
{
  const { p, ctx } = await open("settings.html"); await p.tap("label:has(#rem)"); await p.waitForTimeout(150); check(await p.evaluate(() => __phone.reminder.on && !document.querySelector("#remAt").hidden && document.querySelector("#time").value === "09:00"), "a reminder turns on for 9:00"); await p.evaluate(() => { __phone.next.remind = { on: false, h: 9, m: 0, denied: true }; }); await p.evaluate(() => { document.querySelector("#rem").checked = true; document.querySelector("#rem").onchange(); }); await p.waitForTimeout(150); check(/Settings app/.test(await p.innerText("#remLine")) && !(await p.isChecked("#rem")), "and says so when notifications are off");
  await p.tap("label:has(#snd)"); check(await p.evaluate(() => localStorage.getItem("dailycity:sound")) === "off", "sound switches off for every game");
  const sh = await p.evaluate(async () => { await navigator.share({ text: "hi", files: [new File([new Uint8Array([1, 2, 3])], "a.png", { type: "image/png" })] }); const a = __phone.last; await navigator.clipboard.writeText("copied"); const c = __phone.last; navigator.vibrate(5); const t = __phone.last; navigator.vibrate([30, 40, 30]); return [a.text, a.files[0], c.text, t.k, __phone.last.k]; }); check(sh[0] === "hi" && sh[1].name === "a.png" && sh[1].data === "AQID" && sh[2] === "copied" && sh[3] === "tick" && sh[4] === "miss", "sharing, copying and taps go through the phone", sh); await ctx.close();
}
{ const { p, ctx } = await open("daily.html", { store: { "mxapp:days": JSON.stringify([TODAY - 2, TODAY - 1]) } }); await p.evaluate(() => { const s = __dv.save(); s.results[__dv.N] = { score: 90, pts: [25, 25, 25, 15] }; localStorage.setItem("dailycity:dailyvoyage:v1", JSON.stringify(s)); localStorage.setItem("dailycity:dailyvoyage:v1", JSON.stringify(s)); }); await p.waitForTimeout(3000); check(await p.evaluate(() => __phone.log.filter((t) => t === "review").length) === 1, "the App Store's rating sheet is asked for once, on the third day played"); await ctx.close(); }
{ const { p, ctx } = await open("", { plain: { plus: false, price: "" } }); check(await p.evaluate(() => !MXApp.inApp && document.querySelectorAll(".mxa-more a").length === 2 && !!document.querySelector(".mxa-gear")), "the home page offers Map School, Past days and Settings"); await ctx.close(); }

{ // a streak moves from the website (or an old phone) with its save code
  const from = await open("daily.html", { store: { "dailycity:dailyvoyage:v1": JSON.stringify({ results: { [TODAY - 1]: { score: 77, pts: [20, 20, 20, 17] }, [TODAY - 2]: { score: 61, pts: [15, 15, 15, 16] } } }) } });
  await from.p.evaluate(() => [...document.querySelectorAll("button")].find((b) => /Your streaks/.test(b.textContent)).click()); await from.p.waitForSelector("#mxCopy", { state: "visible" }); await from.p.tap("#mxCopy"); await from.p.waitForTimeout(400); const code = await from.p.evaluate(() => (__phone.last && __phone.last.t === "copy" ? __phone.last.text : "")); await from.ctx.close();
  const to = await open("daily.html"); await to.p.evaluate(() => [...document.querySelectorAll("button")].find((b) => /Your streaks/.test(b.textContent)).click()); await to.p.waitForSelector(".mxs textarea", { state: "visible" }); await to.p.fill(".mxs textarea", code); await to.p.evaluate(() => [...document.querySelectorAll(".mxs .btns button")].filter((b) => b.id !== "mxCopy").pop().click()); await to.p.waitForTimeout(700);
  const got = await to.p.evaluate((t) => { const r = (JSON.parse(localStorage.getItem("dailycity:dailyvoyage:v1") || "{}").results || {}); return r[t - 1] && r[t - 1].score; }, TODAY); check(code.length > 20 && got === 77, "a streak moves in with its save code", { code: code.slice(0, 40), got }); await to.ctx.close();
}

await b.close(); srv.close(); console.log(bad ? `\n${bad} of ${n} failed` : `\nall ${n} passed`); process.exit(bad ? 1 : 0);
