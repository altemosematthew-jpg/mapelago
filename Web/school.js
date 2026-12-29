// Map School: learn all 194 countries, one region at a time. Each country has three steps: name it, find it, and its capital.
// A step answered right comes back after 1, 3, 7, 21 and 60 days; a step missed comes back in the same lesson and again tomorrow.
// Data: school-data.js (names, capitals, regions) and world-lite.js (shapes, Natural Earth). Saved under "mxschool:v1" on this device.
(function () {
  "use strict";
  var A = window.MXApp, C = SCHOOL.C, R = SCHOOL.R, KEY = "mxschool:v1", LEN = 10, WAIT = [1, 3, 7, 21, 60];
  var $ = function (s) { return document.querySelector(s); }, rnd = function (n) { return Math.floor(Math.random() * n); };
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = rnd(i + 1), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  var THE = /^(United|Netherlands|Philippines|Bahamas|Gambia|Maldives|Comoros|Seychelles|Central African|Dominican Republic|Solomon|Marshall|Democratic|Republic of)/;
  function the(n) { return (THE.test(n) ? "the " : "") + n; }
  function cap(t) { return t.charAt(0).toUpperCase() + t.slice(1); }

  // ---------- what the player knows: k[cc] = [name, find, capital], each [box 0-5, day it is due] ----------
  var S = (function () { try { var s = JSON.parse(localStorage.getItem(KEY)); if (s && s.k && typeof s.k === "object") return s; } catch (e) { } return { v: 1, k: {}, n: 0 }; })();
  function step(cc) { var k = S.k[cc]; if (!Array.isArray(k) || k.length !== 3) k = S.k[cc] = [[0, 0], [0, 0], C[cc].c ? [0, 0] : null]; return k; }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } }
  function known(cc) { return !!S.k[cc] && step(cc).every(function (b) { return !b || b[0] > 0; }); }
  function begun(cc) { return !!S.k[cc] && step(cc).some(function (b) { return b && b[0] > 0; }); }
  function steps(r) { var all = 0, got = 0; r.cc.forEach(function (cc) { step(cc).forEach(function (b) { if (b) { all++; if (b[0] > 0) got++; } }); }); return { all: all, got: got }; }
  function open(r) { return !!r.free || A.plus; }
  function count() { return Object.keys(C).filter(known).length; }
  function dueNow() { var t = A.today(), out = []; R.forEach(function (r) { if (open(r)) r.cc.forEach(function (cc) { if (S.k[cc]) step(cc).forEach(function (b, i) { if (b && b[0] > 0 && b[1] <= t) out.push({ cc: cc, i: i, r: r, late: t - b[1] }); }); }); }); return out.sort(function (a, b) { return b.late - a.late; }); }

  // ---------- shapes ----------
  var SHAPES = null, FOLD = { "Somaliland": 706, "N. Cyprus": 196 }; // drawn with the country the UN counts them in; Map School never asks about a border in dispute
  function decode() {
    if (SHAPES) return SHAPES;
    var W = window.__WORLD, T = W.transform, byId = {}, of = {}; Object.keys(C).forEach(function (cc) { of[C[cc].i] = cc; });
    var arcs = W.arcs.map(function (a) { var x = 0, y = 0; return a.map(function (q) { x += q[0]; y += q[1]; return [x * T.scale[0] + T.translate[0], y * T.scale[1] + T.translate[1]]; }); });
    var ring = function (ix) { var o = []; ix.forEach(function (i, n) { var a = i < 0 ? arcs[~i].slice().reverse() : arcs[i]; o = o.concat(n ? a.slice(1) : a); }); return o; };
    W.objects.countries.geometries.forEach(function (g) {
      var name = g.properties && g.properties.name, id = FOLD[name] || (g.id === undefined ? name : +g.id), polys = g.type === "Polygon" ? [g.arcs] : g.type === "MultiPolygon" ? g.arcs : [];
      if (id === 10) return; // Antarctica
      var s = byId[id] || (byId[id] = { id: id, cc: of[id] || null, name: name, polys: [] });
      polys.forEach(function (p) {
        var rs = p.map(ring), cross = rs.some(function (r) { return r.some(function (q, i) { return i && Math.abs(q[0] - r[i - 1][0]) > 180; }); });
        if (cross) rs = rs.map(function (r) { return r.map(function (q) { return [q[0] < 0 ? q[0] + 360 : q[0], q[1]]; }); });
        var b = [999, 999, -999, -999]; rs[0].forEach(function (q) { b[0] = Math.min(b[0], q[0]); b[1] = Math.min(b[1], q[1]); b[2] = Math.max(b[2], q[0]); b[3] = Math.max(b[3], q[1]); });
        s.polys.push({ r: rs, b: b });
      });
    });
    byId[798] = { id: 798, cc: "TV", name: "Tuvalu", polys: [] }; // too small for the shapes file: its ring alone marks it
    return (SHAPES = Object.keys(byId).map(function (k) { return byId[k]; }));
  }

  // ---------- one map on a canvas: draw, drag, pinch, tap ----------
  var INK = { sea: "#7E9C93", grat: "rgba(20,17,13,.16)", land: "#C9A257", off: "#A39A78", line: "#4d3c18", hit: "#A8442E", ok: "#6fae74", ink: "#14110d", cream: "#F3EAD3" };
  function MapView(cv) { this.cv = cv; this.v = null; this.paint = null; this.only = null; this.tap = null; this.label = null; this.listen(); }
  MapView.prototype.size = function () { return { w: this.cv.clientWidth || 340, h: this.cv.clientHeight || 340 }; };
  // the whole box in view, as large as it goes; k squeezes longitudes the way they shrink away from the equator
  MapView.prototype.fit = function (b, flat) {
    var z = this.size();
    if (flat) this.v = { x: b[0], y: b[3], sx: z.w / (b[2] - b[0]), sy: z.h / (b[3] - b[1]) };
    else { var k = Math.cos((b[1] + b[3]) / 2 * Math.PI / 180), s = Math.min(z.w / ((b[2] - b[0]) * k), z.h / (b[3] - b[1])); this.v = { sx: s * k, sy: s }; this.v.x = (b[0] + b[2]) / 2 - z.w / 2 / this.v.sx; this.v.y = (b[1] + b[3]) / 2 + z.h / 2 / this.v.sy; }
    this.min = this.v.sy; this.home = b; this.draw();
  };
  MapView.prototype.xy = function (lon, lat) { return [(lon - this.v.x) * this.v.sx, (this.v.y - lat) * this.v.sy]; };
  MapView.prototype.zoom = function (f, px, py) {
    var v = this.v, z = this.size(); if (px === undefined) { px = z.w / 2; py = z.h / 2; }
    f = Math.max(this.min * 0.8 / v.sy, Math.min(this.min * 14 / v.sy, f)); var lon = v.x + px / v.sx, lat = v.y - py / v.sy;
    v.sx *= f; v.sy *= f; v.x = lon - px / v.sx; v.y = lat + py / v.sy; this.hold(); this.draw();
  };
  MapView.prototype.hold = function () { // never let the region slide out of sight
    var v = this.v, z = this.size(), b = this.home, cx = v.x + z.w / 2 / v.sx, cy = v.y - z.h / 2 / v.sy;
    v.x += Math.max(b[0], Math.min(b[2], cx)) - cx; v.y += Math.max(b[1], Math.min(b[3], cy)) - cy;
  };
  MapView.prototype.clear = function (lon, lat) { var z = this.size(), p = this.xy(lon, lat); if (p[0] > z.w - 74 && p[1] < 118) { this.v.x += (p[0] - (z.w - 74)) / this.v.sx; this.draw(); } }; // the answer never hides under the zoom buttons
  MapView.prototype.draw = function () {
    var me = this, cv = this.cv, z = this.size(), d = Math.min(3, window.devicePixelRatio || 1), g = cv.getContext("2d"), v = this.v; if (!v) return;
    if (cv.width !== Math.round(z.w * d) || cv.height !== Math.round(z.h * d)) { cv.width = Math.round(z.w * d); cv.height = Math.round(z.h * d); }
    g.setTransform(d, 0, 0, d, 0, 0); g.fillStyle = INK.sea; g.fillRect(0, 0, z.w, z.h);
    var x1 = v.x + z.w / v.sx, y0 = v.y - z.h / v.sy, gap = (x1 - v.x) > 90 ? 30 : (x1 - v.x) > 30 ? 10 : 5; g.strokeStyle = INK.grat; g.lineWidth = 1; g.beginPath();
    for (var lo = Math.ceil(v.x / gap) * gap; lo < x1; lo += gap) { var a = me.xy(lo, 0)[0]; g.moveTo(a, 0); g.lineTo(a, z.h); }
    for (var la = Math.ceil(y0 / gap) * gap; la < v.y; la += gap) { var c = me.xy(0, la)[1]; g.moveTo(0, c); g.lineTo(z.w, c); } g.stroke();
    this.hits = []; g.lineJoin = "round"; var rings = [];
    decode().forEach(function (s) {
      var path = null, big = 0;
      s.polys.forEach(function (p) {
        [0, -360, 360].forEach(function (o) { // the same land seen from either side of the date line
          if (p.b[2] + o < v.x || p.b[0] + o > x1 || p.b[3] < y0 || p.b[1] > v.y) return;
          path = path || new Path2D(); big = Math.max(big, (p.b[2] - p.b[0]) * v.sx, (p.b[3] - p.b[1]) * v.sy);
          p.r.forEach(function (r) { r.forEach(function (q, i) { var t = me.xy(q[0] + o, q[1]); if (i) path.lineTo(t[0], t[1]); else path.moveTo(t[0], t[1]); }); path.closePath(); });
        });
      });
      var col = me.paint ? me.paint(s) : INK.land;
      if (path) { g.fillStyle = col; g.fill(path); g.strokeStyle = INK.line; g.lineWidth = 0.9; g.stroke(path); }
      var mine = s.cc && me.only && me.only[s.cc], at = null;
      if (mine && big < 15) { at = me.xy(C[s.cc].x, C[s.cc].y); rings.push([at, col]); }
      if (path || at) me.hits.push({ s: s, path: path, at: at });
    });
    rings.forEach(function (r) { g.beginPath(); g.arc(r[0][0], r[0][1], 10, 0, 6.2832); g.fillStyle = r[1]; g.globalAlpha = 0.85; g.fill(); g.globalAlpha = 1; g.lineWidth = 2; g.strokeStyle = INK.ink; g.stroke(); });
    if (this.label) { var L = this.label, p = this.xy(L.x, L.y), t = L.t; g.font = "19px 'Patrick Hand',sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; var tw = g.measureText(t).width / 2 + 6, tx = Math.max(tw, Math.min(z.w - tw, p[0])), ty = Math.max(16, Math.min(z.h - 16, p[1] - (L.up ? 24 : 0))); g.lineWidth = 5; g.strokeStyle = INK.cream; g.strokeText(t, tx, ty); g.fillStyle = INK.ink; g.fillText(t, tx, ty); }
  };
  MapView.prototype.at = function (px, py) { // what lies under a tap: a small country's ring first, then land, then the nearest ring within a finger's width
    var g = this.cv.getContext("2d"), best = null, bd = 24, i, h; g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
    for (i = 0; i < this.hits.length; i++) { h = this.hits[i]; if (h.at) { var d = Math.hypot(px - h.at[0], py - h.at[1]); if (d < bd) { bd = d; best = h.s; } } }
    if (!best || bd > 12) for (i = this.hits.length - 1; i >= 0; i--) { h = this.hits[i]; if (h.path && g.isPointInPath(h.path, px, py)) { best = h.s; break; } }
    g.restore(); return best;
  };
  MapView.prototype.listen = function () {
    var me = this, cv = this.cv, P = {}, moved = false, gap = 0, pos = function (e) { var r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }, raf = 0;
    var soon = function () { if (!raf) raf = requestAnimationFrame(function () { raf = 0; me.draw(); }); };
    cv.addEventListener("pointerdown", function (e) { if (!me.tap && !me.free) return; P[e.pointerId] = pos(e); if (Object.keys(P).length === 1) moved = false; else moved = true; gap = 0; try { cv.setPointerCapture(e.pointerId); } catch (x) { } });
    cv.addEventListener("pointermove", function (e) {
      var was = P[e.pointerId]; if (!was) return; var now = pos(e), ids = Object.keys(P);
      if (ids.length === 1) { if (!moved && Math.hypot(now[0] - was[0], now[1] - was[1]) < 9) return; moved = true; me.v.x -= (now[0] - was[0]) / me.v.sx; me.v.y += (now[1] - was[1]) / me.v.sy; me.hold(); P[e.pointerId] = now; soon(); }
      else { P[e.pointerId] = now; var a = P[ids[0]], b = P[ids[1]], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (gap) me.zoom(d / gap, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); gap = d; }
    });
    var up = function (e) { if (!P[e.pointerId]) return; var p = P[e.pointerId]; delete P[e.pointerId]; gap = 0; if (!moved && e.type === "pointerup" && me.tap) me.tap(me.at(p[0], p[1]), p); };
    cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
    cv.addEventListener("wheel", function (e) { if (!me.v || (!me.tap && !me.free)) return; e.preventDefault(); var p = pos(e); me.zoom(Math.exp(-e.deltaY * 0.0016), p[0], p[1]); }, { passive: false });
  };

  // ---------- sound: two short notes, quiet when the games are muted ----------
  var ac = null;
  function tone(ok) {
    try {
      if (localStorage.getItem("dailycity:sound") === "off") return; ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === "suspended") ac.resume();
      (ok ? [523, 784] : [220, 175]).forEach(function (f, i) { var o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * 0.09; o.type = "triangle"; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.09, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.17); o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + 0.2); });
    } catch (e) { /* silence is fine */ }
  }

  // ---------- a lesson: up to ten questions, the ones due first ----------
  function plan(r) {
    var t = A.today(), late = [], fresh = [], rest = [];
    r.cc.forEach(function (cc) { var k = step(cc); k.forEach(function (b, i) { if (!b) return; var q = { cc: cc, i: i, r: r }; if (b[0] > 0) (b[1] <= t ? late : rest).push(q); else if (!i || k[i - 1][0] > 0) fresh.push(q); }); }); // find it comes after name it, the capital last
    fresh.sort(function (a, b) { return b.i - a.i || 0; }); // finish a country that is under way before starting new ones
    var qs = shuffle(late).concat(fresh.filter(function (q) { return q.i; }), shuffle(fresh.filter(function (q) { return !q.i; }))).slice(0, LEN);
    if (qs.length < LEN) { rest.sort(function (a, b) { return step(a.cc)[a.i][0] - step(b.cc)[b.i][0]; }); qs = qs.concat(rest.slice(0, LEN - qs.length)); }
    return apart(shuffle(qs));
  }
  function apart(q) { for (var i = 1; i < q.length; i++) if (q[i].cc === q[i - 1].cc) for (var j = 0; j < q.length; j++) if (q[j].cc !== q[i].cc && (!q[j - 1] || q[j - 1].cc !== q[i].cc) && (!q[j + 1] || q[j + 1].cc !== q[i].cc) && (q[i + 1] || {}).cc !== q[j].cc && q[i - 1].cc !== q[j].cc) { var t = q[i]; q[i] = q[j]; q[j] = t; break; } return q; }
  function near(cc, r, n) { var a = C[cc]; return r.cc.filter(function (x) { return x !== cc; }).sort(function (x, y) { return Math.hypot(C[x].x - a.x, C[x].y - a.y) - Math.hypot(C[y].x - a.x, C[y].y - a.y); }).slice(0, n); }

  var L = null, map = null, world = null, timer = 0;
  function show(id) { ["home", "lesson", "end"].forEach(function (x) { $("#" + x).hidden = x !== id; }); document.body.classList.toggle("ms-in", id === "lesson"); window.scrollTo(0, 0); }
  function begin(qs, r, title) {
    L = { q: qs, at: 0, n: qs.length, marks: [], r: r, title: title, first: 0, had: {} }; qs.forEach(function (q) { L.had[q.cc] = known(q.cc); });
    show("lesson"); if (!map) map = new MapView($("#msMap")); ask();
  }
  function lesson(r) { if (!open(r)) { location.href = "plus.html?from=school"; return; } begin(plan(r), r, r.name); }
  function review() { var d = dueNow().slice(0, 15); begin(apart(shuffle(d.map(function (x) { return { cc: x.cc, i: x.i, r: x.r }; }))), null, "Review"); }

  function ask() {
    clearTimeout(timer); var q = L.q[L.at], c = C[q.cc], r = q.r, only = {}; L.done = false; r.cc.forEach(function (x) { only[x] = 1; });
    $("#dots").innerHTML = L.q.map(function (x, i) { return '<li class="' + (L.marks[i] === 1 ? "ok" : L.marks[i] === 0 ? "no" : i === L.at ? "now" : "") + '"></li>'; }).join(""); $("#dots").setAttribute("aria-label", "Question " + (L.at + 1) + " of " + L.q.length);
    $("#ask").textContent = q.i === 0 ? "Which country is this?" : q.i === 1 ? "Tap " + the(c.n) + "." : "What's the capital of " + the(c.n) + "?";
    $("#say").textContent = ""; $("#next").classList.add("wait"); map.only = only; map.label = null; map.free = true;
    var box = $("#opts"); box.innerHTML = ""; box.hidden = q.i === 1;
    if (q.i !== 1) shuffle([q.cc].concat(shuffle(near(q.cc, r, 6).filter(function (x) { return q.i !== 2 || C[x].c; })).slice(0, 3))).forEach(function (x) {
      var b = document.createElement("button"); b.type = "button"; b.textContent = q.i === 0 ? C[x].n : C[x].c; b.dataset.cc = x; b.onclick = function () { answer(x === q.cc, x); }; box.appendChild(b);
    });
    map.paint = function (s) { return q.i !== 1 && s.cc === q.cc ? INK.hit : s.cc && only[s.cc] ? INK.land : INK.off; };
    var small = (r.near || []).filter(function (n) { return n.cc.indexOf(q.cc) >= 0; })[0]; map.fit((small || r).box); map.clear(c.x, c.y); map.tap = q.i === 1 ? tapped : null; // the map takes the room the answers leave, so it is measured last
    var cv = $("#msMap"); cv.setAttribute("aria-label", q.i === 1 ? "Map of " + r.name + ". Tap " + the(c.n) + "." : q.i === 0 ? "Map of " + r.name + " with one country marked." : "Map of " + r.name + " with " + the(c.n) + " marked.");
  }
  function plainName(s) { return String(s.name).replace(/\bIs\.$/, "Islands").replace(/^N\. /, "Northern ").replace(/^W\. /, "Western ").replace(/^Fr\. /, "French ").replace(/^Br\. /, "British ").replace(/^S\. Geo\. and the Is\.$/, "South Georgia").replace(/ Ter\.$/, " Territory").replace(/^St-/, "Saint-").replace(/^St\. /, "Saint "); }
  function tapped(s) {
    if (L.done) return; var q = L.q[L.at];
    if (!s) { $("#say").textContent = "That's open water. Tap a country."; return; }
    if (s.cc === q.cc) return answer(true, q.cc);
    if (s.cc === "FR" && q.r.id === "sam") { $("#say").textContent = "That's French Guiana, a part of France. Try another."; return; }
    if (!s.cc) { $("#say").textContent = "That's " + plainName(s) + ". It isn't one of the 194 here, so it costs nothing. Try another."; return; }
    if (q.r.cc.indexOf(s.cc) < 0) { $("#say").textContent = "That's " + the(C[s.cc].n) + ", outside " + q.r.name + ". Try another."; return; }
    answer(false, s.cc);
  }
  function answer(ok, got) {
    if (L.done) return; L.done = true; var q = L.q[L.at], c = C[q.cc], b = step(q.cc)[q.i], t = A.today();
    L.marks[L.at] = ok ? 1 : 0;
    if (!q.again) { // only the first try moves a step
      if (ok) { L.first++; b[0] = b[0] > 0 && b[1] > t ? b[0] : Math.min(5, b[0] + 1); b[1] = Math.max(b[1], t + WAIT[b[0] - 1]); } else { b[0] = 0; b[1] = t; }
    } else if (ok && b[0] === 0) { b[0] = 1; b[1] = t + 1; }
    if (!ok) L.q.push({ cc: q.cc, i: q.i, r: q.r, again: true }); // asked again before the lesson ends
    S.last = t; save(); tone(ok); try { if (navigator.vibrate) navigator.vibrate(ok ? 10 : [30, 40, 30]); } catch (e) { }
    [].forEach.call(document.querySelectorAll("#opts button"), function (x) { x.disabled = true; x.className = x.dataset.cc === q.cc ? "ok" : x.dataset.cc === got ? "no" : "dim"; });
    var paint = map.paint; map.paint = function (s) { return s.cc === q.cc ? INK.ok : !ok && q.i === 1 && s.cc === got ? INK.hit : q.i === 1 ? paint(s) : s.cc && map.only[s.cc] ? INK.land : INK.off; };
    map.label = { x: c.x, y: c.y, t: q.i === 2 ? c.c : c.n, up: true }; map.draw();
    var say = $("#say"); say.textContent = ok ? (q.i === 2 ? "Right: " + c.c + "." : "Right: " + the(c.n) + ".") : q.i === 1 ? "That's " + the(C[got].n) + ". " + cap(the(c.n)) + " is in green." : q.i === 0 ? "It's " + the(c.n) + ", not " + the(C[got].n) + "." : c.c + ". " + C[got].c + " is the capital of " + the(C[got].n) + ".";
    if (q.i === 2 && c.t) { var sm = document.createElement("small"); sm.textContent = c.t; say.appendChild(sm); }
    var nx = $("#next"); nx.classList.remove("wait"); nx.textContent = L.at + 1 < L.q.length ? "Next" : "Finish"; nx.focus({ preventScroll: true });
    if (ok && !(q.i === 2 && c.t)) timer = setTimeout(next, 1150);
  }
  function next() { clearTimeout(timer); if (!L || !L.done) return; L.at++; if (L.at < L.q.length) ask(); else finish(); }

  function finish() {
    S.n = (S.n || 0) + 1; save(); if (A.flush) A.flush(); show("end");
    var news = Object.keys(L.had).filter(function (cc) { return !L.had[cc] && known(cc); }), r = L.r, st = r && steps(r), all = count();
    $("#endH").textContent = L.first === L.n ? "Every one right" : L.first + " of " + L.n + " right first time";
    $("#endLine").textContent = r ? r.name + ": " + st.got + " of " + st.all + " steps done." : "Review done. " + (dueNow().length ? dueNow().length + " more are due today." : "Nothing else is due today.");
    $("#endNewH").hidden = !news.length; $("#endNew").innerHTML = ""; news.forEach(function (cc) { var li = document.createElement("li"); li.textContent = C[cc].n; $("#endNew").appendChild(li); });
    $("#endAll").innerHTML = "<b>" + all + "</b> of 194 countries known";
    var done = r && st.got === st.all, more = $("#endNext"), nr = done || !r ? R.filter(function (x) { var y = steps(x); return open(x) && y.got < y.all; })[0] : r;
    more.hidden = !nr && !(done && !A.plus); more.textContent = nr ? (nr === r ? "Next lesson" : "Start " + nr.name) : "Learn the other " + (194 - all) + " countries"; more.onclick = function () { if (nr) lesson(nr); else location.href = "plus.html?from=school"; };
    if (L.first === L.n) try { if (navigator.vibrate) navigator.vibrate([20, 40, 20, 40, 60]); } catch (e) { }
  }
  function shareText() { return "I know " + count() + " of 194 countries in Mapelago's Map School \u{1F422}\nmapelago.com"; }

  // ---------- the school's front page ----------
  function home() {
    show("home"); var n = count(), due = dueNow(), first = R.filter(function (r) { var s = steps(r); return open(r) && s.got < s.all; })[0];
    $("#count").innerHTML = "<b>" + n + "</b> of 194 countries known";
    if (!world) { world = new MapView($("#msWorld")); } world.paint = function (s) { return !s.cc ? "#8f8a70" : known(s.cc) ? "#E0A93F" : begun(s.cc) ? "#D8C48C" : "#B7AE8E"; }; world.fit([-180, -58, 180, 82], true);
    var go = $("#go"); go.hidden = !due.length && !first; go.textContent = due.length ? "Review " + due.length + (due.length === 1 ? " step" : " steps") + " due today" : first ? (steps(first).got ? "Carry on with " : "Start with ") + first.name : ""; go.onclick = function () { if (due.length) review(); else lesson(first); };
    $("#list").innerHTML = "";
    R.forEach(function (r) {
      var s = steps(r), k = r.cc.filter(known).length, li = document.createElement("li"), b = document.createElement("button"), full = s.got === s.all; b.type = "button"; b.className = "ms-reg" + (open(r) ? "" : " locked") + (full ? " full" : ""); b.dataset.r = r.id;
      b.innerHTML = '<b></b><span class="st"></span><span class="ms-bar" aria-hidden="true"><i></i></span>'; b.firstChild.textContent = r.name; b.children[1].textContent = open(r) ? (full ? "All " + r.cc.length + " known" : k + " of " + r.cc.length) : "Plus · " + r.cc.length; b.querySelector("i").style.width = Math.round(100 * s.got / s.all) + "%";
      b.onclick = function () { lesson(r); }; li.appendChild(b); $("#list").appendChild(li);
    });
  }

  $("#next").onclick = next; $("#quit").onclick = function () { clearTimeout(timer); L = null; home(); }; $("#endHome").onclick = home;
  $("#endShare").onclick = function () { var t = shareText(), b = this; if (navigator.share) navigator.share({ text: t }).catch(function () { }); else if (navigator.clipboard) navigator.clipboard.writeText(t).then(function () { b.textContent = "Copied"; }); };
  $("#zin").onclick = function () { map.zoom(1.7); }; $("#zout").onclick = function () { map.zoom(1 / 1.7); };
  window.addEventListener("resize", function () { if (!$("#home").hidden && world) world.fit([-180, -58, 180, 82], true); else if (!$("#lesson").hidden && map && map.home) map.fit(map.home); });
  window.addEventListener("mxapp", function () { if (!$("#home").hidden) home(); });
  document.addEventListener("keydown", function (e) { if (!L || $("#lesson").hidden) return; if (/^[1-4]$/.test(e.key)) { var b = document.querySelectorAll("#opts button")[+e.key - 1]; if (b && !b.disabled) b.click(); } });
  home(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (map) map.draw(); });
  if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) window.__ms = { S: function () { return S; }, L: function () { return L; }, map: function () { return map; }, plan: plan, R: R, C: C, steps: steps, due: dueNow, lesson: lesson, known: known, count: count, next: next, ask: ask, decode: decode, set: function (q) { L = { q: [q], at: 0, n: 1, marks: [], r: q.r, first: 0, had: {} }; show("lesson"); if (!map) map = new MapView($("#msMap")); ask(); } }; // for the tests
})();
