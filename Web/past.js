// Past days: a calendar of every puzzle since No. 1. Pick a day, then a game. The last few days are open to everyone.
(function () {
  "use strict";
  var A = window.MXApp, $ = function (s) { return document.querySelector(s); }, T = A.today();
  var G = [["daily.html", "Daily Voyage", "dailycity:dailyvoyage:v1", function (r) { return r.score + " of 100"; }], ["crossings.html", "Crossings", "dailycity:crossings:v1", score], ["ballast.html", "Ballast", "dailycity:ballast:v1", score],
    ["fathoms.html", "Atlas", "dailycity:fathoms:v1", score], ["city.html", "Mystery city", "dailycity:v2", score], ["country.html", "Mystery country", "dailycity:country:v1", score]];
  function score(r) { var n = r && (r.score !== undefined ? r.score : r.total); return typeof n === "number" ? n.toLocaleString("en-US") : "Played"; }
  function results(k) { try { return (JSON.parse(localStorage.getItem(k)) || {}).results || {}; } catch (e) { return {}; } }
  // a day counts as played whether it was played on its own day or since
  var mine = G.map(function (g) { return [results(g[2]), results("arch:" + g[2])]; });
  function got(i, n) { return mine[i][0][n] || mine[i][1][n] || null; }
  function done(n) { return G.filter(function (g, i) { return got(i, n); }).length; }
  var sel = Math.max(1, Math.min(T - 1, +location.hash.slice(1) || T - 1));
  function pick(n) {
    if (!A.canOpen(n)) { location.href = "plus.html?from=past"; return; }
    sel = n; try { history.replaceState(null, "", "#" + n); } catch (e) { }
    [].forEach.call(document.querySelectorAll(".pd-day"), function (b) { var on = +b.dataset.n === n; b.classList.toggle("sel", on); b.setAttribute("aria-pressed", on ? "true" : "false"); }); panel();
  }
  function panel() {
    $("#dayH").textContent = "No. " + sel + ": " + A.dateOf(sel).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" }); $("#games").innerHTML = "";
    G.forEach(function (g, i) { var r = got(i, sel), a = document.createElement("a"), b = document.createElement("b"), s = document.createElement("span"); a.href = g[0] + "?past=" + sel; b.textContent = g[1]; var t = ""; try { t = r ? "\u2713 " + g[3](r) : "Play"; } catch (e) { t = "\u2713 Played"; } s.textContent = t; if (r) a.className = "done"; a.appendChild(b); a.appendChild(s); $("#games").appendChild(a); });
  }
  function calendar() {
    var box = $("#months"), at = null, grid = null; box.innerHTML = "";
    var first = A.dateOf(1), last = A.dateOf(T - 1), m = new Date(last.getFullYear(), last.getMonth(), 1);
    while (m >= new Date(first.getFullYear(), first.getMonth(), 1)) { // newest month first
      at = document.createElement("section"); at.className = "pd-month"; var h = document.createElement("h2"); h.className = "sec"; h.textContent = m.toLocaleDateString("en-US", { month: "long", year: "numeric" }); at.appendChild(h);
      grid = document.createElement("div"); grid.className = "pd-grid"; "SMTWTFS".split("").forEach(function (d) { var s = document.createElement("span"); s.className = "h"; s.setAttribute("aria-hidden", "true"); s.textContent = d; grid.appendChild(s); });
      for (var b = 0; b < m.getDay(); b++) grid.appendChild(document.createElement("span"));
      var days = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
      for (var d = 1; d <= days; d++) {
        var n = Math.round((Date.UTC(m.getFullYear(), m.getMonth(), d) - Date.UTC(2026, 10, 13)) / 864e5); if (n < 1 || n >= T) { grid.appendChild(document.createElement("span")); continue; }
        var c = document.createElement("button"), k = done(n); c.type = "button"; c.className = "pd-day" + (A.canOpen(n) ? "" : " locked"); c.dataset.n = n; c.textContent = d;
        c.setAttribute("aria-label", A.dateOf(n).toLocaleDateString("en-US", { month: "long", day: "numeric" }) + ", " + (A.canOpen(n) ? k + " of 6 played" : "with Plus")); c.onclick = function () { pick(+this.dataset.n); };
        if (k) { var bar = document.createElement("i"), u = document.createElement("u"); u.style.width = Math.round(100 * k / G.length) + "%"; bar.appendChild(u); c.appendChild(bar); }
        grid.appendChild(c);
      }
      at.appendChild(grid); box.appendChild(at); m = new Date(m.getFullYear(), m.getMonth() - 1, 1);
    }
    var total = (T - 1) * G.length, played = 0; for (var x = 1; x < T; x++) played += done(x);
    $("#sub").textContent = played.toLocaleString("en-US") + " of " + total.toLocaleString("en-US") + " puzzles played"; $("#note").textContent = A.plus ? "Past days don't change your streak." : "The last " + A.freeDays + " days are free. Mapelago Plus opens the rest.";
  }
  function draw() { calendar(); if (A.canOpen(sel)) pick(sel); else pick(T - 1); }
  if (T < 2) { $("#panel").hidden = true; $("#sub").textContent = "The first one is ready tomorrow"; } else draw();
  window.addEventListener("mxapp", draw);
})();
