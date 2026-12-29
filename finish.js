// When something is won (0.15.92). site.js loads this after the page, in the standard look only; a game that ends sooner ends as before.
(function () {
  "use strict";
  var INK = "#14110d", PAPER = "#F6EEDC", still = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  function dicer(seed) { return function () { seed = seed * 16807 % 2147483647; return seed / 2147483647; }; } // the same throws every time
  function far(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1]); }
  function one(x) { return +x.toFixed(1); }
  function flat(a) { return [].concat.apply([], a); }
  function bounds(ps) { var b = [Infinity, Infinity, -Infinity, -Infinity]; ps.forEach(function (q) { b[0] = Math.min(b[0], q[0]); b[1] = Math.min(b[1], q[1]); b[2] = Math.max(b[2], q[0]); b[3] = Math.max(b[3], q[1]); }); return b; }
  function grow(b, m) { return [b[0] - m, b[1] - m, b[2] + m, b[3] + m]; }
  function within(b, c) { return [Math.max(b[0], c[0]), Math.max(b[1], c[1]), Math.min(b[2], c[2]), Math.min(b[3], c[3])]; }

  // ---------- Crossings: the finished route ----------
  // The least sums over a grid, from the squares that have one; returns the square that each came from.
  function spread(sum, cost, nx) {
    var n = sum.length, prev = [];
    for (var pass = 0, moved = true; moved && pass < 40; pass++) {
      moved = false;
      for (var q = 0; q < n; q++) {
        var k = pass % 2 ? n - 1 - q : q, x = k % nx, y = (k - x) / nx;
        for (var dy = -1; dy < 2; dy++) for (var dx = -1; dx < 2; dx++) {
          if ((!dx && !dy) || x + dx < 0 || x + dx >= nx || y + dy < 0 || y + dy >= n / nx) continue;
          var o = k + dx + dy * nx, w = sum[o] + (dx && dy ? 1.414 : 1) * (cost[k] + cost[o]) / 2; if (w < sum[k] - 1e-9) { sum[k] = w; prev[k] = o; moved = true; }
        }
      }
    }
    return prev;
  }
  // Squares over part of a country, each with its distance from the border (below 0: outside).
  function squares(rings, b) {
    var s = Math.max(b[2] - b[0], b[3] - b[1]) / 34, nx = Math.max(1, Math.ceil((b[2] - b[0]) / s)), ny = Math.max(1, Math.ceil((b[3] - b[1]) / s)), room = [], rows = [], k;
    for (k = 0; k < nx * ny; k++) room.push(99); for (k = 0; k < ny; k++) rows.push([]);
    var of = function (p) { return Math.max(0, Math.min(nx - 1, Math.floor((p[0] - b[0]) / s))) + nx * Math.max(0, Math.min(ny - 1, Math.floor((p[1] - b[1]) / s))); };
    rings.forEach(function (r) {
      for (var k = 0, p = r[r.length - 1], q; k < r.length; p = q, k++) {
        q = r[k]; if (Math.max(p[1], q[1]) < b[1] || Math.min(p[1], q[1]) > b[3]) continue;
        for (var y0 = Math.max(0, Math.ceil((Math.min(p[1], q[1]) - b[1]) / s - 0.5)), y1 = Math.min(ny - 1, (Math.max(p[1], q[1]) - b[1]) / s - 0.5); y0 < y1; y0++) rows[y0].push(p[0] + (q[0] - p[0]) * (b[1] + (y0 + 0.5) * s - p[1]) / (q[1] - p[1]));
        for (var m = Math.ceil(far(p, q) / s * 2) || 1, t = 0; t < m; t++) { var x = p[0] + (q[0] - p[0]) * t / m, y = p[1] + (q[1] - p[1]) * t / m; if (x > b[0] && x < b[2] && y > b[1] && y < b[3]) room[of([x, y])] = 0.2; }
      }
    });
    spread(room, room.map(function () { return 1; }), nx);
    rows.forEach(function (r, j) { r.sort(function (a, b) { return a - b; }); for (var i = 0, m = 0; i < nx; i++) { while (m < r.length && r[m] < b[0] + (i + 0.5) * s) m++; room[j * nx + i] *= m % 2 ? s : -s; } });
    return { nx: nx, room: room, at: function (k) { return [b[0] + (k % nx + 0.5) * s, b[1] + (Math.floor(k / nx) + 0.5) * s]; }, of: of };
  }
  // The road through one country, on land, from border a to border z, with a stop where there is room. The first country has no a,
  // the last no z; size is the reach of the whole route.
  function road(rings, a, z, size) {
    var end = !a || !z, room = size / (end ? 15 : 24), b = within(end ? grow(bounds([a || z]), size * 0.3) : grow(bounds([a, z]), Math.max(far(a, z) * 0.45, size * 0.12)), grow(bounds(flat(rings)), 0.01));
    var g = squares(rings, b), n = g.room.length, stop = 0, low = Infinity, k;
    if (end) for (k = 0; k < n; k++) { var d = far(g.at(k), a || z), v = (g.room[k] > 0 ? 0 : 99) - 3 * Math.min(g.room[k], room) + 0.3 * d + 1.4 * Math.max(0, size * 0.1 - d); if (v < low) { low = v; stop = k; } }
    // the middle of the land costs least, water most
    var from = a ? g.of(a) : stop, prev = spread(g.room.map(function (d, k) { return k === from ? 0 : Infinity; }), g.room.map(function (d) { return d > 0 ? 1 + 2.5 * Math.max(0, 1 - d / room) : 14; }), g.nx);
    var cells = []; for (k = z ? g.of(z) : stop; k != null; k = prev[k]) { cells.unshift(k); if (k === from) break; }
    var line = (a ? [a] : []).concat(cells.map(g.at), z ? [z] : []), last = line.length - 1;
    for (k = 0; k < 3; k++) line = line.map(function (q, i) { var m = Math.min(3, i, last - i), x = 0, y = 0; for (var j = i - m; j <= i + m; j++) { x += line[j][0]; y += line[j][1]; } return [x / (2 * m + 1), y / (2 * m + 1)]; });
    stop = a ? last : 0; low = -Infinity;
    if (!end) line.forEach(function (q, i) { var v = 3 * Math.min(g.room[g.of(q)], room) / room - Math.abs(2 * i / last - 1); if (v > low) { low = v; stop = i; } });
    line[stop].stop = 1; return line.filter(function (q, i) { return !i || i === last || i === stop || i % 3 === 0 && Math.abs(i - stop) > 1; });
  }
  // o: won, ids and names in travel order, box, view, map data. Then W.make(path), path(k) being the outline of country k in the new
  // view, W.show() and, once, W.move(); W.time() is how far that has come, and W.move(time) goes on from there
  function route(o) {
    var M = o.map, cw = o.box.clientWidth || 343, ch = o.box.clientHeight || 257, n = o.ids.length - 1, k, t, A = M.arcs();
    var land = function (id) { var g = M.geom(id); return flat(g.type === "Polygon" ? [g.arcs] : g.arcs).map(function (r) { return M.ring(flat(r.map(function (i) { return i >= 0 ? A[i] : A[~i].slice().reverse(); }))); }); }, rings = o.ids.map(land);
    // the border two neighbours share, or the place where they come closest
    var lines = o.ids.map(function (id) { return JSON.stringify(M.geom(id).arcs).match(/-?\d+/g).map(function (x) { return x < 0 ? ~x : +x; }); });
    var border = function (k) {
      var out = []; lines[k].forEach(function (i) { if (lines[k + 1].indexOf(i) < 0) return; var l = A[i].map(function (p) { return M.point(p[0], p[1]); }); l.forEach(function (q) { out.push([q[0], q[1], Math.min(far(q, l[0]), far(q, l[l.length - 1]))]); }); });
      if (!out.length) { var m = Infinity, p2 = flat(rings[k + 1]); flat(rings[k]).forEach(function (p) { p2.forEach(function (q) { var d = far(p, q); if (d < m) { m = d; out = [[(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, 99]]; } }); }); }
      return out;
    };
    var B = [], X = []; for (k = 0; k < n; k++) { B.push(border(k)); X.push(B[k].reduce(function (m, q) { return q[2] > m[2] ? q : m; })); }
    var b = bounds(X), size = Math.max(5, far(b.slice(0, 2), b.slice(2)), Math.min(20, o.view.box[2] - o.view.box[0]) / 2);
    var head = road(rings[0], null, X[0], size)[0], tail = road(rings[n], X[n - 1], null, size).pop();
    // the shortest way over all the borders, not near a corner of three countries
    for (t = 0; t < 4; t++) for (k = 0; k < n; k++) {
      var p = k ? X[k - 1] : head, q = k < n - 1 ? X[k + 1] : tail, low = Infinity;
      B[k].forEach(function (c) { var v = far(p, c) + far(c, q) + 2 * Math.max(0, size / 30 - c[2]); if (v < low) { low = v; X[k] = c; } });
    }
    var pts = [], see = [];
    for (k = 0; k <= n; k++) {
      var l = road(rings[k], X[k - 1], X[k], size), s = l.filter(function (q) { return q.stop; })[0]; l.forEach(function (q, i) { if (!k || i) { q.land = k; pts.push(q); } });
      var c = within(grow(bounds([s]), size * 0.13), bounds(flat(rings[k]))); see.push([c[0], c[1]], [c[2], c[3]]);
    }
    b = bounds(pts.concat(see));
    var u = Math.max((b[2] - b[0]) / (cw - (cw < 450 ? 68 : 112)), (b[3] - b[1]) / (ch - (ch < 200 ? 30 : 88)), 13 / cw), mx = (b[0] + b[2]) / 2, my = (b[1] + b[3]) / 2;
    var W = { view: { lon0: o.view.lon0, k: o.view.k, box: [mx - cw * u / 2, my - ch * u / 2, mx + cw * u / 2, my + ch * u / 2] } }, go = [], el = null, D = null;
    // the other guesses in the picture: each keeps its name, at the roomiest place you can see of it
    // (Liechtenstein and Monaco are lines without a width in the map data: they get it at their middle, if all of them is in sight)
    var also = function (c) {
      if (!M.geom(c.id)) return null; var r = land(c.id), a = bounds(flat(r)), b = within(a, W.view.box), g = b[0] < b[2] && b[1] < b[3] && squares(r, b), m = g ? Math.max.apply(0, g.room) : 0;
      return m > 0 ? { name: c.name, at: g.at(g.room.indexOf(m)) } : a.join() === b.join() ? { name: c.name, at: [(a[0] + a[2]) / 2, (a[1] + a[3]) / 2] } : null;
    };
    W.make = function (path) { D = draw(o, W.view.box, u, cw, ch, pts, path, bounds(flat(rings[n])), (o.also || []).map(also).filter(Boolean)); };
    W.show = function () { o.box.insertAdjacentHTML("beforeend", D.svg); el = o.box.lastChild; };

    // about two seconds, country by country; a tap or a key skips to the finished picture
    W.stop = function () { go.forEach(function (a) { a.cancel(); }); go = []; if (el) el.style.willChange = ""; ["pointerdown", "keydown"].forEach(function (e) { document.removeEventListener(e, W.stop, true); }); };
    W.time = function () { return go.length ? go[go.length - 1].currentTime || 1 : 0; };
    W.move = function (from) {
      W.stop(); if (!el || still || !el.animate) return;
      var at = D.at, rest = D.rest, len = D.len, walk = o.won ? Math.min(1750, 850 + 190 * n) : 900, t0 = 140, run = function (e, frames, opt) { opt.fill = "both"; var a = e.animate(frames, opt); if (from) a.currentTime = from; go.push(a); return a; };
      var ease = function (t) { return 0.4 * t + 0.6 * t * t * (3 - 2 * t); }, when = function (s) { for (var t = 0; t < 1 && ease(t) * len < s; t += 0.01); return t0 + t * walk; };
      el.style.willChange = "transform"; // the map underneath is not painted again
      run(el.querySelector(".dusk"), [{ opacity: 0 }, { opacity: 1 }], { duration: 300 });
      Array.prototype.forEach.call(el.querySelectorAll("[data-s]"), function (e) {
        var kind = e.getAttribute("data-k"), s = +e.getAttribute("data-s"), t = kind === "flag" ? t0 + walk : when(s);
        if (kind) run(e.firstChild, [{ transform: "scale(0)" }, { transform: "scale(1.3)", offset: 0.6 }, { transform: "scale(1)" }], { delay: t, duration: 260, easing: "ease-out" });
        else run(e, [{ opacity: 0 }, { opacity: 1 }], { delay: t, duration: e.tagName === "text" ? 160 : e.parentNode.getAttribute("data-k") === "dash" ? 60 : 280, easing: "ease-out" });
      });
      var him = el.querySelector(".mt");
      if (him) {
        var f = [], N = 44, was = null;
        for (var i = 0; i <= N; i++) {
          var q = i < N ? at(ease(i / (N - 1)) * len) : rest, d = q[2]; if (was !== null) { while (d - was > 180) d -= 360; while (was - d > 180) d += 360; d = was + (d - was) * 0.6; } was = i === N ? q[2] : d;
          f.push({ offset: i < N ? i / (N + 1) : 1, transform: "translate(" + one(q[0]) + "px," + one(q[1]) + "px) rotate(" + one(d + (i && i < N ? (i % 2 ? 7 : -7) : 0)) + "deg)" });
        }
        run(him, f, { delay: t0, duration: walk }); run(him.firstChild, [{ transform: "scale(1)" }, { transform: "scale(1.22)" }, { transform: "scale(1)" }], { delay: t0 + walk, duration: 260 });
      }
      run(el, [{ opacity: 1 }, { opacity: 1 }], { duration: t0 + walk + 320 }).onfinish = W.stop;
      ["pointerdown", "keydown"].forEach(function (e) { document.addEventListener(e, W.stop, true); });
    };
    return W;
  }
  // The picture, in the box's own pixels.
  function draw(o, box, u, cw, ch, pts, path, goal, also) {
    var S = Math.min(1.35, Math.sqrt(cw / 343)), won = o.won, last = o.ids.length - 1, i, k, dice = dicer(7);
    // L: the line: x, y, how far along
    var Q = pts.map(function (q) { return [(q[0] - box[0]) / u, (q[1] - box[1]) / u]; }), L = [[Q[0][0], Q[0][1], 0]], len = 0, stop = [0], into = [0];
    var T = Q.map(function (q, i) { var a = Q[Math.max(0, i - 1)], c = Q[Math.min(Q.length - 1, i + 1)], d = far(a, c) || 1; return [(c[0] - a[0]) / d, (c[1] - a[1]) / d]; });
    for (i = 1; i < Q.length; i++) {
      var a = Q[i - 1], c = Q[i], d = far(a, c), m = Math.max(2, Math.ceil(d / 3));
      for (k = 1; k <= m; k++) {
        var t = k / m, h = t * t * (3 - 2 * t), h1 = d * t * (1 - t) * (1 - t), h2 = -d * t * t * (1 - t), x = a[0] * (1 - h) + c[0] * h + T[i - 1][0] * h1 + T[i][0] * h2, y = a[1] * (1 - h) + c[1] * h + T[i - 1][1] * h1 + T[i][1] * h2;
        len += far(L[L.length - 1], [x, y]); L.push([x, y, len]);
      }
      if (pts[i].stop) stop.push(len);
      if (pts[i + 1] && pts[i + 1].land > pts[i].land) into.push(len);
    }
    var at = function (s) { for (var i = 1; i < L.length - 1 && L[i][2] < s; i++); var a = L[i - 1], c = L[i], t = (s - a[2]) / (c[2] - a[2] || 1); return [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t, Math.atan2(c[1] - a[1], c[0] - a[0]) * 57.296 + 90]; };
    // stops that would touch move apart, in their own country if they can; the flag needs room above it
    into.push(len);
    var room = function (k) { return (k === last ? 17 + 13 * Math.max(0, -Math.cos(at(len - 12 * S)[2] / 57.296)) : 15.5) * S; };
    for (var n = 0; n < 2; n++) {
      for (k = 1; k < last; k++) stop[k] = Math.max(stop[k], Math.min(stop[k - 1] + room(k) * (n ? 0.9 : 1), n ? len : into[k + 1] - 1));
      for (k = last - 1; k > 0; k--) stop[k] = Math.min(stop[k], Math.max(stop[k + 1] - room(k + 1) * (n ? 0.9 : 1), n ? len * k / (last + 0.4) : into[k] + 1));
    }
    // the countries: hatched away from the light, an ink edge, a hard shadow
    var land = "", under = "", lift = "translate(" + 3.2 * S * u + " " + -3.2 * S * u + ")";
    o.ids.forEach(function (id, k) {
      var c = !k ? "#24406b" : k === last ? "#3d5a2a" : won ? "#A8442E" : "#4b4f52", use = '<use href="#way' + k + '"';
      under += '<path id="way' + k + '" data-s="' + one(into[k]) + '" d="' + path(k) + '"/>';
      land += '<g data-s="' + one(into[k]) + '" fill="' + c + '"><clipPath id="wayC' + k + '">' + use + '/></clipPath><g clip-path="url(#wayC' + k + ')">' + use + "/>" + use + ' fill="url(#wayH)"/>' + use + ' transform="' + lift + '"/></g>' + use + ' fill="none" stroke="' + INK + '"/></g>';
    });
    var dash = "", s = 9 * S;
    while (s < len - 5 * S) {
      var dl = (5.5 + 2.4 * dice()) * S, w1 = (1.4 + 0.4 * dice()) * S, w2 = (1.4 + 0.4 * dice()) * S, p = at(s), e = at(s + dl), side = function (q, w) { return one(q[0] + Math.cos(q[2] / 57.296) * w) + " " + one(q[1] + Math.sin(q[2] / 57.296) * w); };
      dash += '<path data-s="' + one(s) + '" d="M' + [side(p, w1), side(e, w2), side(e, -w2), side(p, -w1)].join("L") + 'Z"/>';
      s += dl + 5 * S;
    }
    var R = 7.6, taken = [], marks = "", keep = function (q, b) { taken.push([q[0] + b[0] * S, q[1] + b[1] * S, q[0] + b[2] * S, q[1] + b[3] * S]); };
    var over = function (a, b, c, d) { return taken.filter(function (t) { return a < t[2] && c > t[0] && b < t[3] && d > t[1]; }).length; };
    stop.forEach(function (s, k) {
      var q = at(s), g = '<g data-k="' + (k === last ? "flag" : "stop") + '" data-s="' + one(s) + '" transform="translate(' + one(q[0]) + " " + one(q[1]) + ") scale(" + S.toFixed(2) + ')"><g>', disc = function (r) { return '<circle cx="-1.1" cy="1.7" r="' + r + '" fill="' + INK + '"/><circle r="' + (r - 0.4) + '" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="1.5"/>'; };
      if (k === last) {
        var left = q[0] > cw - 24 * S || over(q[0], q[1] - 21 * S, q[0] + 15 * S, q[1] - 7 * S) && !over(q[0] - 15 * S, q[1] - 21 * S, q[0], q[1] - 7 * S);
        g += "<g" + (left ? ' transform="scale(-1 1)"' : "") + ' stroke="' + INK + '" stroke-linejoin="round" stroke-linecap="round"><ellipse cx="-1.5" cy=".6" rx="5" ry="2" fill="' + INK + '" stroke="none" opacity=".55"/><path d="M0 0V-19" stroke-width="3.6"/><path d="M0 0V-19" stroke="#c08a50" stroke-width="1.4"/><path d="M1-18.6C4.6-21 8-16.6 14-18.8L11.4-14.4L14-9.8C8-7.8 4.6-12 1-9.8Z" fill="' + (won ? "#F3C46B" : "#CDB98E") + '" stroke-width="1.5"/></g>';
        keep(q, left ? [-15, -21, 4, 3] : [-4, -21, 15, 3]);
      } else if (!k) { g += disc(6) + '<circle r="2.3" fill="#24406b"/>'; keep(q, [-6.5, -6.5, 6.5, 7.5]); }
      else {
        g += disc(R) + '<text class="lb" y=".6" font-size="' + (k > 9 ? 9.5 : 11.5) + '" style="fill:' + INK + ';stroke:none">' + k + "</text>"; keep(q, [-R, -R, R, R + 1]);
      }
      g += "</g></g>"; marks = k === last ? g + marks : marks + g;
    });
    // the names: beside their stops, never on a mark or a name; a thin line ties one that is farther off
    var spots = stop.map(at), gap = function (b, q) { return Math.hypot(Math.max(0, b[0] - q[0], q[0] - b[2]), Math.max(0, b[1] - q[1], q[1] - b[3])); };
    var names = "", lead = "", pen = document.createElement("canvas").getContext("2d"), full = cw < 450 ? 12.6 : Math.min(19, cw / 33); pen.font = '800 100px Overpass,"Helvetica Neue",Arial,sans-serif';
    var name = function (t, q, r, sizes, cls, s) {
      var wide = pen.measureText(t).width / 100 + 0.45, best = null, low = Infinity, when = s == null ? "" : ' data-s="' + one(s) + '"';
      sizes.forEach(function (z, j) {
        var fs = z * full, bw = wide * fs, bh = fs * 1.3;
        [0, 0.55, 1.4, 2.6, 4].concat(r ? [] : [6, 8.5]).forEach(function (out, m) {
          (r || m ? [] : [[0, 0]]).concat([[1, 0], [-1, 0], [0, -1], [0, 1], [0.7, -1], [-0.7, -1], [0.7, 1], [-0.7, 1], [1, -0.5], [-1, -0.5], [1, 0.5], [-1, 0.5]]).forEach(function (d, n) {
            var x = q[0] + d[0] * (r + bw / 2 + out * fs), y = q[1] + d[1] * (r + bh / 2 + out * fs * 0.6), X = Math.min(cw - bw / 2 - 3, Math.max(bw / 2 + 3, x)), Y = Math.min(ch - bh / 2 - 2, Math.max(bh / 2 + 2, y)), b = [X - bw / 2, Y - bh / 2, X + bw / 2, Y + bh / 2];
            if (over.apply(0, b)) return;
            var v = n * 0.2 + m * 2.4 + (m > 1 ? 2 : 0) + j * 3 + (spots.some(function (p) { return gap(b, p) < gap(b, q); }) ? 3 : 0) + (Math.abs(X - x) + Math.abs(Y - y)) / fs * 2 + L.filter(function (p) { return p[0] > b[0] && p[0] < b[2] && p[1] > b[1] && p[1] < b[3]; }).length * 0.35;
            if (v < low) { low = v; best = [X, Y, fs, b, m]; }
          });
        });
      });
      if (!best) return;
      var b = best[3]; taken.push(b); if (best[4] > 1) lead += "<path" + when + ' d="M' + one(q[0]) + " " + one(q[1]) + "L" + one(Math.max(b[0] + 4, Math.min(b[2] - 4, q[0]))) + " " + one(Math.max(b[1] + 2, Math.min(b[3] - 2, q[1]))) + '"/>';
      names += "<text" + when + ' x="' + one(best[0]) + '" y="' + one(best[1]) + '" font-size="' + one(best[2]) + '" class="' + cls + '">' + t.replace(/&/g, "&amp;") + "</text>";
    };
    [0, last].concat(Object.keys(o.ids).slice(1, -1)).forEach(function (k) { name(o.names[k], spots[k], (+k ? R : 6.5) * S, [1, 0.88, 0.76, 0.66], +k && +k < last ? "lb" : "lb end", stop[k]); });
    also.forEach(function (c) { name(c.name, [(c.at[0] - box[0]) / u, (c.at[1] - box[1]) / u], 0, [0.8, 0.72, 0.64], "lb was"); }); // quieter: the route is the news
    // the turtle: near the flag, hiding no name, no mark and no small country
    var big = 25 * S, F = at(len), him = "", low = Infinity, rest = null, size = function (b) { return Math.max(0, b[2] - b[0]) * Math.max(0, b[3] - b[1]); }; goal = goal.map(function (v, i) { return (v - box[i % 2]) / u; });
    for (k = 0; won && window.MX_TURTLE && k < 96; k++) {
      var w = k % 16 * 0.3927, out = (15 + 9 * Math.floor(k / 16)) * S, x = F[0] + Math.cos(w) * out * 1.1, y = F[1] + Math.sin(w) * out + 3 * S, r = 10.5 * S;
      var v = out / S / 5 + (Math.sin(w) < -0.5 ? 1 : 0) + over(x - r + 2, y - r + 2, x + r - 2, y + r - 2) * 20 + (Math.min(x, y, cw - x, ch - y) < r + 2 ? 40 : 0) + L.filter(function (p) { return p[2] < len - 6 && far(p, [x, y]) < r; }).length * 0.4 + size(within(goal, [x - r, y - r, x + r, y + r])) / size(goal) * 8;
      if (v < low) { low = v; rest = [x, y, x < F[0] ? 12 : -12]; }
    }
    if (rest) him = '<g class="mt" transform="translate(' + one(rest[0]) + " " + one(rest[1]) + ") rotate(" + rest[2] + ')"><g>' + window.MX_TURTLE.replace(/<svg(.*?)width="\d+" height="\d+"/, '<svg$1x="' + one(-big / 2) + '" y="' + one(-big / 2) + '" width="' + one(big) + '" height="' + one(big) + '"') + "</g></g>";
    var scale = "scale(" + (1 / u).toFixed(4) + ")";
    return { at: at, len: len, rest: rest, svg: '<svg class="way" data-ink-copy="1" viewBox="0 0 ' + cw + " " + ch + '" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false"><defs><radialGradient id="wayDusk" cx=".88" cy="0" r="1.15"><stop stop-color="#101316" stop-opacity="' + (won ? 0.12 : 0.05) + '"/><stop offset="1" stop-color="#101316" stop-opacity="' + (won ? 0.55 : 0.4) + '"/></radialGradient><pattern id="wayH" width="3.4" height="3.4" patternUnits="userSpaceOnUse" patternTransform="scale(' + (S * u).toFixed(5) + ') rotate(45)"><path d="M1 0V3.4" stroke="' + INK + '" stroke-width="1.25"/></pattern></defs><rect class="dusk" width="100%" height="100%" fill="url(#wayDusk)"/>'
      + '<g transform="translate(' + one(-2.4 * S) + " " + one(2.8 * S) + ") " + scale + '" fill="' + INK + '" fill-opacity=".62">' + under + '</g><g transform="' + scale + '" stroke-width="' + (1.7 * S * u).toFixed(4) + '" stroke-linejoin="round">' + land + "</g>"
      + '<g data-k="dash" fill="' + PAPER + '" stroke="' + INK + '" stroke-width="' + one(1.1 * S) + '" stroke-linejoin="round">' + dash + "</g>" + [[INK, 3], [PAPER, 1.1]].map(function (c) { return '<g stroke-linecap="round" stroke="' + c[0] + '" stroke-width="' + one(c[1] * S) + '">' + lead + "</g>"; }).join("") + marks + him + '<g class="lbs" stroke-width="' + one(2.6 * S) + '">' + names + "</g></svg>" };
  }

  // ---------- every result: the stamp (ink.css, 19D) ----------
  // The card gives a little, ink jumps off the rubber; scraps of old chart for the best results, only a few drops for a loss.
  var CHART = ["linear-gradient(118deg,#9FB39A 46%,#1c2a2a 46% 54%,#C9A257 54%)", "#A8442E", "linear-gradient(62deg,#C9A257 40%,#1c2a2a 40% 48%,#7E9C93 48%)", "linear-gradient(90deg,#F6EEDC 44%,#8c2f1d 44% 56%,#F6EEDC 56%)", "#dab66b"];
  // bare patches in the rubber, most at the lower left: a mask over the number
  (function () {
    var d = "M0 0H150V84H0Z", dice = dicer(5);
    for (var i = 0; i < 420; i++) { var x = 150 * dice(), y = 84 * dice(), a = 6.3 * dice(), r = 0.35 + 1.5 * Math.pow(dice(), 4); if (dice() * 1.4 < x / 150 + 1 - y / 84) continue; for (var k = 0; k < 5; k++) { var q = r * (0.5 + 0.9 * dice()); d += (k ? "L" : "M") + one(x + Math.cos(a + k * 1.26) * q * 1.4) + " " + one(y + Math.sin(a + k * 1.26) * q); } d += "Z"; }
    document.documentElement.style.setProperty("--mx-rub", "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='150' height='84'%3E%3Cpath fill-rule='evenodd' d='" + d + "'/%3E%3C/svg%3E\") 0 0/150px 84px");
  })();
  function press(num, o) {
    if (!num || still || !num.animate) return;
    setTimeout(function () {
      var r = num.getBoundingClientRect(), card = num.closest(".panel,.sheet"), ink = getComputedStyle(num).color, layer = document.createElement("div"), dice = dicer(23), i, x, y, w;
      if (!r.width || r.bottom < 0 || r.top > innerHeight) return;
      if (card && !o.lost) card.animate(["none", "translate(-2px,3px) rotate(-.3deg)", "translate(2px,-1px) rotate(.2deg)", "translate(-1px,1px)", "none"].map(function (t) { return { transform: t }; }), 240);
      layer.setAttribute("aria-hidden", "true"); layer.style.cssText = "position:fixed;left:" + (r.left + r.width / 2) + "px;top:" + (r.top + r.height / 2) + "px;pointer-events:none;z-index:95";
      // way: [when, across, down, turn, opacity]
      var bit = function (w, h, css, way, ms) {
        var e = document.createElement("i"); e.style.cssText = "position:absolute;left:" + -w / 2 + "px;top:" + -h / 2 + "px;width:" + w + "px;height:" + h + "px;" + css; layer.appendChild(e);
        e.animate(way.map(function (q) { return { offset: q[0], transform: "translate(" + one(q[1]) + "px," + one(q[2]) + "px) " + q[3], opacity: q[4] }; }), { duration: ms, fill: "both" });
      };
      for (i = 0; i < (o.lost ? 6 : 15); i++) { // ink
        var a = i * 2.4 + 0.5, c = Math.cos(a), s = Math.sin(a), go = o.lost ? 6 + i * 17 % 14 : 12 + i * 17 % 46, t = "rotate(" + Math.round(a * 57.3) + "deg)"; x = c * r.width * 0.52; y = s * r.height * 0.5; w = 3 + i * 5 % 7;
        bit(w, w, "border-radius:56% 44% 52% 48%/46% 58% 42% 54%;background:" + ink, [[0, x, y, t + " scale(.4)", 1], [0.16, x + c * go * 0.8, y + s * go * 0.8, t + " scale(2.1,.7)", 1], [0.26, x += c * go, y += s * go, t, 1], [0.7, x, y, t, 1], [1, x, y, t, 0]], 1150 + i * 20);
      }
      for (i = 0; o.best && i < 26; i++) { // scraps, over the width there is
        var lo = Math.min(210, r.left + r.width / 2), up = -40 - 90 * dice(), spin = 900 * dice() - 450, turn = function (k) { return "rotate(" + spin * k + "deg) rotateX(" + 720 * k + "deg)"; }; x = dice() * (lo + Math.min(210, innerWidth - r.left - r.width / 2)) - lo; w = 9 + 7 * dice();
        bit(w, w * 1.3, "background:" + CHART[i % 5] + ";clip-path:polygon(" + ["6% 0,100% 12%,88% 100%,0 82%", "0 14%,82% 0,100% 74%,24% 100%", "14% 0,100% 0,78% 88%,0 100%"][i % 3] + ")", [[0, 0, 0, "scale(.3)", 0], [0.1, x * 0.34, up * 0.7, turn(0.1), 1], [0.24, x * 0.62, up, turn(0.24), 1], [0.45, x * 0.8, up * 0.55, turn(0.45), 1], [0.72, x * 0.93, 60 + up * 0.2, turn(0.72), 1], [1, x, 190 + 90 * dice(), turn(1), 0]], 1500 + 400 * dice());
      }
      document.body.appendChild(layer); setTimeout(function () { layer.remove(); }, 2100);
    }, 320);
  }

  window.MXFinish = { route: route, press: press };
  document.dispatchEvent(new Event("mxfinish"));
})();
