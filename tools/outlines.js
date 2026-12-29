// Finer outlines for Bahrain and Micronesia's main island (item W8). The site's map (world.js) is Natural Earth's 1:50m map, which draws
// Bahrain with 13 points and Pohnpei with 11; the same maker's 1:10m map has 46 and 49. Both are in the public domain, and both come
// from the npm package world-atlas 2.0.2. Only these two lines change: neither touches another country, and no island is added
// (Mystery's shape clue would shrink to two specks if it showed Kosrae, 550 km away, too).
// usage: npm pack world-atlas@2.0.2, unpack it, then node tools/outlines.js <package>/countries-10m.json
// It writes world.js and world-lite.js. Running it again changes nothing.
const fs = require("fs"), path = require("path"), R = path.join(__dirname, ".."), src = process.argv[2];
if (!src) { console.error("usage: node tools/outlines.js <world-atlas>/countries-10m.json"); process.exit(1); }
const PICK = [["048", "Bahrain", [50.55, 26.03]], ["583", "Micronesia", [158.21, 6.88]]]; // a point on the island meant
const lines = (T) => { const [kx, ky] = T.transform.scale, [tx, ty] = T.transform.translate; return T.arcs.map((a) => { let x = 0, y = 0; return a.map(([dx, dy]) => [(x += dx) * kx + tx, (y += dy) * ky + ty]); }); };
const inside = (r, [x, y]) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > y !== r[j][1] > y && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
const turn = (r) => r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0); // which way round the line runs: d3 fills the world outside it if this flips
const rings = (T, id) => { const g = T.objects.countries.geometries.find((x) => x.id === id); return (g.type === "Polygon" ? [g.arcs] : g.arcs).map((p) => p[0]); };
const fine = JSON.parse(fs.readFileSync(src, "utf8")), FL = lines(fine);
for (const f of ["world.js", "world-lite.js"]) {
  const file = path.join(R, f), text = fs.readFileSync(file, "utf8"), i = text.indexOf("{"), j = text.lastIndexOf("}") + 1, T = JSON.parse(text.slice(i, j)), [kx, ky] = T.transform.scale, [tx, ty] = T.transform.translate, L = lines(T), said = [];
  if (JSON.stringify(T) !== text.slice(i, j)) throw new Error(f + " would not come back as it was");
  for (const [id, name, at] of PICK) {
    const old = rings(T, id).find((r) => r.length === 1 && inside(L[r[0] < 0 ? ~r[0] : r[0]], at)), now = rings(fine, id).find((r) => inside(r.flatMap((k) => (k < 0 ? FL[~k].slice().reverse() : FL[k])), at));
    if (!old || old[0] < 0 || !now) throw new Error(name + ": no single line round the point given");
    if (T.objects.countries.geometries.some((g) => g.id !== id && new RegExp("(^|[^0-9])(" + old[0] + "|-" + (old[0] + 1) + ")([^0-9]|$)").test(JSON.stringify(g.arcs || [])))) throw new Error(name + ": its line is shared with another country");
    const pts = now.reduce((o, k) => { const a = k < 0 ? FL[~k].slice().reverse() : FL[k]; return o.concat(o.length ? a.slice(1) : a); }, []).map(([x, y]) => [Math.round((x - tx) / kx), Math.round((y - ty) / ky)]).filter((p, k, a) => !k || p[0] !== a[k - 1][0] || p[1] !== a[k - 1][1]);
    const back = pts.map(([x, y]) => [x * kx + tx, y * ky + ty]); if (pts.length < 8 || Math.sign(turn(back)) !== Math.sign(turn(L[old[0]])) || !inside(back, at)) throw new Error(name + ": the new line is broken in " + f);
    said.push(name + " " + T.arcs[old[0]].length + " -> " + pts.length + " points"); let px = 0, py = 0; T.arcs[old[0]] = pts.map(([x, y]) => { const d = [x - px, y - py]; px = x; py = y; return d; });
  }
  fs.writeFileSync(file, text.slice(0, i) + JSON.stringify(T) + text.slice(j)); console.log(f + ": " + said.join(", "));
}
