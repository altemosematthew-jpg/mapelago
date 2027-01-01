// Mapelago's maps as inked sea charts (0.15.92), loaded after the map data (MXS.chart in site.js). Worked out point by point in plain
// arrays: wide canvas strokes took a phone half a second.
(function () {
  "use strict";
  var RAD = Math.PI / 180, D = null, T = null, keep = {}, RUST = "#A8442E", GREEN = "#4f6b38";
  // at sea, far from every place the games ask for: name, lon, lat, size
  var SEA = [["rose", -140, -37, 19], ["ship", -17, -34, 14.5], ["whale", 82, -34, 13.5], ["serpent", -151, 37, 14]];
  function on() { var l = document.documentElement.getAttribute("data-look"); return !l || l === "chart"; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  // Mystery's projection: a degree's width and the map's height at a latitude
  function wide(globe, lat) { if (!globe) return 1; var f = lat * RAD, q = f * f, r = q * q; return 0.8707 - 0.131979 * q + r * (-0.013791 + r * (0.003971 * q - 0.001529 * r)); }
  function high(globe, lat) { if (!globe) return lat; var f = lat * RAD, q = f * f, r = q * q; return lat * (1.007226 + q * (0.015085 + r * (-0.044475 + 0.028874 * q - 0.005916 * r))); }
  function latOf(v) { var a = -90, b = 90, m, i; for (i = 0; i < 20; i++) { m = (a + b) / 2; if (high(1, m) < v) a = m; else b = m; } return a; }

  // the map data in degrees. use: 1 a coast, 2 a border. box: left, bottom, right, top, an island's size
  function none() { return [1e6, 1e6, -1e6, -1e6]; }
  function grow(b, x, y) { if (x < b[0]) b[0] = x; if (y < b[1]) b[1] = y; if (x > b[2]) b[2] = x; if (y > b[3]) b[3] = y; }
  function world(globe) {
    var W = window.__WORLD, t = W && W.transform, n = 0, i = 0; if (!t) return null;
    if (!D || D.of !== W) {
      W.arcs.forEach(function (a) { n += a.length; }); var L = new Float32Array(n), Y = new Float32Array(n), kx = t.scale[0], ky = t.scale[1], x0 = t.translate[0], y0 = t.translate[1];
      D = { of: W, n: n, L: L, Y: Y, Q: new Float32Array(n).fill(1), at: [0], box: [], use: W.arcs.map(function () { return 0; }), south: -99 };
      (function walk(a) { a.forEach(function (k) { if (k.forEach) walk(k); else D.use[k < 0 ? ~k : k]++; }); })(W.objects.countries.geometries.map(function (g) { return g.arcs || []; }));
      W.arcs.forEach(function (a, k) {
        var x = x0, y = y0, b = none(), c = i, l = x0;
        for (var j = 0; j < a.length; j++, i++) { x += a[j][0] * kx; y += a[j][1] * ky; if (j) x -= Math.round((x - l) / 360) * 360; L[i] = l = x; Y[i] = y; grow(b, x, y); }
        D.at.push(i); D.box.push(b); b.push(L[c] === L[i - 1] && Y[c] === Y[i - 1] ? Math.max(b[2] - b[0], b[3] - b[1]) : 999);
        if (b[1] < -89) D.use[k] = 9; else if (b[2] - b[0] > 300) D.south = Y[c];
      });
    }
    if (globe && !D.ne) { D.ne = Object.assign({}, D, { Q: D.Y.map(function (f) { return wide(1, f); }), Y: D.Y.map(function (f) { return high(1, f); }) }); }
    return globe ? D.ne : D;
  }

  // noise, and colours as a canvas stores them: 0xBBGGRR
  function blend(c, k, a) { return (4278190080 | (((c & 0xff00ff) * (256 - a) + (k & 0xff00ff) * a) >>> 8 & 0xff00ff) | (((c & 0xff00) * (256 - a) + (k & 0xff00) * a) >>> 8 & 0xff00)) >>> 0; }
  function ramp(l) { return new Uint32Array(256).map(function (_, i) { var t = i / 256 * (l.length - 1), k = t | 0; return blend(l[k], l[k + 1], (t - k) * 256 | 0); }); }
  function tables() {
    if (T) return T; var seed = 20261126, rnd = function () { return (seed = seed * 16807 % 2147483647) / 2147483647; }, sea = ramp([0x9bb19b, 0x949d7f, 0x828768, 0x6a6c50]), i;
    var noise = function (step) { var n = 128 / step, g = [], o = [], x, y; for (x = 0; x < n * n; x++) g.push(rnd() * 2 - 1); for (y = 0; y < 128; y++) for (x = 0; x < 128; x++) { var a = x / step | 0, b = y / step | 0, u = x / step - a, v = y / step - b, c = (a + 1) % n, d = (b + 1) % n * n; b *= n; u *= u * (3 - 2 * u); v *= v * (3 - 2 * v); o.push((g[b + a] + (g[b + c] - g[b + a]) * u) * (1 - v) + (g[d + a] + (g[d + c] - g[d + a]) * u) * v); } return o; };
    var a = noise(16), b = noise(8), c = noise(16), d = noise(32);
    T = { wob: new Float32Array(16384), lift: new Uint8Array(16384), grain: new Int8Array(16384), len: new Uint8Array(1024).map(function () { return rnd() * 256; }),
      sh: [sea].concat([50, 92, 134].map(function (k) { return sea.map(function (c) { return blend(c, 0xcce2d6, k); }); })), land: ramp([0x7ac0e2, 0x5ea8d1, 0x4e94bd, 0x3e7aa0]), paper: ramp([0xd2eaf3, 0xbcdeeb, 0xa5cdde, 0x8eb8cb]), line: 0x292818, shade: 0x142026, brown: 0x12324a, coast: 0x0e1f2b };
    for (i = 0; i < 16384; i++) { T.wob[i] = a[i] * 0.75 + b[i] * 0.35; T.lift[i] = 255 * clamp(1.05 + c[i] * 1.1, 0.25, 1); T.grain[i] = d[i] * 8 + (rnd() - 0.5) * 6; }
    return T;
  }

  function room(name, T, n) { var a = keep[name]; if (!a || a.length < n || a.length > n * 4 + 65536) a = keep[name] = new T(n); return a.fill(0, 0, n); }
  // a line in device px, without points closer than tol
  function project(S, k, off, bx, ax, by, ay, tol, P, n) {
    var L = S.L, Q = S.Q, Y = S.Y, a = S.at[k], e = S.at[k + 1] - 1, px = 0, py = 0;
    for (var i = a; i <= e; i++) { var x = bx + (L[i] + off) * Q[i] * ax, y = by + Y[i] * ay, dx = x - px, dy = y - py; if (i !== a && i !== e && dx * dx + dy * dy < tol) continue; P[n] = px = x; P[n + 1] = py = y; n += 2; }
    return n;
  }
  // where rows cross a coast: between two marks is land
  function flip(M, W, H, P, a, e) {
    for (var i = a + 2; i < e; i += 2) { var y0 = P[i - 1], y1 = P[i + 1], x0 = P[i - 2], d = (P[i] - x0) / (y1 - y0 || 1), r = Math.max(0, Math.ceil(Math.min(y0, y1) - 0.5)), n = Math.min(H, Math.ceil(Math.max(y0, y1) - 0.5)); for (; r < n; r++) { var x = Math.ceil(x0 + (r + 0.5 - y0) * d - 0.5); if (x < W) M[r * W + (x < 0 ? 0 : x)] ^= 1; } }
  }
  function fill(M, W, H) { // four cells at a time where nothing changes
    var Q = new Uint32Array(M.buffer, 0, M.length >> 2); for (var y = 0; y < H; y++) for (var i = y * W, e = i + W, v = 0; i < e;) if (!(i & 3) && i + 4 <= e && !Q[i >> 2]) { if (v) Q[i >> 2] = 0x1010101; i += 4; } else { M[i] = v ^= M[i]; i++; }
  }
  // the distance from a piece of coast to the cells round it, squared
  function near(F, gw, gh, R, x0, y0, x1, y1, r) {
    var i0 = Math.max(0, Math.ceil(Math.min(x0, x1) - R)), i1 = Math.min(gw - 1, Math.floor(Math.max(x0, x1) + R)), j0 = Math.max(0, Math.ceil(Math.min(y0, y1) - R)), j1 = Math.min(gh - 1, Math.floor(Math.max(y0, y1) + R)), ex = x1 - x0, ey = y1 - y0, l = ex * ex + ey * ey || 1e-9, dx = ex / l, dy = ey / l;
    for (var j = j0; j <= j1; j++) { var o = j * gw, ry = j - y0, t0 = ry * dy; for (var i = i0; i <= i1; i++) { var rx = i - x0, t = rx * dx + t0; if (t < 0) t = 0; else if (t > 1) t = 1; var fx = rx - t * ex, fy = ry - t * ey, d = fx * fx + fy * fy; if (r) { d = Math.sqrt(d) + r; d *= d; } if (d < F[o + i]) F[o + i] = d; } }
  }
  function flat(A, M, row, a, b, sea, land, gx, ty, gr, cy, nx) { for (var x = a; x < b; x++) { var t = gx[x] + ty + gr[cy | nx[x]]; t = t < 0 ? 0 : t > 255 ? 255 : t; A[row + x] = M[row + x] ? land[t] : sea[t]; } }
  // shallows in flat bands, pen lines on their edges
  function shore(A, M, row, l, r, F, k, gw, u, f, K, wz, gx, ty, cy, nx, sh, wob, lift, gr, line) {
    for (var i = l / u | 0; i * u < r; i++) {
      var o = k + i, a = F[o] + (F[o + gw] - F[o]) * f, b = F[o + 1] + (F[o + gw + 1] - F[o + 1]) * f; if (a > 60 && b > 60) continue; if (a > 60) a = 11.4; else if (b > 60) b = 11.4;
      for (var x = Math.max(l, i * u), e = Math.min(r, i * u + u), q = (b - a) / u, d = a + q * (x - i * u); x < e; x++, d += q) { if (M[row + x]) continue; var n = cy | nx[x], v = d + wob[n] * wz, t = gx[x] + ty + gr[n], c; if (v >= 12) continue; v = v < 0 ? 0 : v * 32 | 0; c = sh[K[v]][t < 0 ? 0 : t > 255 ? 255 : t]; v = K[v + 512]; A[row + x] = v ? blend(c, line, v * lift[n] >> 8) : c; }
    }
  }
  // a pen line, r px to each side, noted in C: up to 40 a course at sea, up to 127 a border, then a coast
  function pen(C, W, H, P, a, e, r, coast) {
    var out = (r + 0.5) * (r + 0.5), full = r > 0.5 ? (r - 0.5) * (r - 0.5) : 0, top = r > 0.5 ? 127 : 254 * r, x0 = P[a], y0 = P[a + 1];
    for (var i = Math.min(a + 2, e - 2); i < e; i += 2) {
      var x1 = P[i], y1 = P[i + 1], ex = x1 - x0, ey = y1 - y0, l = ex * ex + ey * ey || 1e-9, i0 = Math.max(0, Math.ceil(Math.min(x0, x1) - r - 1)), i1 = Math.min(W - 1, Math.floor(Math.max(x0, x1) + r)), j0 = Math.max(0, Math.ceil(Math.min(y0, y1) - r - 1)), j1 = Math.min(H - 1, Math.floor(Math.max(y0, y1) + r));
      for (var j = j0; j <= j1; j++) { var ry = j + 0.5 - y0, o = j * W; for (var k = i0; k <= i1; k++) { var rx = k + 0.5 - x0, t = (rx * ex + ry * ey) / l; if (t < 0) t = 0; else if (t > 1) t = 1; var fx = rx - t * ex, fy = ry - t * ey, d = fx * fx + fy * fy; if (d < out) { var v = coast + (d <= full ? top : Math.min(top, 127 * (r + 0.5 - Math.sqrt(d)))) | 0; if (v > C[o + k]) C[o + k] = v; } } }
      x0 = x1; y0 = y1;
    }
  }
  function ink(A, C, M, i, e, line, brown) { for (; i < e; i++) { var v = C[i]; if (v && (v > 40 || !M[i])) A[i] = v > 127 ? blend(A[i], line, (v - 127) << 1) : blend(A[i], brown, v * 190 >> 7); } }
  // the steps from land to the sea, down and left
  function inland(M, W, H) { var Q = new Uint32Array(M.buffer, 0, M.length >> 2); for (var y = H - 1; y >= 0; y--) for (var x = 0, i = y * W; x < W; x++, i++) if (M[i]) M[i] = y === H - 1 || !x ? 90 : Math.min(90, M[i + W - 1] + 1); else if (!(i & 3) && x + 4 < W && !Q[i >> 2]) { x += 3; i += 3; } }
  function shadow(A, M, row, a, b, y, up, cur, hard, soft, per, pw, len, shade) {
    for (var x = a; x < b; x++) { if (M[row + x]) { cur[x] = 0; continue; } var u = Math.min(90, up[x + 1] + 1); cur[x] = u; if (u > soft) continue; if (u <= hard) A[row + x] = blend(A[row + x], shade, 172); else { var k = (x + y) / per | 0; if (x + y - k * per < pw && u < soft * (0.5 + len[k & 1023] / 512)) A[row + x] = blend(A[row + x], shade, 118); } }
  }
  function hatch(A, M, row, a, b, y, lim, per, pw, len, wob, cy, nx, brown) {
    for (var x = a; x < b; x++) { var k = (x + y) / per | 0; if (x + y - k * per >= pw) continue; var m = M[row + x], l = len[k & 1023]; if (!m) continue; if (m < lim * (0.4 + l / 425)) A[row + x] = blend(A[row + x], brown, 103); else if (k & 1 && wob[cy | nx[x]] > 0.14 + l / 640) A[row + x] = blend(A[row + x], brown, 74); }
  }

  // The painter. o.s: device px in a css px. x = bx + lon * ax, y = by + lat * ay in css px, or V, a window in degrees. globe: Mystery's
  // projection, sheet: a flat map, both on chart paper. plain: quick, while it moves. lite: answer maps. deco: [name, lon, lat, size],
  // put: the same in css px. rose: [x0, y0, x1, y1], where a compass rose may go. when: paint in short tasks, so that a slow phone keeps
  // up with the fingers, and call this once the picture is there; until then the canvas keeps its old one, and a newer call replaces it
  function paint(cv, o, when) {
    var job = keep.job; if (job) { keep.job = 0; if (job.cv !== cv) try { job.end(); } catch (e) {} } // they share the paint box
    var S = world(o.globe), W = cv.width, H = cv.height, s = o.s || 1, g = cv.getContext("2d"), todo = [], x, y, q, v; if (!S || !W || !H) return false; tables(); clearTimeout(keep.t);
    if (o.V) { o.ax = W / s / (o.V.lon1 - o.V.lon0); o.bx = -o.V.lon0 * o.ax; o.ay = -H / s / (o.V.lat0 - o.V.lat1); o.by = -o.V.lat0 * o.ay; }
    var ax = o.ax * s, bx = o.bx * s, ay = o.ay * s, by = o.by * s, full = !o.plain, edge = o.globe || o.sheet, z = o.z = clamp(Math.sqrt(o.ax / 1.05), 1, 2.1) * (o.lite ? 0.85 : 1), m = 12 * z * s, tol = (full ? 0.36 : 1) * s * s;
    var gl = new Int32Array(H), gr = new Int32Array(H).fill(W), qy = new Float32Array(H).fill(1), seen = edge && (by + high(o.globe, 90) * ay > -5 * s || by - high(o.globe, 90) * ay < H + 5 * s); // seen: the sheet's edge
    if (edge) for (y = 0; y < H; y++) { v = (y + 0.5 - by) / ay; if (o.globe) v = latOf(v); if (v > 89.99 || v < -89.99) { gr[y] = 0; continue; } q = 180 * (qy[y] = wide(o.globe, v)) * ax; gl[y] = clamp(Math.ceil(bx - q - 0.5), 0, W); gr[y] = clamp(Math.ceil(bx + q - 0.5), 0, W); if (bx - q > -5 * s || bx + q < W + 5 * s) seen = 1; }
    var P = room("P", Float32Array, 6 * S.n + 64), co = [], bo = [], M = room("M", Uint8Array, W * H), Z = room("Z", Uint8Array, W * H), put;
    var u = Math.max(1, Math.round(1.7 * z * s)), gw = (W / u | 0) + 2, gh = (H / u | 0) + 2, F;

    // 1. lines and land. Of a coast wholly to the left only the two ends count
    todo.push(function () {
      var n = 0, off, k, a; for (off = -360; off <= 360; off += 360) for (k = 0; k < S.use.length; k++) {
        var use = S.use[k], B = S.box[k], l = B[0] + off, r = B[2] + off, left = edge && r < -180; if (use > (o.nob ? 1 : 2) || edge && l > 180) continue;
        if (o.globe) { l *= l < 0 ? 0.8707 : 0.5; r *= r > 0 ? 0.8707 : 0.5; }
        if (by + high(o.globe, B[1]) * ay < -m || by + high(o.globe, B[3]) * ay > H + m || bx + l * ax > W + m) continue; a = n;
        if (left || bx + r * ax < -m) { if (use < 2) flip(M, W, H, [-9e4, by + S.Y[S.at[k]] * ay, -9e4, by + S.Y[S.at[k + 1] - 1] * ay], 0, 4); continue; }
        n = project(S, k, off, bx, ax, by, ay, tol, P, n); if (use > 1) bo.push(a, n); else { co.push([a, n, B[4] * o.ax]); flip(M, W, H, P, a, n); }
      }
      flip(M, W, H, [-9e4, by + high(o.globe, S.south) * ay, -9e4, 9e5], 0, 4); fill(M, W, H); // Antarctica closes along the pole

    // 2. the pen
    }, function () {
      var big = Math.pow(Math.max(1, o.ax / 1.04), 0.55), i, j, r; put = (o.deco || []).map(function (d) { return [d[0], (bx + d[1] * wide(o.globe, d[2]) * ax) / s, (by + high(o.globe, d[2]) * ay) / s, d[3] * big]; });
      if (o.rose && (r = openSea(P, co, M, W, s, o.rose))) put.push(r);
      put.forEach(function (d) { if (d[0] === "rose") for (i = 0; i < 16; i++) { var c = Math.cos(i * 22.5 * RAD) * s, t = Math.sin(i * 22.5 * RAD) * s, L = []; for (j = d[3]; j < (W + H) / s; j += 9) L.push(d[1] * s + c * j, d[2] * s + t * j); pen(Z, W, H, L, 0, L.length, i % 4 ? 0.09 : 0.07, 0); } });
      for (i = 0; i < bo.length; i += 2) pen(Z, W, H, P, bo[i], bo[i + 1], 0.27 * z * s, 0);
    }, function () {
      co.forEach(function (c) { var q = c[2]; pen(Z, W, H, P, c[0], q < 1.8 ? c[0] + 2 : c[1], (q < 1.8 ? 0.8 * Math.sqrt(z) : (q < 9 ? 0.25 : q < 26 ? 0.36 : 0.47) * z) * s, 128); });
    });

    // 3. how far the sea is from a coast, on a coarse grid; an islet gets one ring. Then the land from the sea
    if (full) todo.push(function () {
      var un = u / s / z, R = 10.8 / un, i; F = room("F", Float32Array, gw * gh).fill(1e6);
      co.forEach(function (c) {
        var a = c[0], b = c[1], t = none(), j, x, y; if (c[2] < 4.5) { for (j = a; j < b; j += 2) grow(t, P[j] / u, P[j + 1] / u); x = (t[0] + t[2]) / 2; y = (t[1] + t[3]) / 2; near(F, gw, gh, R, x, y, x, y, 4.6 / un - Math.max(t[2] - t[0], t[3] - t[1]) / 2); return; }
        var px = P[a] / u, py = P[a + 1] / u; for (j = a + 2; j < b; j += 2) { var vx = P[j] / u, vy = P[j + 1] / u; if (j < b - 2 && Math.abs(vx - px) + Math.abs(vy - py) < 2.4 * s / u) continue; near(F, gw, gh, R, px, py, vx, vy, 0); px = vx; py = vy; }
      });
      for (i = 0; i < gw * gh; i++) F[i] = F[i] < 1e6 ? Math.sqrt(F[i]) * un : 99;
    }, function () { inland(M, W, H); });

    // 4. the picture, brightest at the top right
    var im = keep.im; if (!im || im.width !== W || im.height !== H) im = keep.im = g.createImageData(W, H);
    var A = new Uint32Array(im.data.buffer), fr = o.frame || [0, 0, W / s, H / s], gx = new Int16Array(W), nx = new Uint8Array(W), ox = Math.round(-o.bx) & 1023, oy = Math.round(-o.by) & 1023;
    for (x = 0; x < W; x++) { q = clamp((x / s - fr[0]) / fr[2], 0, 1); gx[x] = 255 * (0.5 * (1 - q) + 0.12 * Math.pow(Math.abs(2 * q - 1), 4)); nx[x] = (x / s + ox) & 127; }
    var K = new Uint8Array(1024), ln = [[3.2, 0.5, 0.5], [6, 0.44, 0.36], [9.2, 0.38, 0.24]].slice(0, o.lite ? 2 : 3);
    ln.forEach(function (l, n) { for (var i = 0; i < 384; i++) { var d = i / 32; if (d < l[0]) K[i] = Math.max(K[i], 3 - n); K[512 + i] = Math.max(K[512 + i], clamp(0.5 - (Math.abs(d - l[0]) * z - l[1]) * s, 0, 1) * l[2] * 255); } });
    var up = new Uint8Array(W + 1).fill(90), cur = new Uint8Array(W + 1).fill(90), per = Math.max(3, Math.round(3.1 * s)), pw = Math.max(1, Math.round(0.75 * s)), hard = Math.round(1.05 * z * s), soft = Math.round(3.3 * z * s), lim = Math.round(2.6 * z * s);
    var step = o.ax * 30 < 95 ? 30 : o.ax * 15 < 95 ? 15 : o.ax * 10 < 110 ? 10 : 5, gy = new Uint8Array(H); for (q = -90 + step; q < 90; q += step) { y = Math.floor(by + high(o.globe, q) * ay - 0.5); if (y >= 0 && y < H) gy[y] = 1; }
    var rows = function (y, end) {
      for (; y < end; y++) {
        var row = y * W, L = gl[y], E = Math.max(L, gr[y]), v = clamp((y / s - fr[1]) / fr[3], 0, 1), ty = 255 * (0.36 * v + 0.12 * Math.pow(Math.abs(2 * v - 1), 4)) | 0, cy = ((y / s + oy) & 127) << 7, n, x, q;
        flat(A, M, row, 0, L, T.paper, T.paper, gx, ty, T.grain, cy, nx); flat(A, M, row, E, W, T.paper, T.paper, gx, ty, T.grain, cy, nx); if (E <= L) continue;
        flat(A, M, row, L, E, T.sh[0], T.land, gx, ty, T.grain, cy, nx); if (full) shore(A, M, row, L, E, F, (y / u | 0) * gw, gw, u, y / u % 1, K, 1 / z, gx, ty, cy, nx, T.sh, T.wob, T.lift, T.grain, T.line);
        if (((y / s + oy) & 7) < 5) for (n = -540; n <= 540; n += step) { x = Math.floor(bx + n * qy[y] * ax); if (x >= L && x < E && !M[row + x] && (!edge || n > -180 && n < 180)) A[row + x] = blend(A[row + x], T.line, 42); }
        if (gy[y]) for (x = L; x < E; x++) if ((nx[x] & 7) < 5 && !M[row + x]) A[row + x] = blend(A[row + x], T.line, 42);
        if (full) { up.fill(90, E); shadow(A, M, row, L, E, y, up, cur, hard, soft, per, pw, T.len, T.shade); q = up; up = cur; cur = q; up.fill(90, 0, L); hatch(A, M, row, L, E, y, lim, per, pw, T.len, T.wob, cy, nx, T.brown); }
        ink(A, Z, M, row + L, row + E, T.coast, T.brown);
      }
    };
    for (v = Math.ceil(H / (when ? 6 : 1)), y = 0; y < H; y += v) todo.push(rows.bind(null, y, Math.min(H, y + v)));

    // 5. lakes, older borders, the sheet's edge, the drawings
    todo.push(function () {
      g.putImageData(im, 0, 0); keep.t = setTimeout(function () { keep = {}; }, 20000); // an iPhone's memory
      var rim = function (t) { g.beginPath(); for (var i = -180; i < 180; i++) { var f = i < 0 ? i + 90 : 90 - i, q = i < 0 ? 1 : -1; g.lineTo(bx + q * (180 * wide(o.globe, f) * ax + t), by + high(o.globe, f) * ay - t * f / 90); } g.closePath(); };
      g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.lineJoin = "round";
      if (o.over) { g.save(); if (seen) { rim(0); g.clip(); } o.over(g); g.restore(); }
      if (seen) [["#14110d", 4.5, 0], ["#F1E8D0", 2.3, 0], ["#2b3a38", 2.3, 8 * s]].forEach(function (c) { rim(1.75 * s); g.strokeStyle = c[0]; g.lineWidth = c[1] * s; g.setLineDash(c[2] ? [c[2], c[2]] : []); g.stroke(); });
      g.restore(); put.concat(o.put || []).forEach(function (d) { stamp(g, d[0], d[1] * s, d[2] * s, d[3] * s / 50); });
    });
    job = { cv: cv, end: function () { while (todo.length) todo.shift()(); if (when) when(); } }; if (!when) { job.end(); return true; }
    keep.job = job; (function next() { if (keep.job !== job) return; todo.shift()(); if (todo.length) setTimeout(next, 0); else { keep.job = 0; when(); } })(); return true;
  }
  // a rose in the widest open sea of r, or nothing
  function openSea(P, co, M, W, s, r) {
    var best = 14, at = null; for (var y = r[1] + 14; y < r[3]; y += 6) for (var x = r[0] + 14; x < r[2]; x += 6) if (!M[(y * s | 0) * W + (x * s | 0)]) {
      var d = Math.min(x - r[0], r[2] - x, (y - r[1]) * 0.7, r[3] - y); co.forEach(function (c) { for (var j = c[0]; j < c[1] && d > best; j += 6) d = Math.min(d, Math.hypot(P[j] / s - x, P[j + 1] / s - y) - 11); });
      if (d > best) { best = d; at = ["rose", x, y + 2, Math.min(26, d + 3)]; }
    } return at;
  }
  // plain while the map moves, in full when it rests. look: what to paint
  function live(cv, look, moving) {
    var w = cv.clientWidth, h = cv.clientHeight, s = Math.min(2, window.devicePixelRatio || 1, Math.sqrt(4e6 / (w * h || 1))), go = function (quick) {
      cv.mxFrame = 0; var o = look(w, h), key = JSON.stringify([w, h, s, world().n, o, !!quick]), W = Math.round(w * s), H = Math.round(h * s); if (cv.mxKey === key) return; cv.mxKey = key;
      if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; } o.s = s; o.plain = quick; paint(cv, o);
    };
    clearTimeout(cv.mxRest); if (!on() || !w || !h || !world()) { cv.mxKey = 0; return false; }
    if (moving) { cv.mxFrame = cv.mxFrame || requestAnimationFrame(go); cv.mxRest = setTimeout(go, 130); } else go(); return true;
  }

  // Layers of "fill, line, width, least size|path", about 100 units wide round 0,0 (pin and flag stand there). "*": the colour asked for
  var INK = { i: "#1c2a2a", k: "#14110d", c: "#F6EEDC", p: "#E3D3A8", q: "#b9a67c", r: RUST, w: "#7a5230", v: "#a8713c", o: "#cda55a", g: GREEN, h: "#7d9a5a", t: "#3f5f5c", u: "#2b4a4b", s: "#a9c1b3", x: "#F6EEDC8c", z: "#14110d47", y: "#ffffff6b" };
  var ART = {
    ship: "-i 1.5|M-58 33c4-4 8-4 12-1 3 2 7 2 11 0m69-1c4 3 8 3 12 1 4-3 8-3 12 0m-102 8c5-3 9-2 13 0m11-2c6 3 12 3 18 1m14 2c6-3 12-3 18-1~wk 1.7|M-41-5c6 4 13 6 19 7l1 7c6 2 13 3 20 3h12l2-6c7-1 14-2 21-5l2 4c5 0 11-2 15-6-1 7-6 12-12 14-2 8-6 14-11 18-4-3-8-3-12 0-4 3-8 3-12 0-4-3-8-3-12 0-4 3-8 3-12 0-3-2-6-2-9-1-7-7-10-20-12-35z~v-|M-39 4c15 11 47 15 77 9l-2 6c-26 5-56 1-73-7z~-k 1|M-39 4c15 11 47 15 78 9m-76-1c17 8 47 12 73 7~-k 0.8 0.5|M-35 19c15 7 43 10 67 6~k-|M-26 13l3 1v3l-3-1zm10 3h3v3h-3zm10 1 3 1v3l-3-1zm10 1h4v3h-4zm11-1h3v3h-3zm10-2h3v3h-3z~ok 0.7 0.5|M-37-1l3 2v3l-3-1zm5 3 4 1v3l-3-1z~-k 2|M-27 2l-1-36m25 46-1-65m26 58v-44m15 43 23-15~-k 0.6 0.5|M-4-52l26 15 37 26m-63-41-24 19-13 27m26 16 10-48 12 50m7-7 8-35 9 32~ck 1.5|M-19-16c10 1 18 1 31-1 8 8 8 18 1 26-8-4-19-5-29-1 6-8 5-17-3-24z~ck 1.5|M-14-38c7 1 13 1 21-1 7 6 8 15 4 20-8-3-18-2-27 1 6-6 7-14 2-20z~ck 1.4|M-10-51c4 1 7 1 12 0 5 3 6 8 4 11-6-2-12-2-18 0 4-3 4-7 2-11z~ck 1.5|M12-14c7 1 13 1 20-1 7 6 7 14 2 19-7-3-14-3-21 0 4-6 4-13-1-18z~ck 1.5|M14-33c6 1 11 1 16 0 6 4 7 11 3 16-6-2-13-2-20 0 4-5 5-11 1-16z~ck 1.5|M-41-8l22-25c5 10 5 22 3 31-8-4-16-6-25-6z~ck 1.3|M38-12l18 2c-5 4-11 7-18 8 2-3 2-6 0-10z~p-|M-15 8c6-8 5-17-2-24l5 1c6 6 7 15 2 21zm1-27c6-6 6-13 2-19l4 1c4 5 4 11-1 17zm28 22c4-6 4-12-1-17h4c5 5 5 11 1 16zm0-21c5-4 5-10 2-14h4c2 4 2 10-1 13z~-q 0.8 0.5|M-2-15c7 7 7 14 3 21m-2-43c5 5 6 11 3 16m21 7c5 6 5 11 2 16m-3-34c5 4 5 9 3 13m-57 1c5 4 6 8 5 11~rk 1.1|M-4-53c5-6 11 1 17-2 5-3 9-1 14-2-4 5-9 6-13 5-7 4-15-1-18 3z~rk 1.1|M22-39c4-4 8 1 13-2 3-1 5 0 8 0-3 3-6 4-10 4-4 2-8-1-11 2z",
    whale: "-i 1.5|M-58 19c4-3 8-3 12-1 3 2 5 2 8 0m82 0c4 3 8 3 12 0m-96 7c5-2 10-2 14 0m18 0c6-3 12-3 17 0m17 1c5-3 10-3 14-1~ti 1.7|M-40 18c6-13 20-20 33-18 2-3 5-5 10-6-1 3-1 7 1 9 8 4 13 9 16 15-5 3-9 3-13 0-4-3-8-3-12 0-4 3-8 3-12 0-4-3-8-3-12 0-4 2-8 2-11 0z~ti 1.7|M23 18c4-9 6-19 4-27-8-2-17-9-19-20 9-3 18 0 23 8 3-8 11-13 20-11 0 11-8 19-16 22 0 9 2 20 7 28-3 2-6 2-10 0-3-2-6-2-9 0z~-s 1.5|M33-10c-1 10 1 19 5 26m-4-36c4-5 8-9 14-9m-76 34c8-4 16-4 23-2~-i 0.9|M25 15l5-6m-4 0 4-4m-2-2 3-2m-3-3 3-3m-20-20 6-4m-3 8 8-6m-5 10 8-7m-4 9 8-5m-66 36 5-6m-1 5 8-8m-3 7 8-8m-1 8 7-7~-c 2.6|M-28 2c1-10-3-17-10-19-3 0-5 3-3 5m15 13c0-11 4-19 12-20 3 0 4 3 3 5m-16 11-1-18~-i 1.1|M-28 2c1-10-3-17-10-19-3 0-5 3-3 5m15 13c0-11 4-19 12-20 3 0 4 3 3 5m-16 11-1-18",
    serpent: "-i 1.5|M-62 21c4-3 8-3 12-1m104 0c4 3 8 3 12 0m-110 7c5-2 10-2 14 0m20 0c6-3 12-2 17 0m21 1c5-3 10-3 14-1~gi 1.6|M44 20c-1-11 3-21 11-24 0-4 2-9 6-11 2 4 1 9-2 12 4 0 8 2 9 6-4 1-8 1-11-2-5 3-6 11-6 19-2 1-5 1-7 0z~gi 1.6|M16 20c-1-17 5-27 14-27 9 0 14 10 13 27-2 1-5 1-8 0 1-12-1-19-5-19-4 0-7 7-6 19-3 1-5 1-8 0z~gi 1.6|M-19 20c-1-22 7-36 17-36 11 0 18 14 17 36-3 2-6 2-10 0 2-16-2-26-7-26-5 0-9 10-8 26-3 2-6 2-9 0z~gi 1.6|M-47 20c0-11 9-18 10-28 1-7-2-10-7-10-4 1-8 3-13 2 2-2 4-4 8-5-4-1-8-2-13-5 4-6 11-10 18-9 12 1 18 11 17 24 0 11-9 20-9 31-3 2-7 2-11 0z~ri 1.3|M-33-31c1-6 6-10 12-10-2 4-2 7-2 11 4-1 6 0 8 2-4 2-6 4-7 8 3 0 5 2 6 4-4 0-7 1-10 3 0-7-2-14-7-18z~ri 1.1|M-15-7l-5-6 9 1-2-7 8 3 3-6 4 7 7-4-2 7h8l-4 5c-6-11-20-11-26 0zm35 5-3-4 6 1v-6l5 4 4-5 1 6 6-3v6c-6-6-15-5-19 1z~ci 1.2|M-46-28a1.5 1.5 0 1 0 0 3 1.5 1.5 0 1 0 0-3z~-h 1.6|M-39-32c6 3 9 9 9 17m24 2c2-2 6-2 9 0 4 2 7 8 8 15m16-7c6-1 11 4 13 11~-i 0.9|M-45 13l6-5m-4 0 5-5m-3-1 6-5m-3-1 6-5m14 21 6-6m-6-1 7-6m-6-1 9-7m25 22 5-5m-5-2 7-5m-4-2 7-5m18 20 5-4m-3-2 4-5",
    pin: "*k 1.6|M0 0c-2.2-6-9-10.4-9-17.6a9 9 0 1 1 18 0c0 7.2-6.8 11.6-9 17.6z~z-|M-7.6-20.6c-1.4 6.6 4.2 11.6 7.2 17.6-1-5-4.8-10-3.8-17 .6-2.8 2.2-4.8 4.2-5.6-3.6-.2-6.6 2-7.6 5z~-y 1.5|M2.6-24.4c3.2 1 4.8 3.8 4.6 7.2~ck 1.2|M0-21a3.4 3.4 0 1 0 0 6.8 3.4 3.4 0 1 0 0-6.8z",
    flag: "-k 3.8|M0 0l.6-33~-v 1.4|M0-1l.6-31.4~*k 1.6|M.6-32.4c5.4-3.2 9.4 3.4 18-.2l-2.8 6.6 3 6.4c-7.8 3.2-11.8-2.8-18 .2z~y-|M2.2-31c4.2-1.6 8.2 2.6 13.6 1l-1.2 2.6c-4.6 1.4-8.6-2.2-12.4-.8z~ok 1.1|M.6-36a1.9 1.9 0 1 0 0 3.8 1.9 1.9 0 1 0 0-3.8z~ck 1.3|M0-2.4a2.4 2.4 0 1 0 0 4.8 2.4 2.4 0 1 0 0-4.8z",
    mark: "-k 5.6|M0-11a11 11 0 1 0 0 22 11 11 0 1 0 0-22zm0-6v5m0 29v-5m-17-12h5m29 0h-5~-r 2.8|M0-11a11 11 0 1 0 0 22 11 11 0 1 0 0-22zm0-6v5m0 29v-5m-17-12h5m29 0h-5~rk 1.3|M0-2.6a2.6 2.6 0 1 0 0 5.2 2.6 2.6 0 1 0 0-5.2z"
  };
  function rose() {
    var L = [], at = function (r, a) { return (r * Math.sin(a * RAD)).toFixed(1) + " " + (-r * Math.cos(a * RAD)).toFixed(1); }, ring = function (r) { return "M0-" + r + "A" + r + " " + r + " 0 1 0 0 " + r + "A" + r + " " + r + " 0 1 0 0-" + r + "Z"; }, t = "", i;
    for (i = -5; i < 355; i += 20) t += "M" + at(37, i) + "A37 37 0 0 1 " + at(37, i + 10) + "L" + at(33.5, i + 10) + "A33.5 33.5 0 0 0 " + at(33.5, i) + "Z";
    L.push("xi 1.5|" + ring(37), "i-|" + t, "-i .9|" + ring(33.5), "-i .8 1|" + ring(19));
    [[8, 22.5, 30, 16, 9, "i .9", "t"], [4, 45, 38, 30, 11, "i 1.1", "u"], [4, 0, 49, 45, 11, "k 1.3", "r"]].forEach(function (p) { var a = "", b = ""; for (var i = 0; i < p[0]; i++) { var d = i * 360 / p[0] + p[1], m = "L" + at(p[2], d); a += "M0 0L" + at(p[4], d - p[3]) + m + "Z"; b += "M0 0" + m + "L" + at(p[4], d + p[3]) + "Z"; } L.push("c" + p[5] + "|" + b, p[6] + p[5] + "|" + a); });
    L.push("ok 1.3|" + ring(4.6), "k-|" + ring(1.3), "i-|M-5.4-53V-65.4H-2.5L2.6-57.8V-65.4H5.4V-53H2.6L-2.6-60.8V-53Z"); return L.join("~");
  }
  function art(name) { var a = ART[name] || rose(); if (a.split) a = ART[name] = a.split("~").map(function (t) { var i = t.indexOf("|"), h = t.slice(0, i).split(" "); return { f: h[0].charAt(0), l: h[0].charAt(1), w: +h[1] || 0, min: +h[2] || 0, d: t.slice(i + 1) }; }); return a; }
  // k: device px to a unit
  function stamp(g, name, x, y, k, colour) {
    g.save(); g.setLineDash([]); g.lineJoin = g.lineCap = "round"; g.globalAlpha = colour || name === "mark" ? 1 : 0.88; g.setTransform(k, 0, 0, k, x, y);
    art(name).forEach(function (l) { if (l.min > k) return; var p = l.p = l.p || new Path2D(l.d); if (l.f !== "-") { g.fillStyle = l.f === "*" ? colour : INK[l.f]; g.fill(p); } if (l.l !== "-") { g.strokeStyle = INK[l.l]; g.lineWidth = Math.max(l.w, 0.55 / k); g.stroke(p); } }); g.restore();
  }
  // the pins in the SVG v (a canvas gets one). list: ["line", from, to], ["pin" or "flag", point in css px, colour, size, class, words].
  // Under the arrow keys a pin slides, it doesn't drop again at every step
  function pins(v, list) {
    if (v.getContext) { var cv = v, r = "http://www.w3.org/2000/svg"; v = cv.mxPins; if (!v) { v = cv.mxPins = document.createElementNS(r, "svg"); v.setAttribute("class", "mx-pins"); v.setAttribute("aria-hidden", "true"); cv.parentNode.insertBefore(v, cv.nextSibling); } v.setAttribute("style", "position:absolute;overflow:visible;pointer-events:none;left:" + (cv.offsetLeft + cv.clientLeft) + "px;top:" + (cv.offsetTop + cv.clientTop) + "px;width:" + cv.clientWidth + "px;height:" + cv.clientHeight + "px"); }
    var first = !v.querySelector(".mx-ring"), key = window.event && event.type === "keydown"; v.innerHTML = list.map(function (p) {
      var x = p[1][0].toFixed(1), y = p[1][1].toFixed(1), flag = p[0] === "flag", out = "", body = "", d = '" d="M' + x + " " + y + "L" + p[2][0] + " " + p[2][1] + '"/>'; if (p[0] === "line") return '<path class="mx-pin-l0' + d + '<path class="mx-pin-l' + d;
      art(p[0]).forEach(function (l) { if (l.f === "*") out += l.d; body += '<path d="' + l.d + '" fill="' + (l.f === "-" ? "none" : l.f === "*" ? p[2] : INK[l.f]) + '"' + (l.l === "-" ? "" : ' stroke="' + INK[l.l] + '" stroke-width="' + l.w + '"') + "/>"; });
      return (flag ? '<circle class="mx-ring' + (first ? " new" : "") + '" cx="' + x + '" cy="' + y + '" r="14" fill="none" stroke="#A8442E" stroke-width="2.6"/>' : "") + '<g class="mx-pin ' + (p[4] || "").replace(key && "mx-drop", "") + '" transform="translate(' + x + " " + y + ") scale(" + p[3] + ')"><path class="mx-pin-s" transform="matrix(1 0 .24 .9 0 0)" d="' + out + (flag ? "M0 0L.6-33" : "") + '"/><g class="mx-pin-b">' + body + "</g></g>" + (p[5] ? '<text class="mk-km" x="' + (+x + 11) + '" y="' + (y - 13) + '">' + p[5] + "</text>" : "");
    }).join("");
  }
  function pair(a, b, cls) { return [a && b && ["line", a, b], b && ["flag", b, GREEN, 0.86], a && ["pin", a, RUST, 0.95, cls]].filter(Boolean); }

  // Mystery. P: its projection, T: its zoom, m: [margin, margin, width, height] of the view, inner: an older map's borders
  function round(cv, P, k, x, y, s, inner, lakes, o, when) {
    var c = P.scale() * RAD * k, t = P.translate(); o.globe = 1; o.s = s; o.ax = c; o.ay = -c; o.bx = t[0] * k + x; o.by = t[1] * k + y; o.nob = !!inner;
    o.over = function (g) { if (o.first) o.first(g); g.setTransform(s * k, 0, 0, s * k, s * x, s * y); g.lineWidth = 0.55 * o.z / k; if (inner) { g.strokeStyle = "#4a3212bd"; g.stroke(inner); } if (lakes) { g.fillStyle = "#a5c0b1"; g.fill(lakes); g.strokeStyle = "#2b1f0e"; g.stroke(lakes); } };
    return paint(cv, o, when);
  }
  // on the paper round a world map, or in its corners. top: the paper above it, put: where a point of the view lies now
  function corners(top, w, h, q, put) { var r = Math.min(46, top * 0.35), z = Math.min(36, top * 0.33), t = top > 66 ? 1 : Math.min(0.74, top * 0.0091 + Math.min(w, h * 1.95) * 0.0013), l = []; (top > 74 ? [["rose", 42, Math.min(46, top * 0.5), 27], ["ship", w * 0.68, top * 0.5, r]].concat(top > 116 || w > 460 ? [["serpent", w * 0.44, h - Math.min(top * 0.71, top - 8 - z), z]] : []) /* clear of the world's rim, and on a phone of the year picker */ : [["rose", 44 * t, 46 * t, 30 * t], ["ship", w - 42 * t, 42 * t, 28 * t]]).forEach(function (d) { l.push([d[0]].concat(put(d[1], d[2]), d[3] * q)); }); return l; }
  function globe(cv, P, T, m, s, inner, lakes, when) {
    if (!on()) { if (keep.job && keep.job.cv === cv) keep.job = 0; return false; } var k = T.k, x = m[0] + T.x, y = m[1] + T.y; cv.classList.add("mx-globe");
    return round(cv, P, k, x, y, s, inner, lakes, { frame: m, deco: k < 1.9 ? [] : SEA, put: corners(P.translate()[1] - high(1, 90) * RAD * P.scale(), m[2], m[3], Math.min(k, 1.6), function (a, b) { return [x + a * k, y + b * k]; }) }, when);
  }
  // [point, distance]; a pin on the answer makes room for its flag
  function apart(was, at, h) { return was.map(function (p) { return [at(p.ll), p.d]; }).filter(function (p) { return !h || Math.hypot(p[0][0] - h[0], p[0][1] - h[1]) > 7; }); }
  // was: the pins, next: the one being placed, home: the answer once it is over, hue and far: a distance's colour and words
  function marks(v, at, was, next, home, hue, far) {
    if (!on()) return false; var h = home && at(home), w = apart(was, at, h), l = h ? w.map(function (p) { return ["line", p[0], h]; }) : []; w.forEach(function (p) { l.push(["pin", p[0], hue(p[1]), 0.84, "", far(p[1])]); });
    if (h) l.push(["flag", h, GREEN, 0.95]); if (next) l.push(["pin", at(next), RUST, 1.08, "mk-new" + (v.mxNext === next ? "" : " mx-drop")]); v.mxNext = next; pins(v, l); return true;
  }
  // the small map on the finish
  function mini(cv, P, land, was, home, hue, lakes) {
    if (!on()) return false; var s = cv.width / (cv.clientWidth || 330), g = cv.getContext("2d"), h = P(home), draw = function (p, c, w, d) { g.strokeStyle = c; g.lineWidth = w * s; g.setLineDash(d ? [d * s, d * s] : []); g.stroke(p); }, ways = new Path2D();
    if (!round(cv, P, 1 / s, 0, 0, s, null, lakes, { lite: 1, first: function () { draw(land, "#F6EEDC", 3.4); g.fillStyle = "#b8573c"; g.fill(land); draw(land, "#2b130c", 1.1); } })) return false;
    was = apart(was, P, h); was.forEach(function (p) { ways.moveTo(p[0][0], p[0][1]); ways.lineTo(h[0], h[1]); }); g.save(); g.lineCap = "round"; draw(ways, "#F6EEDC80", 4.2); draw(ways, "#14110d", 1.8, 5); g.restore();
    was.forEach(function (p) { stamp(g, "pin", p[0][0], p[0][1], 0.74 * s, hue(p[1])); }); stamp(g, "flag", h[0], h[1], 0.82 * s, GREEN); return true;
  }
  // each step in a task of its own; the small picture is there so that the browser has the loops fast before the big one
  function warm(cb) { var jobs = [world, tables, function () { if (document.getElementById("mapCv")) world(1); }, function () { var c = document.createElement("canvas"); c.width = 96; c.height = 66; paint(c, { V: { lon0: -30, lon1: 60, lat0: 70, lat1: 0 } }); }, cb]; (function next() { var j = jobs.shift(); if (j) { j(); setTimeout(next, 0); } })(); }
  window.MXChart = { warm: warm, paint: paint, live: live, on: on, pins: pins, pair: pair, globe: globe, corners: corners, marks: marks, mini: mini, sea: SEA };
})();
