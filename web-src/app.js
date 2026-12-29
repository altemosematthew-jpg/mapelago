// Mapelago's app layer: the first script on every page inside the iPhone and iPad app.
// 1. Saves: the app keeps its own copy, because a phone may clear a web page's storage.
// 2. Past days: ?past=12 plays puzzle No. 12 as it was, saved apart, so it never touches the streak.
// 3. The phone's own sharing, clipboard and taps.
// 4. Mapelago Plus: one purchase; the App Store decides, this file only asks.
// Without the app around it (a plain browser) the games still work; buying and reminders just aren't there.
(function () {
  "use strict";
  var W = window, D = document, RealDate = Date, EPOCH = RealDate.UTC(2026, 10, 14); // No. 1 is 14 November 2026
  var H = W.webkit && W.webkit.messageHandlers && W.webkit.messageHandlers.mx;
  var LS = null; try { LS = W.localStorage; } catch (e) { /* storage switched off */ }
  var SP = Storage.prototype, rawGet = SP.getItem, rawSet = SP.setItem, rawDel = SP.removeItem;
  var FREE_DAYS = 3, ALIVE = "mxapp:alive";
  var DAILY = ["daily.html", "crossings.html", "ballast.html", "fathoms.html", "city.html", "country.html"];

  // what the app knew when this page started: { plus, price, version, reminder: { on, h, m } }
  var cfg = W.__MXN || {};
  if (!H && !W.__MXN && LS && /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) { try { cfg = JSON.parse(rawGet.call(LS, "mxapp:test")) || {}; } catch (e) { cfg = {}; } } // the tests' stand-in for the app

  function ask(m) { try { return H ? Promise.resolve(H.postMessage(m)) : Promise.reject(new Error("no app")); } catch (e) { return Promise.reject(e); } }
  function tell(m) { ask(m).catch(function () { }); }

  // ---------- 1. saves ----------
  if (LS && H && rawGet.call(LS, ALIVE) === null) {
    var kept = null; try { kept = W.prompt("mxapp:restore"); } catch (e) { /* nothing to bring back */ }
    if (kept) { try { var old = JSON.parse(kept); Object.keys(old).forEach(function (k) { if (rawGet.call(LS, k) === null) rawSet.call(LS, k, old[k]); }); } catch (e) { /* a damaged copy is left alone */ } }
    try { rawSet.call(LS, ALIVE, "1"); } catch (e) { }
  }
  var dirty = false, timer = 0;
  function snapshot() { var o = {}; for (var i = 0; i < LS.length; i++) { var k = LS.key(i); if (/^(dailycity:|arch:|mxschool|mxapp:)/.test(k) && k !== ALIVE && k !== "mxapp:test") o[k] = rawGet.call(LS, k); } return JSON.stringify(o); }
  function flush() { if (!dirty || !LS) return; dirty = false; clearTimeout(timer); tell({ t: "save", d: snapshot() }); }
  function touched() { if (!H) return; dirty = true; clearTimeout(timer); timer = setTimeout(flush, 800); }
  D.addEventListener("visibilitychange", function () { if (D.hidden) flush(); });
  W.addEventListener("pagehide", flush);

  // ---------- 2. past days ----------
  function today() { var d = new RealDate(); return Math.round((RealDate.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - EPOCH) / 864e5) + 1; }
  function dateOf(n) { return new RealDate(2026, 10, 13 + n); }
  function canOpen(n) { return n >= 1 && n < today() && (!!cfg.plus || n >= today() - FREE_DAYS); }
  var page = location.pathname.split("/").pop() || "index.html", asked = /[?&]past=(\d+)/.exec(location.search), past = 0;
  if (asked && DAILY.indexOf(page) >= 0) {
    if (canOpen(+asked[1])) past = +asked[1];
    else if (+asked[1] >= 1 && +asked[1] < today()) location.replace("plus.html?from=past");
  }
  // On a past day the page's clock runs on that date, at the present time of day, so every game deals that day's puzzle by itself.
  if (past) {
    var then = new RealDate(); then.setDate(then.getDate() - (today() - past));
    var shift = then.getTime() - RealDate.now();
    var Then = function () {
      if (!(this instanceof Then)) return new RealDate(RealDate.now() + shift).toString();
      return arguments.length ? new (Function.prototype.bind.apply(RealDate, [null].concat([].slice.call(arguments))))() : new RealDate(RealDate.now() + shift);
    };
    Then.prototype = RealDate.prototype; Then.now = function () { return RealDate.now() + shift; }; Then.UTC = RealDate.UTC; Then.parse = RealDate.parse;
    W.Date = Then;
  }
  // Settings are shared; everything else a game saves on a past day goes under its own name.
  var SHARED = { "dailycity:sound": 1, "dailycity:look": 1, "dailycity:coach": 1, "dailycity:mode": 1, "dailycity:country:mode": 1, "dailycity:freezeSeen": 1 };
  function named(k) { return past && k.indexOf("dailycity:") === 0 && !SHARED[k] ? "arch:" + k : k; }
  // The first past day of a game: what the player has already learned (tutorials seen) comes along, results don't.
  function seed(k) {
    var v = rawGet.call(LS, k); if (v === null) return null;
    try {
      var o = JSON.parse(v); if (!o || typeof o !== "object" || Array.isArray(o)) return null;
      if ("results" in o) o.results = {}; if ("games" in o) o.games = {}; if ("game" in o) o.game = null; delete o.run; delete o.captain;
      return JSON.stringify(o);
    } catch (e) { return null; }
  }
  SP.getItem = function (k) {
    if (this !== LS) return rawGet.call(this, k);
    var n = named(String(k)), v = rawGet.call(LS, n);
    if (v === null && n !== String(k)) { v = seed(String(k)); if (v !== null) { try { rawSet.call(LS, n, v); } catch (e) { } } }
    return v;
  };
  SP.setItem = function (k, v) { if (this !== LS) return rawSet.call(this, k, v); rawSet.call(LS, named(String(k)), v); touched(); if (!past) finished(String(k)); };
  SP.removeItem = function (k) { if (this !== LS) return rawDel.call(this, k); rawDel.call(LS, named(String(k))); touched(); };

  // the App Store's own "enjoying it?" sheet: after a finished daily game, on the third day someone plays, once per version
  function finished(k) {
    if (!H || !/^dailycity:(v2|country:v1|dailyvoyage:v1|crossings:v1|ballast:v1|fathoms:v1)$/.test(k)) return;
    try {
      var r = (JSON.parse(rawGet.call(LS, k)) || {}).results || {}, t = today(); if (!r[t]) return;
      var days = JSON.parse(rawGet.call(LS, "mxapp:days") || "[]"); if (days.indexOf(t) >= 0) return;
      days.push(t); rawSet.call(LS, "mxapp:days", JSON.stringify(days.slice(-40)));
      if (days.length >= 3 && rawGet.call(LS, "mxapp:rated") !== cfg.version) { rawSet.call(LS, "mxapp:rated", String(cfg.version)); setTimeout(function () { tell({ t: "review" }); }, 2600); }
    } catch (e) { /* never in the way of a game */ }
  }

  // ---------- 3. the phone's own sharing, clipboard and taps ----------
  function set(o, k, v) { try { Object.defineProperty(o, k, { value: v, configurable: true, writable: true }); } catch (e) { try { o[k] = v; } catch (x) { } } }
  if (H) {
    set(navigator, "canShare", function () { return true; });
    set(navigator, "share", function (d) {
      d = d || {}; var fs = [].slice.call(d.files || []);
      return Promise.all(fs.map(function (f) { return new Promise(function (ok, no) { var r = new FileReader(); r.onload = function () { ok({ name: f.name || "mapelago.png", data: String(r.result).split(",")[1] }); }; r.onerror = no; r.readAsDataURL(f); }); }))
        .then(function (files) { return ask({ t: "share", text: d.text || "", url: d.url || "", files: files }); });
    });
    set(navigator, "clipboard", { writeText: function (t) { return ask({ t: "copy", text: String(t) }); } });
    set(navigator, "vibrate", function (p) { var n = [].concat(p); tell({ t: "tap", k: n.length > 3 ? "win" : n.length > 1 ? "miss" : n[0] > 8 ? "hit" : "tick" }); return true; });
  }

  // ---------- 4. Plus ----------
  function changed() { D.documentElement.classList.toggle("mxa-plus", !!cfg.plus); try { W.dispatchEvent(new CustomEvent("mxapp")); } catch (e) { } }
  W.MXApp = {
    inApp: !!H, past: past, freeDays: FREE_DAYS, today: today, dateOf: dateOf, canOpen: canOpen, games: DAILY, ask: ask, tell: tell, flush: flush,
    get plus() { return !!cfg.plus; }, get price() { return cfg.price || ""; }, get version() { return cfg.version || ""; }, get reminder() { return cfg.reminder || { on: false, h: 9, m: 0 }; },
    buy: function () { return ask({ t: "buy" }).then(function (r) { if (r && r.plus) W.MXApp._set({ plus: true }); return r || {}; }); },
    restore: function () { return ask({ t: "restore" }).then(function (r) { W.MXApp._set({ plus: !!(r && r.plus) }); return r || {}; }); },
    remind: function (on, h, m) { return ask({ t: "remind", on: !!on, h: h, m: m }).then(function (r) { if (r) W.MXApp._set({ reminder: { on: !!r.on, h: r.h, m: r.m } }); return r || {}; }); },
    _set: function (o) { Object.keys(o || {}).forEach(function (k) { cfg[k] = o[k]; }); changed(); } // the app calls this too, when a purchase or refund arrives by itself
  };
  D.documentElement.classList.add("mxa"); if (past) D.documentElement.classList.add("mxa-past"); if (cfg.plus) D.documentElement.classList.add("mxa-plus");

  // ---------- the pages ----------
  function el(html) { var t = D.createElement("template"); t.innerHTML = html.trim(); return t.content.firstChild; }
  function school() { try { var s = JSON.parse(rawGet.call(LS, "mxschool:v1")) || {}, k = s.k || {}; return Object.keys(k).filter(function (c) { return k[c].every(function (b) { return b === null || b[0] > 0; }); }).length; } catch (e) { return 0; } }
  function home() {
    var feat = D.querySelector("nav.feat"); if (!feat || D.querySelector(".mxa-more")) return;
    var known = school(), n = (today() - 1) * DAILY.length;
    var more = el('<div class="mxa-more"><h2 class="sec">Go further</h2><nav class="feat" aria-label="Go further">' +
      '<a href="school.html"><span class="ic ink-ic" aria-hidden="true"><img src="ink/art/reckoning.svg" alt="" width="60" height="42"></span><b>Map School</b><span>Learn every country: its name, its place, its capital.</span><span class="mxa-tag">' + (known ? known + " of 194 known" : "South America is free") + "</span></a>" +
      '<a href="past.html"><span class="ic ink-ic" aria-hidden="true"><img src="ink/art/history.svg" alt="" width="60" height="42"></span><b>Past days</b><span>Every puzzle since No. 1, one day at a time.</span><span class="mxa-tag">' + n.toLocaleString("en-US") + " puzzles</span></a></nav></div>");
    var foot = D.querySelector(".app footer"); foot.parentNode.insertBefore(more, foot);
    W.addEventListener("load", function () { setTimeout(function () { var n = D.querySelector("#inkTbc"); if (n) more.parentNode.insertBefore(n, more); }, 60); }); // "5 games to play today" belongs to today's games
    D.querySelector(".top").appendChild(el('<a class="mxa-gear" href="settings.html" aria-label="Settings"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.4"/><circle cx="9" cy="17" r="2.4"/></svg></a>'));
  }
  function ribbon() {
    var app = D.querySelector(".app"), head = app && app.querySelector("header"); if (!head || D.querySelector(".mxa-ribbon")) return;
    var d = dateOf(past).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
    head.insertAdjacentElement("afterend", el('<p class="mxa-ribbon"><b>No. ' + past + "</b> · " + d + '. Past days don\'t touch your streak. <a href="past.html#' + past + '">All past days</a></p>'));
  }
  D.addEventListener("DOMContentLoaded", function () {
    if (page === "index.html") home();
    if (past) ribbon();
    // Mystery's City and Country tabs stay on the same past day
    if (past) D.addEventListener("click", function (e) { var a = e.target.closest && e.target.closest(".mx-find a[href]"); if (!a) return; e.preventDefault(); e.stopPropagation(); if (!a.hasAttribute("aria-current")) location.href = a.getAttribute("href").split("?")[0] + "?past=" + past; }, true);
  });
  W.addEventListener("pageshow", function (e) { if (e.persisted && page === "index.html") location.reload(); }); // back on the home page: the ticks are fresh
})();
