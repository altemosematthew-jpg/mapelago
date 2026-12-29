#!/usr/bin/env python3
"""Ink & Lantern: the drawings. One comic panel per game (ink/art/<id>.svg: headers, home cards, shared pictures) and the
home page's scene (inside index.html; tools/inkscene.py).

    python3 tools/ink-art.py             draws everything
    python3 tools/ink-art.py city scene  only these

Drawn in code with the pen in tools/inkpen.py: hand-placed paths that come out a little uneven, ink that runs heavier on
the shadow side, hatching away from one warm light at the top right. Country shapes are the real outlines from
world-lite.js, to one scale within a picture; they never have faces. Fixed seeds, so a second run changes nothing.
"""
import gzip, json, math, os, random, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True
from inkpen import CREAM, INK, Pen, flat, fmt, parse, tag, tf, write

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
OUT = os.environ.get("OUT") or os.path.join(ROOT, "ink", "art")
K = 5  # panels are written five times as large, in whole numbers, inside a scale(.2)
PAPER, PAPER2, PAPER3 = "#E3D3A8", "#CDB98E", "#F6EEDC"
RUST, RUST2, OCH, OCH2, OCH3 = "#A8442E", "#7a3021", "#dab66b", "#b98f48", "#8C6B30"
WOOD, WOOD3 = "#8a5a2b", "#5a3a1e"
SEA1, SEA2, SEA3, SEA4, SEA5, SEA6 = "#9FB39A", "#7E9C93", "#6b8a84", "#3f5f5c", "#2b4a4b", "#1d3236"
GRN, GRN2, LAMP, DUSK, NIGHT2 = "#7d9a5a", "#4f6b38", "#F3C46B", "#22343a", "#2a2f33"


# ---- the world's own outlines ------------------------------------------------------------------------------------------
_W = {}


def world():
    if not _W:
        t = open(os.path.join(ROOT, "world-lite.js"), encoding="utf8").read(); w = json.loads(t[t.index("{"):t.rindex("}") + 1])
        (sx, sy), (tx, ty) = w["transform"]["scale"], w["transform"]["translate"]; _W["arcs"] = []
        for a in w["arcs"]:
            x = y = 0; q = []
            for d in a: x += d[0]; y += d[1]; q.append((x * sx + tx, y * sy + ty))
            _W["arcs"].append(q)
        _W["geo"] = {g["properties"]["name"]: g["arcs"] if g["type"] == "MultiPolygon" else [g["arcs"]] for g in w["objects"]["countries"]["geometries"]}
    return _W


def ring_of(arcs):
    A, r = world()["arcs"], []
    for k in arcs: q = A[k] if k >= 0 else A[~k][::-1]; r += q if not r else q[1:]
    return r


def area(r): return abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(r, r[1:] + r[:1]))) / 2


def thin(r, n):
    """The outline with only its n most telling points."""
    r = r[:-1] if r[0] == r[-1] else list(r); T = lambda a, b, c: abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]))
    while len(r) > n: k = min(range(len(r)), key=lambda i: T(r[i - 1], r[i], r[(i + 1) % len(r)])); r.pop(k)
    return r


def line(r, close=True): return [("M", *r[0])] + [("L", *p) for p in r[1:]] + ([("Z",)] if close else [])


def land(name, n, mm):
    """A country's largest piece with n points, centred on 0 0, mm units to 1,000 km."""
    best = max((ring_of(p[0]) for p in world()["geo"][name]), key=area); c = math.cos(math.radians(sum(q[1] for q in best) / len(best)))
    r = [(x * c * mm * .11132, -y * mm * .11132) for x, y in thin(best, n)]; xs, ys = [q[0] for q in r], [q[1] for q in r]; cx, cy = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
    return line([(x - cx, y - cy) for x, y in r])


def thin_line(p, tol):
    """An open line without the points that tell less than tol (twice the area they span); its ends stay."""
    p = list(p); T = lambda a, b, c: abs((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]))
    while len(p) > 2:
        k = min(range(1, len(p) - 1), key=lambda i: T(p[i - 1], p[i], p[i + 1]))
        if T(p[k - 1], p[k], p[k + 1]) > tol: break
        p.pop(k)
    return p


def shores(names, proj, tol):
    """The countries named, joined into one land: closed shores, and the borders inside. proj(lon, lat) -> x, y."""
    W, use = world(), {}
    for n in names or W["geo"]:
        for poly in W["geo"][n]:
            for r in poly:
                for k in r: use.setdefault(k if k >= 0 else ~k, []).append(k)
    q = {i: thin_line([proj(*p) for p in W["arcs"][i]], tol) for i in use}; edge = [q[i] if v[0] >= 0 else q[i][::-1] for i, v in use.items() if len(v) == 1]; rings = []
    key = lambda p: (round(p[0], 4), round(p[1], 4)); start = {}
    for e in edge: start.setdefault(key(e[0]), []).append(e)
    while any(start.values()):
        r = list(next(v for v in start.values() if v).pop())
        while key(r[-1]) != key(r[0]) and start.get(key(r[-1])): r += start[key(r[-1])].pop()[1:]
        rings.append(r)
    return rings, [q[i] for i, v in use.items() if len(v) > 1]


def crop(r, x0, y0, x1, y1):
    """A closed outline cut to a box."""
    for ax, v, sgn in ((0, x0, 1), (0, x1, -1), (1, y0, 1), (1, y1, -1)):
        o = []
        for a, b in zip(r, r[1:] + r[:1]):
            ia, ib = (a[ax] - v) * sgn >= 0, (b[ax] - v) * sgn >= 0
            if ia: o.append(a)
            if ia != ib: t = (v - a[ax]) / (b[ax] - a[ax]); o.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
        r = o
        if not r: break
    return r


def span(p, x):
    v = [y1 + (x - x1) * (y2 - y1) / (x2 - x1) for (x1, y1), (x2, y2) in zip(p, p[1:]) if (x1 <= x) != (x2 <= x)]
    return (min(v), max(v)) if v else None


def settle(items, deck, mm):
    """Countries let down one by one, each until it touches the deck or the pile. items: (name, x, turn, colour)."""
    done = []
    for name, x, turn, c in items:
        d = tf(land(name, 20, mm), rot=turn); p = flat(d, 1)[0]; best, X = None, min(q[0] for q in p) + .15
        while X < max(q[0] for q in p):
            low = span(p, X)
            if low:
                y = min([deck(X + x)] + [t[0] for t in (span(q, X + x) for q in done) if t]); best = y - low[1] if best is None else min(best, y - low[1])
            X += .3
        d = tf(d, dx=x, dy=best + .35); done.append(flat(d, 1)[0]); yield d, c


# ---- one panel ---------------------------------------------------------------------------------------------------------
class Art(Pen):
    """A panel of 120 by 84. p() draws a path, inked 1 wide unless told otherwise; h() hatches inside one."""
    def __init__(s, seed, title, light=(.92, .05, .9), wob=.45):
        super().__init__(seed, wob, K, 11); s.o, s.title, s.light, s.n, s.defs = [], title, light, 0, ""

    def raw(s, x, fill=None, w=1, c=None, o=None):
        s.o.append(tag("path", d=x, fill=fill, w=None if w in (0, 1) else w * K, stroke="none" if w == 0 else c, o=o)); return s

    def p(s, d, fill=None, w=1, c=None, o=None, heavy=0, wob=None, **t):
        """heavy: the ink runs thicker along the lower left by this much, as if the pen were pressed there."""
        x = s.d(d, wob, **t)
        if not heavy: return s.raw(x, fill, w, c, o)
        i = "abcdefghijklmnopqrstuvwxyz"[s.n]; s.n += 1; W = "" if w == 1 else ' stroke-width="%s"' % fmt(w * K)
        s.o.append('<use href="#%s" x="%s" y="%s" fill="%s"/><g fill="%s"%s><path id="%s" d="%s"/></g>' % (i, fmt(-heavy * K), fmt(heavy * K * 1.1), INK, fill, W, i, x)); return s

    def h(s, d, gap=1.6, w=.5, o=.75, c=None, ang=-45, **k):
        x = s.hatch(d, gap, ang, **k); return s.raw(x, None, w, c, o) if x else s

    def ringed(s, cx, cy, rx, ry=None, fill=None, w=1, c=None, o=None, k=11, rough=.025): return s.raw(s.ring(cx, cy, rx, ry, k, rough), fill, w, c, o)

    def group(s, draw, tr):
        G, s.o = s.o, []; draw(); G.append(tag("g", tr=tr, _="".join(s.o))); s.o = G; return s

    def svg(s, base):
        f = Pen(s.seed + 90, .35, K, 14); L = lambda d, w: tag("path", d=f.d(d), w=w * K)
        frame = L("M1.500 3L60 2.400L118.500 2.200", 2.2) + L("M117.400 1.300L117.600 42L117.900 82.600", 2.4) + L("M119 81.400L60 81.800L1.300 81.600", 2.4) + L("M3 83L2.600 42L2.500 1.300", 2.2)
        cx, cy, r = s.light
        return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 84" role="img" aria-label="%s"><defs><radialGradient id="L" cx="%s" cy="%s" r="%s"><stop offset="0" stop-color="%s" stop-opacity=".55"/><stop offset=".45" stop-color="%s" stop-opacity=".13"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>'
                '<clipPath id="C"><path d="M2.6 2.6h114.8v78.8H2.6z"/></clipPath>%s</defs><g clip-path="url(#C)"><path fill="%s" d="M0 0h120v84H0z"/><g transform="scale(.2)" fill="none" stroke="%s" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">%s</g><path fill="url(#L)" d="M0 0h120v84H0z"/></g>'
                '<g transform="scale(.2)" fill="none" stroke="%s" stroke-linecap="round">%s</g></svg>\n') % (s.title, fmt(cx, 2), fmt(cy, 2), fmt(r, 2), LAMP, LAMP, s.defs, base, INK, "".join(s.o), CREAM, frame)


# ---- things that turn up more than once --------------------------------------------------------------------------------
def turtle(a, x, y, k=1):
    """The turtle on its way, seen from the side, its chart shell on its back; about 42 wide at k=1."""
    t = dict(sx=k, dx=x, dy=y)
    a.p("M3 13Q-1 14 -3 17Q1 17 5 15Z", GRN, .7, **t)
    a.p("M8 14C6 17 5 19 5 22H11C11 19 12 17 14 15ZM22 14C22 17 23 19 24 22H30C29 18 28 16 26 13Z", GRN2, .8, **t)
    a.p("M25 12C28 12 30 9 31 6C32 2 37 1 40 3.500C42 5.500 41 8.500 37.500 9C36 13 32 16 26 16Z", GRN, .9, **t)
    a.p("M2 15C2 6 8 0 15 0C22 0 27.500 6 28 14.500Q15 18 2 15Z", OCH, heavy=.5 * k, w=.9, **t)
    a.p("M2.500 13C10 15.500 21 15.500 27.800 13M5 7C11 9.500 20 9.500 25.500 6.500M10 1.500C7.500 6 7.500 11 9 16M20 1.300C22 6 22 11 21 16", None, .5, **t)
    return a.p("M36.600 5h.200", None, 1.1, **t)


def fir(a, x, y, h, c=GRN2):
    """A fir tree standing at x, y."""
    w = h * .34; q = (x, y - h, x + w * .6, y - h * .58, x + w * .3, y - h * .6, x + w, y - h * .1, x - w, y - h * .1, x - w * .3, y - h * .6, x - w * .6, y - h * .58, x, y - h, x, y - h * .1, h * .12)
    return a.p("M%s %sL%s %sL%s %sL%s %sL%s %sL%s %sL%s %sL%s %sZM%s %sv%s" % tuple(fmt(v) for v in q), c, .7)


def lamp(a, x, y, k=1, w=.9):
    """A small storm lantern standing on x, y; 9 high at k=1."""
    t = dict(sx=k, dx=x, dy=y)
    a.p("M-2.500 -10H2.500L4 -2H-4Z", LAMP, w, **t).p("M-3.200 -10L0 -13.500L3.200 -10ZM-4.600 -2H4.600V0H-4.600Z", NIGHT2, w * .8, **t)
    return a.p("M0 -8.500C1.500 -6 1.500 -4 0 -3C-1.500 -4 -1.500 -6 0 -8.500Z", PAPER3, 0, **t)


def ship(a, x, y, k=1, w=1, detail=True):
    """The ship under way to the right, afloat at x, y; 42 wide and 40 high at k=1."""
    t = dict(sx=k, dx=x, dy=y)
    a.p("M-7 -8V-39M5.500 -8V-32M17 -10.500L25 -15", None, 1.5 * w, **t)
    a.p("M-7 -39C-4 -42 -2 -38 2.500 -40L1 -36.500C-2.500 -35 -4.500 -38 -7 -36.500Z", RUST, .7 * w, **t)
    a.p("M-14.500 -33.500Q-8 -32 -1 -34Q3.500 -25 0 -15.500Q-8 -13.500 -15 -15.500Q-10.500 -25 -14.500 -33.500Z", CREAM, w, **t).p("M2.500 -28.500Q7 -27.500 12 -29Q16 -21.500 13 -13.500Q7.500 -12 2 -13.500Q6 -21 2.500 -28.500Z", CREAM, w, **t).p("M13.500 -26.500L23.500 -14L14.500 -13Q17 -20 13.500 -26.500Z", PAPER, .8 * w, **t)
    a.p("M-17.500 -9.500L-17 -14H-9L-8 -9.500C-3 -8.500 6 -8.500 11 -10L19 -12C18 -5.500 14.500 0 11 0H-11C-14.500 -2 -17 -5 -17.500 -9.500Z", WOOD, heavy=.5 * k, w=w, **t)
    if detail:
        a.p("M-17 -6.500C-10 -4 8 -4 17 -7.500M-15 -3C-8 -1.500 8 -1.500 14.500 -4", None, .5 * w, **t).p("M-15 -12h2v2h-2zM-12 -12h2v2h-2z", LAMP, .4 * w, **t)
        a.h("M-14.500 -33.500Q-10.500 -25 -15 -15.500Q-12 -14.500 -9 -14.500Q-6 -24 -9 -33Z", 1.5, .45 * w, .7, **t).h("M2.500 -28.500Q6 -21 2 -13.500L6 -12.500Q9 -21 6 -28Z", 1.5, .45 * w, .7, **t)
    return a


# ---- the four games ----------------------------------------------------------------------------------------------------
def crossings():
    a = Art(8, "A border post in the mountains at dusk, a turtle with a lantern crossing under the raised barrier", (.95, .02, .8))
    a.p("M0 23Q20 19 42 22T84 18T120 21V60H0Z", "#47564f", 0).p("M0 32Q24 28 50 31T96 27T120 29V60H0Z", "#94794a", 0).p("M0 40Q30 37 60 39T120 36V62H0Z", "#dcb468", 0)
    a.p("M8 12H28M20 15.500H42M66 10.500H88M76 14H98M44 26H62M84 23H110M4 27H20", None, .5, o=.5).p("M30 9h.100M52 14h.100M12 18h.100M58 7h.100", None, 1, CREAM, .8)
    a.p("M0 50L10 40L17 44L30 32L38 41L46 36L58 48L70 40L80 45L111 32L120 38V64H0Z", "#77877c", .6).h("M0 50L10 40L17 44L30 32L34 52H0Z", 2.7, .45, .5, brk=0)
    a.p("M42 62L58 40L64 45L82 17L94 35L101 31L120 52V66H40Z", "#456562", 1.1).p("M42 62L58 40L60 50L54 62ZM66 62L74 40L82 17L83 38L76 50L78 62ZM90 60L96 44L101 31L103 46L98 60Z", "#263b3e", 0)
    a.p("M74.800 28L82 17L89.400 28L85 26.500L82 32L78.600 26ZM55 44L58 40L62 43.500L59 45L57.500 48Z", CREAM, .7)
    a.h("M84 36L94 38L116 54H86Z", 2.6, .45, .55, run=(4, 8, 2, 4)).p("M82 32L84 40L81.500 46M101 35L104 42M88 34L91 42", None, .5, o=.7)
    # the pass: ground, the road, the border drawn as a chart draws it
    a.p("M0 60Q18 55 40 58T84 57T120 55V84H0Z", "#5f4c2f")
    fir(a, 50, 61, 13); fir(a, 57, 60, 9); fir(a, 5.5, 62, 20, "#3d5534"); fir(a, 113, 59, 12)
    a.p("M16 84C34 75 62 73 88 72.500C103 72 111 68 104 64.500C99 62 91 62 91 58.500L94.500 56.500L97.500 57C97 59.500 107 60 113 63.500C121 69 113 78 96 80.500L84 84Z", "#d3bd8b", .8)
    a.h("M0 64L44 60L58 72L30 78L8 84H0Z", 2.4, .55, .6, run=(2, 5, 3, 8)).h("M50 62L90 60L104 70L62 74Z", 2.6, .55, .6, run=(2, 4, 3, 8))
    a.p("M46 67L51 69.500M53.500 70.800h.100M56 72L61 74.500M64 76h.100M66.500 77L72 79.500M74.500 81h.100", None, 1.1, CREAM)
    # the post: hut, roof, one lit window
    a.p("M12 38H34V65H12Z", WOOD, heavy=.7).p("M12 38H18.500V65H12Z", WOOD3, 0).p("M12 43.500H34M12 49H20M30 49H34M12 54.500H34M12 60H34M24 54.500V60M29 60V65M16 60V65", None, .45, o=.75)
    a.p("M6.500 40L22 25L39.500 39L36 42L22 31L10 43Z", RUST, heavy=.7).p("M14 38L22 31L30.500 38Z", WOOD3, .7).p("M10.500 40L13 42M14 36.500L16.500 39M17.500 33L20 36M25.500 29.500L23.500 32M29.500 32.500L27.500 35M33.500 35.800L31.500 38.500", None, .5)
    a.p("M20 44H30V54H20Z", LAMP, 1.1).p("M25 44V54M20 49H30", None, .8).p("M18.500 55.500H31.500", None, 1.3)
    # the raised barrier, cream and rust
    a.p("M42 49H47V68H42Z", NIGHT2, 1.1)
    a.p("M34.500 54.800L105 20.300L106.600 23.600L36.200 58.200Z", CREAM, heavy=.4)
    a.p("".join("M%.1f %.1fl6.500 -3.200 2.900 2.800-6.500 3.200Z" % (49 + i * 11.6, 47.7 - i * 5.68) for i in range(5)), RUST, .6)
    a.p("M30.500 55L38 51.300L41 57.500L33.500 61.200Z", NIGHT2).p("M44.500 53h.100", None, 2.4)
    # the turtle and its lantern
    a.p("M62 77C74 71.500 104 69 112 72Q104 78.500 88 80T62 77Z", LAMP, 0, o=.5)
    a.p("M84 57C86 49 92 44 99 44.500V47", None, 1.3); turtle(a, 68, 57, .9); lamp(a, 99, 59)
    a.p("M0 77Q8 71 18 76T34 84H0Z", INK, 0).p("M4 76L2 67M7 75L8 65M11 75L14 68M15 76L19 71M31 82L33 78", None, .9)
    return a.svg(DUSK)


def ballast():
    a = Art(10, "A ship low in the swell under a stack of countries, one of them sliding off", (.95, .03, .85))
    a.p("M0 20Q26 15 50 19T96 14T120 17V60H0Z", "#2c4145", 0).p("M0 37Q30 32 62 36T120 32V60H0Z", "#47605f", 0)
    a.p("M10 10H28M4 14H16M94 22H112M98 26H116M8 28H20", None, .5, o=.5).p("M36 8h.100M50 13h.100M16 21h.100M76 7h.100M110 9h.100M88 12h.100", None, 1, CREAM, .8)
    a.p("M0 50Q9 46 17 49T34 48T52 50T70 47T88 50T105 47T120 49V84H0Z", SEA4, .8).p("M4 55Q12 51 20 54M96 53Q104 50 114 53M100 58Q108 55 118 58", None, .5, SEA2)

    def ship():
        a.p("M23 48V9M12 17L35 15.500", None, 2.2).p("M23 48V9", None, 1, WOOD).p("M12.500 18.500Q24 23 34.500 17L34 14.500Q23 17 12.800 16Z", CREAM, .8)
        a.p("M23 9.500C28 6 31 11 37 8L34.500 12.500C30 14 27 10.500 23 13Z", RUST, .8).p("M23 13L9 44M23 13L46 54M12 17L10 44M34.500 15.500L38 54", None, .4)
        for d, c in settle([("Turkey", 46, 184, OCH), ("Germany", 80.5, 90, SEA1), ("Egypt", 44.5, 0, RUST), ("Spain", 74.5, 175, PAPER), ("Italy", 62.8, 64, GRN)], lambda x: 55.6 if 24 < x < 92 else 999, 23):
            a.p(d, c, heavy=.6, wob=.12).h(d, 1.5, .55, .8, wob=.12, rim=(4.5, -4.5), brk=0, trim=1.2)
        a.p("M9 43.500L23 44.500L24.500 55C45 58 72 58 91 55L92 47L110 45C109 55 104 66 98 76H17C12 66 9 55 9 43.500Z", WOOD, heavy=.6).p("M11.500 56C38 63 78 63 106.500 55.500C104 64 101 70 98 76H17C14 70 12.500 63 11.500 56Z", WOOD3, 0)
        a.p("M9.500 48C15 49.500 20 50 24 50M11 53.500C38 60.500 78 60.500 107.500 52.500M13 60C40 67 78 67 105 60M91.500 50L109 48.500M30 57.500v3M46 59v3.200M70 59v3.200M84 57.500v3", None, .5, o=.8)
        a.p("M12 56.500C38 63.500 78 63.500 106 55.800", None, .8, "#c96a45").p("M13.500 46.500h3.500v3h-3.500zM18.500 46.900h3.500v3h-3.500z", LAMP, .6)
        a.p("M7.500 40.500L23.500 41.500M92 43.500L110.500 41.500M9.500 40.800V44M14 41V44M18.500 41.300V44.500M97 43V46M102 42.500V45.500M107 42V45", None, .9).p("M109 46L119 40", None, 2.2).p("M109 46L119 40", None, 1, WOOD)
        a.p("M8 38V42", None, .9); lamp(a, 8, 39, .8)
    a.group(ship, "translate(24 12)rotate(-6 300 300)scale(.95)")
    # the one that slid off
    d = tf(land("Romania", 18, 22), rot=38, dx=106, dy=28); a.p(d, "#c08a50", heavy=.6, wob=.12).h(d, 1.5, .55, .8, wob=.12, rim=(4, -4), brk=0, trim=1.2)
    a.p("M94 15.500Q100 12.500 107 15.500M97 19.500Q99.500 18 102 18", None, .7, CREAM)
    # the swell in front
    a.p("M0 70C10 71 20 66 31 65.500C44 65 52 71 64 70.500C80 70 90 58 105 57.500C113 57 117 61 116 64.500C114.500 62.500 111 62.500 109.500 65C110 69 115 70 120 69V84H0Z", SEA3, 1.1)
    a.p("M12 69.800C20 66.500 34 64 45 68C36 66.800 22 67.500 12 69.800ZM76 68.500C88 60.500 99 56.500 109 58.500C114 60 116 62 115.500 64C113 61.500 109.500 62 108.500 64C100 61.500 90 63 76 68.500Z", CREAM, .6)
    a.p("M4 75Q16 73 28 70M10 79Q26 76 42 74M52 75.500Q70 76 86 68M60 80Q80 79 98 69M96 78Q104 74 112 74M76 82.500Q84 82 92 79", None, .6, o=.7).p("M118 56h.100M113 53.500h.100M119 52h.100M6 65h.100M10 62.500h.100", None, 1.3, CREAM)
    return a.svg("#1d2c33")


def fathoms():
    a = Art(6, "A turtle in a small boat lets a sounding line down through layers of sea, toward an octopus in the deep", (.9, .02, .75))
    a.p("M8 9H20M10 12.500H18M66 8H88M74 11.500H100", None, .5, o=.6)
    a.p("M0 20Q10 17.500 20 20T40 20T60 19.500T80 20.500T100 19T120 20V84H0Z", SEA1)
    for d, c in (("M0 31Q18 27 34 31T70 30T104 32T120 30V84H0Z", "#6f918b"), ("M0 42Q22 38 44 42T84 41T120 43V84H0Z", "#4a6f6c"), ("M0 54.500Q20 50.500 48 54.500T92 53.500T120 54.500V84H0Z", "#2f5051"), ("M0 68Q26 64 52 68T100 66T120 68V84H0Z", "#1b3337")): a.p(d, c, .6)
    a.p("M6 24Q12 22.500 18 24M62 24Q70 22.500 78 24.500M92 23.500Q100 22 110 24M8 28Q14 26.500 20 28M84 28Q90 27 96 28.500", None, .5, o=.6)
    a.p("M118 20L70 54L88 55L120 32ZM102 20L58 45L67 45L111 20Z", LAMP, 0, o=.14)
    a.h("M2 32L44 33L40 41L2 40Z", 2.3, .5, .5, run=(3, 8, 3, 8), ang=-4).h("M2 44L42 44L36 53L2 52Z", 2, .5, .6, run=(3, 8, 3, 7), ang=-4).h("M2 56L34 56L28 66L2 65Z", 1.8, .5, .7, run=(3, 8, 2, 6), ang=-4)
    a.p("M64 37C68 34 73 35 75 37.500L78 35.500V40L75 38.500C72 41 67 40.500 64 37ZM20 47C23 45 27 45.500 28.500 47.500L31 46V50L28.500 48.500C26 50.500 22 50 20 47ZM74 32.500C76 31 79 31 80 32.800L82 31.500V34.500L80 33.500C78 35 75.500 34.800 74 32.500Z", "#25474a", .5)
    # a wreck on the bottom
    a.p("M0 84V72L5 70L8 76C16 80 28 80 38 76L36 84ZM10 77V66M16 79L14.500 62M12 67.500L18 65.500", "#10231f", 1, "#10231f")
    # the octopus: one arm already round the lead
    R, D = "#93432f", "#612b20"
    for d, w in (("M106 66C116 62 119 50 113 44C109 41 105 44 107 47", 6), ("M88 71C74 78 62 66 51 71C41 75 36.500 67 42 62C45 59.500 49 61.500 47.500 64.500", 6.5), ("M86 68C76 68 67 62 69 54C71 48.500 78 49.500 77 54", 6), ("M92 76C80 84 64 78 50 81C38 83 27 80 26 73C26 68.500 31 67.500 32.500 70.500", 6)): a.raw(a.brush(d, w, ends=(1, .2), at=.02, n=9), R)
    a.p("M81 73.500h.100M76 73.200h.100M71 71.700h.100M66 70.200h.100M61 69.700h.100M56 70.500h.100M51.500 72h.100M46.500 72.500h.100M80 80.500h.100M74 81.200h.100M68 80.800h.100M62 80.500h.100M56 81h.100M50 82h.100M75.500 66h.100M72 62.500h.100M70.500 58h.100", None, 1.5, "#dba78f")
    a.p("M85 71C78 63 77 52 81 44C86 34 101 30.500 110 37C119 44 119 58 111 67C108 71 108 78 112 84H78C80 79 83 75 85 71Z", R, heavy=.7)
    a.p("M85 71C78 63 77 52 81 44C86 34 101 30.500 110 37C98 35 89 42 88 52C87 60 90 66 92 72C89 76 88 80 88 84H78C80 79 83 75 85 71Z", D, 0).h("M80 47L98 35L93 56L80 60Z", 1.9, .55, .7, run=(2, 5, 1.5, 4)).h("M82 72L92 72L90 84L78 84Z", 2, .55, .7, run=(2, 5, 1.5, 4))
    a.p("M88 66C88 58 101 56.500 104.500 63.500C104 71 92 73 88 66Z", "#ab5740", .8).p("M91 65.500C92.500 61.500 99.500 61 101.500 64.500C100 68.500 93.500 69.500 91 65.500Z", LAMP, .8).p("M93.200 65.400C95 64 97.800 63.900 99.400 64.800C98 66.600 95 66.900 93.200 65.400Z", INK, 0)
    a.p("M103 42h.100M108 46h.100M102 48h.100M111 53h.100M98 40h.100M95 46.500h.100M106 54h.100M108 60h.100", None, 1.7, "#c37a60")
    a.raw(a.brush("M112 90C108 76 96 73 90 78C85.500 82 90 86 93 83", 6, ends=(1, .22), at=.02, n=8), R).p("M104 79.500h.100M99.500 77.800h.100M95 77.600h.100", None, 1.5, "#dba78f")
    # the boat, the turtle and her lantern
    a.p("M31 14C31 8.500 34.500 6 38.500 6C42.500 6 45.500 9 45.500 14Z", OCH, heavy=.3).p("M36 6.500C34.500 9 34.500 11.500 35 14M41 6.500C42 9 42 11.500 41.500 14M32 10.500H45", None, .45)
    a.p("M44.500 13C46 12.500 46.500 11 46.500 9.500C46.500 6.500 50 6 52 7.500C53.600 9 52.800 11.500 50 11.700C49 14 47 15 44.500 14.500Z", GRN, .8).p("M50.600 8.800h.100", None, 1)
    a.p("M22 13.500L52.500 13C51.500 18 48.500 21.500 44 22.500H30C26 21.500 23 18 22 13.500Z", WOOD, heavy=.6).p("M23 16.500H51.500M25 19.500H49.500", None, .5); lamp(a, 25.5, 13.5, .75, 1)
    a.p("M52 14C54 15 54 18 53.800 22C52.500 36 53.600 48 51 59", None, 1.7).p("M52 14C54 15 54 18 53.800 22C52.500 36 53.600 48 51 59", None, .8, CREAM)
    a.p("M50.500 27L56.500 28M50 36L56 36.500M49.800 45L55.600 45M49.500 53L55 52.500", None, 1.7, RUST)
    a.p("M48.600 60H53L55 69.500H47Z", "#a9b0a6", heavy=.6).p("M49.500 61.500V68", None, .8, PAPER3).p("M50.800 58.500h.100", None, 2.2)
    a.p("M61 61h.100M63 56h.100M62 51.500h.100M29 62h.100M31.500 57.500h.100", None, 1.5, SEA1, .9)
    return a.svg(DUSK)


def city():
    a = Art(4, "Old rooftops under a full moon, one attic window lit and a cat on the ridge", (.86, .2, .75))
    # the moon behind the tower, a thin cloud across it
    a.ringed(80, 29, 25, fill="#3a4c4c", w=0).ringed(80, 29, 20.5, fill="#EADDB4", w=1)
    a.p("M66 22C70 26 74 25 76 21M88 40C92 38 95 41 98 38M64 34C67 36 70 35 71 38M90 16C93 18 96 17 97 20", None, .6, "#b7a06c").p("M91 26h.100M94 30h.100M69 29h.100M86 44h.100", None, 1.6, "#cdb98e")
    a.p("M40 41Q50 36 60 39Q70 35 80 38V43Q68 42.500 58 44Q46 45 40 41ZM82 17Q92 11 101 14.500Q110 12 118 16Q106 20 96 18.500Q88 20.500 82 17Z", "#1b2a30", .6)
    a.p("M8 9H26M18 12.500H40M100 9H114M6 19H22M46 13H56", None, .5, o=.6).p("M34 7h.100M12 14h.100M52 8h.100M112 14h.100M26 17h.100M44 17h.100M108 6h.100", None, 1, CREAM, .85)
    # far roofs
    a.p("M0 56V46H8V41L12 36L16 41V48H26V44H34V50L42 45L50 50H56V43H60V50H92V46L98 41L104 46V52H120V84H0Z", "#3b5557", .6).p("M4 51h.100M22 51h.100M46 53h.100M58 47h.100M110 56h.100M30 48h.100", None, 1.4, LAMP, .8)
    # the tower, dark against the moon
    a.p("M72 84V40H70V36.500H73.500V27H71.500V24.500L80 6L88.500 24.500V27H86.500V36.500H90V40H88V84Z", "#38525a", heavy=.6).p("M72 84V40H70V36.500H73.500V27H71.500V24.500L80 6V84Z", "#22363c", 0)
    a.p("M76.500 36V31C76.500 27.500 83.500 27.500 83.500 31V36Z", INK, .8).p("M78.500 34C79 32.500 79 30.500 80 30.500C81 30.500 81 32.500 81.500 34Z", OCH, .4)
    a.p("M80 6.500V4.800", None, 1.6).p("M80 6V24M75 24.500L80 8M85 24.500L80 8M72 27H88M73.500 36.500H86.500M72 44H88M76 48V54M84 48V54M76 60V66M84 60V66", None, .5, o=.8).h("M73 41H80V84H73Z", 2, .5, .6, c="#0f1a1d", brk=0)
    # the dome
    a.p("M95 62V49C95 41 99 36 105.500 34.500V31.500L107 29L108.500 31.500V34.500C115 36 119 41 119 49V62Z", "#4a6c68", heavy=.5).p("M95 62V49C95 41 99 36 105.500 34.500C101 40 100.500 46 101 62Z", "#2b4346", 0).p("M107 34.500C103 40 102.500 46 102.500 52M107 34.500C111 40 111.500 46 111.500 52M94 52H120M94 55.500H120", None, .5)
    # the near roof, its dormer lit
    a.p("M0 45L44 38L73 86H0Z", "#9c4a33", heavy=.5).p("M0 45L44 38L45.500 40.500L0 47.500Z", RUST2, .7)
    for i in range(8): a.p("M0 %.1fL%.1f %.1f" % (52 + i * 4.6, 48.5 + i * 2.85, 45 + i * 4.7), None, .5, o=.8)
    a.h("M0 48L48 41L70 82V84H0Z", 4.4, .55, .65, ang=62, run=(2.8, 4.6, 2, 5), lean=0)
    a.p("M47 47V29H55V52Z", "#7a4a35", heavy=.5).p("M45.500 26H56.500V30H45.500Z", "#93583e", .9).p("M47 34H55M47 38H55M47 42H55M51 30V34M49 34V38M53 34V38M51 38V42M49 42V46", None, .4, o=.8)
    a.raw(a.brush("M51 25C48 20 54 17 50 12C47 8 52 6 50 2", 3.4, ends=(.5, .15), at=.4, n=9), "#5b6d6b", .5)
    a.p("M12 66V48L24 36L36 47V64Z", "#6d4a2c", heavy=.6).p("M12 66V48L18 42V65.500Z", WOOD3, 0).p("M8.500 49.500L24 33L39.500 47.500L37 50.500L24 38.500L11 52.500Z", RUST, heavy=.6).p("M13 47L15.500 49M17 42.500L19.500 45M21 38L23 40.500M28 37L26.500 39.500M32 41L30.500 43.500M36 44.500L34.500 47", None, .5)
    a.p("M17.500 48H31V63.500H17.500Z", LAMP, 1.2).p("M24.200 48V63.500M17.500 55H31", None, .9).ringed(21.3, 58.6, 3, fill="#5d8580", w=.8, k=9).p("M21.300 55.600C20 57.500 20 60 21.300 61.500M18.300 58.600H24.300M21.300 61.800V63.300M19.300 63.500H23.300", None, .6).p("M16 64.500H32.500", None, 1.5)
    # the cat
    a.p("M6 45C5 38 7.500 33 10 31.500L9.500 27.500L12 29.300H14.200L16.600 27.500L16.300 32C15 34.500 16 39 16 43.500ZM7 43", INK, .8).p("M7 43.500C4 46 4.500 51.500 7.500 52.500", None, 1.7).p("M11.700 31h.100M14.300 31h.100", None, .8, LAMP)
    # a roof across the street
    a.p("M60 84L68 63L108 58L120 76V84Z", "#57432b", heavy=.4).p("M68 63L108 58L109.500 60.500L67 65.800ZM66 70L113 64.500M64 75.500L117 70M62 80.500L120 75.500", None, .5).h("M66 66L110 61L120 78V84H61Z", 4.8, .55, .6, ang=100, run=(2.8, 4.2, 2, 5), lean=0)
    return a.svg("#1f2f36")


def nowhere(p, n, amp, seed, close=True):
    """A shore that exists nowhere: each stretch between two points broken n times, its middle moved aside."""
    r = random.Random(seed)
    for _ in range(n):
        q = []
        for a, b in zip(p, p[1:] + p[:1] if close else p[1:]): d = r.uniform(-amp, amp); q += [a, ((a[0] + b[0]) / 2 - (b[1] - a[1]) * d, (a[1] + b[1]) / 2 + (b[0] - a[0]) * d)]
        p = q if close else q + p[-1:]
    return p


def country():
    """No real land here: every country is some day's answer (Madagascar, drawn here first, is No. 54's)."""
    a = Art(12, "A magnifying glass held over an unnamed island on a chart", (.95, .03, .9)); C = (59, 38)
    # the chart: sea, shoals round the shore, a coast with a river, hills and a harbour
    a.p("M-2 74Q30 68 60 -4M24 90Q34 40 26 -4M52 90Q66 40 62 -4M86 90Q96 40 98 -4M-2 14Q60 6 122 12M-2 46Q60 40 122 46M-2 72Q60 68 122 74", None, .5, o=.35)
    d = line(nowhere([(41, -5), (37, 5), (28, 9), (30, 18), (19, 23), (23, 33), (13, 38), (18, 49), (9, 54), (11, 64), (2, 69), (-5, 78), (-5, -5)], 2, .16, 5)) + line(nowhere([(101, 47), (107, 45), (110, 50), (105, 54), (100, 52)], 1, .2, 2)) + line(nowhere([(27, 69), (33, 66), (37, 70), (32, 75), (26, 74)], 1, .2, 4))
    a.p(d, None, 7, SEA2, .55, wob=.2).p(d, None, 3.5, SEA2, .8, wob=.2).p(d, PAPER, 1.1, wob=.2)
    a.p("M-2 30Q6 27 10 31T23 33M3 -2Q6 8 14 12T19 23", None, .9, SEA3, wob=.2).p("M3 20l3 -5 3 5M9.500 22l2.500 -4 2.500 4M21 7l2.500 -4.500 2.500 4.500M2 47l2.500 -4 2.500 4M-1 58l2.500 -4 2.500 4", None, .8)
    a.p("M25 36.500l1 2.200M27 41.500l.200 2.400M26.500 47l-.500 2.400M26 52.500l.500 2.300M27.700 57.500l1.300 2", None, .9, RUST, wob=.1)
    # a compass rose
    a.ringed(103, 18, 8.6, w=.6, o=.8).ringed(103, 18, 6.6, w=.5, o=.6).p("M103 6.500L104.600 16.400L114.500 18L104.600 19.600L103 29.500L101.400 19.600L91.500 18L101.400 16.400Z", PAPER3, .8).p("M103 6.500L104.600 16.400L103 18ZM114.500 18L104.600 19.600L103 18ZM103 29.500L101.400 19.600L103 18ZM91.500 18L101.400 16.400L103 18Z", RUST, .5)
    # the lens: its shadow on the chart, the sea inside, the island close to
    a.ringed(56, 42, 27, fill=INK, w=0, o=.35); a.ringed(*C, 25.5, fill="#a9bba5", w=0)
    a.p("M40 26Q60 21 80 27M36 40Q60 35 84 41M40 54Q60 50 80 56M50 16Q46 38 52 62M70 14Q74 38 68 62", None, .5, o=.4)
    isle = line(nowhere([(43, 34), (47, 25), (54, 22), (61, 20.5), (69, 21), (73, 28), (72, 34), (77, 40), (74, 48), (66, 51), (62, 57), (53, 56), (49, 50), (42, 47), (45, 40)], 2, .13, 8))
    a.p(isle, None, 8, SEA3, .5, wob=.1).p(isle, None, 4, SEA3, .8, wob=.1).p(isle, RUST, 1.3, wob=.1).h(isle, 1.3, .55, .85, rim=(5, -5), wob=.1, trim=1)
    q = "M53.400 33.300C53.400 26 65.600 25.500 65.600 32.900C65.600 37.900 59.700 37.700 59.700 43.100M59.600 50.200h.100"; a.p(q, None, 6.8, wob=.05).p(q, None, 3.9, PAPER3, wob=.05)
    a.p("M75 21C80 26 82 32 82 38M71 17.500L73 19", None, 2, PAPER3, .85)
    # its brass rim and the handle
    a.ringed(*C, 25.5, w=5.4).ringed(*C, 25.5, w=3.2, c=OCH).p("M36 47C39 57 48 63.500 59 63.500", None, 1.2, OCH3)
    a.p("M76 58L79.500 54.500L87 62L83.500 65.500Z", OCH2, heavy=.4).p("M83 65.500L87.500 61L111 80C114 84 109 89 105.500 86Z", WOOD, heavy=.7).p("M88 65L108 83", None, 1.1, "#c08a50").p("M86 68.500L90.500 64M89 71L93.500 66.500", None, .6)
    return a.svg("#c3b089")


def home():
    a = Art(3, "A ship's lantern hung out over the sea at night", (.42, .5, .62))
    a.ringed(52, 45, 43, 40, fill="#2a3d40", w=0).ringed(52, 45, 31, 30, fill="#48514a", w=0)
    a.p("M6 14H22M12 18H30M88 20H108M96 25H114M80 12H92", None, .5, o=.6).p("M14 9h.100M100 9h.100M112 16h.100M84 27h.100M8 28h.100M107 34h.100M20 35h.100", None, 1, CREAM, .85)
    # the sea, a far coast, a ship that has seen the light
    a.p("M82 57L88 53L93 54.500L99 50L106 54L112 52L120 56V60H82Z", "#1a272b", .6)
    a.p("M0 57Q15 55.500 30 57T62 57T94 57T120 57V84H0Z", "#27464a", .8).p("M0 65Q10 62.500 20 65T40 65T62 65T84 65T104 65T120 65V84H0Z", "#1d3236", .8)
    a.p("M36 60H66M42 62.700H62M39 68H67M34 71.500H60", None, 1.1, LAMP, .75).p("M6 60.500H18M22 62H30M74 61H86M98 62.500H112M8 69H22M78 69.500H92M100 70H116", None, .5, SEA3)
    ship(a, 96, 59, .42, .75, False).p("M89 61H103M92 63H100", None, .6, LAMP, .6)
    # the yard it hangs from
    a.p("M0 11.500L120 3.500V-6H0Z", WOOD, heavy=.6).p("M0 7.500L60 3.500M66 3L120 -.500", None, .5)
    a.p("M44 -1L42.500 9.200M47 -1L45.600 9M50 -1L48.800 8.800M55 -1L54 8.400M58 -1L57 8.200M61 -1L60 8", None, 3.2).p("M44 -1L42.500 9M47 -1L45.600 8.800M50 -1L48.800 8.600M55 -1L54 8.200M58 -1L57 8M61 -1L60 7.800", None, 1.9, "#b0935c").p("M52 7.500V11", None, 1.6)
    # the lantern
    a.p("M43 26C38 6 66 6 61 26", None, 2.6).p("M43 26C38 6 66 6 61 26", None, 1.1, OCH2)
    a.p("M45.500 20V15H58.500V20L66 27.500H38Z", NIGHT2, heavy=.6).p("M52 15.500V27M58 20.500L63 26", None, .7, "#6b7378").p("M46 15.500H58", None, .7, "#6b7378")
    a.p("M39.500 31.500H64.500L68 62H36Z", LAMP).p("M36 62L39.500 31.500H46C43 41 42 52 42.500 62Z", "#d79a4a", 0)
    a.p("M52 60C43 56 45.500 46 52 35.500C58.500 46 61 56 52 60Z", "#f7d98f", .7, "#c98a3d").p("M52 59C47.500 56 48.500 51 52 44.500C55.500 51 56.500 56 52 59Z", PAPER3, 0)
    a.p("M60 35L62.500 57", None, 1.6, PAPER3, .9).p("M46.200 31.500L44.500 62M57.800 31.500L59.500 62", None, 1.3).p("M38 47H66", None, 1.3)
    a.p("M36.500 27.500H67.500V31.500H36.500Z", OCH2, heavy=.5).p("M33 62H71V67H33Z", OCH2, heavy=.5).p("M34.500 65H69.500M38 29.800H66", None, .5).p("M37 67H67L71.500 75H32.500Z", NIGHT2, heavy=.6).p("M55 69.500H65L67.500 73", None, .7, "#6b7378")
    # the rail below
    a.p("M0 79Q60 76 120 78V84H0Z", WOOD, heavy=.4).p("M0 81.500Q60 79 120 80.500M14 78.500V84M78 77.500V84", None, .5)
    return a.svg("#1b2a30")


def daily():
    a = Art(2, "A chart by lantern light: a route over four stops, and a small ship on its way along it", (.93, .1, .95))
    # the table
    a.p("M0 14L120 4M0 30L10 29M0 48L13 47M0 66L15 64.500M0 80L120 72M112 40L120 39.500M114 56L120 55.500", None, .6, "#120d08").h("M0 14L10 13L16 78L0 80Z", 2.4, .4, .5, c="#120d08", ang=-6, run=(2, 7, 2, 6))
    # the chart: its shadow, the sheet, the neat line
    a.p("M5 21L88 13L112 76L15 85Z", INK, 0, o=.6)
    a.p("M8 17Q50 14 92 8.500Q102 38 113 70Q66 74 17 81Q12 48 8 17Z", PAPER, 1.2)
    a.p("M12 21Q50 18 89 13Q98 38 108 67Q64 70.500 20.500 77Q16 48 12 21Z", None, .6, o=.8)
    a.p("M36 74.500L29 19.500M60 71.500L50 17M84 69.500L71 15M14 36Q50 32 95 27M17 53Q56 48 101 43", None, .4, o=.3)
    # islands with their shoals
    for d in ("M19 62C20 56 26 57 29 53C34 51 37 56 35 60C38 65 32 70 27 68C22 70 17 67 19 62Z", "M25 32C30 27 37 30 40 27C45 26 47 32 43 35C40 40 33 37 30 39C25 39 22 35 25 32Z", "M85 57C88 52 94 54 97 50C103 49 105 54 103 58C104 62 98 64 94 62C89 64 83 62 85 57Z", "M76 24C77 20 82 21 85 18.500C90 18 91 23 88.500 26C86 30 81 27.500 79 28.500C76 28 75 26.500 76 24Z"):
        a.p(d, None, 6, SEA2, .45).p(d, None, 3, SEA2, .7).p(d, OCH, .9).h(d, 1.4, .45, .75, rim=(3.4, -3.4))
    a.p("M29 64l2 -3 2 3M37 33.500l2 -3 2 3M96 59.500l2.200 -3.500 2.200 3.500", None, .8)
    # a rose at the foot of the sheet
    a.p("M65 56L66.500 61L71.500 62.500L66.500 64L65 69L63.500 64L58.500 62.500L63.500 61Z", RUST, .7).p("M65 56V69L63.500 64L58.500 62.500H65Z", INK, 0, o=.55).ringed(65, 62.5, 4.4, w=.5)
    # the route and its four stops: two made, two to come
    a.o.append(tag("path", d=a.d("M26 61Q22 40 34 32Q46 34 56 47Q74 56 94 56Q104 42 83 24"), stroke=RUST, w=9, da="1 17"))
    for x, y, c in ((26, 61, RUST), (34, 32, RUST), (94, 56, CREAM), (83, 24, CREAM)):
        a.p("M%s %sl-3.500 1.700" % (x, y), None, 1.4, o=.6).p("M0 0C-1.500 -4 -4 -5.500 -4 -8.500C-4 -14 4 -14 4 -8.500C4 -5.500 1.500 -4 0 0Z", c, 1.1, dx=x, dy=y).p("M0 -9h.100", None, 2, dx=x, dy=y)
    # the ship, standing on the sheet
    a.p("M42 53C50 56 68 55 76 50L62 45L46 47Z", INK, 0, o=.4); ship(a, 60, 51, .9, .95)
    # the lantern on the corner
    a.p("M99 14H118L121 36H95Z", INK, 0, o=.45)
    a.p("M101 10H115L118.500 32H97.500Z", LAMP, 1.2).p("M100 10L108 -1L116 10Z", NIGHT2).p("M96 32H120V37.500H96Z", NIGHT2, heavy=.5).p("M108 28.500C101.500 25.500 103.500 17.500 108 12.500C112.500 17.500 114.500 25.500 108 28.500Z", PAPER3, .7, "#c98a3d").p("M103 10.500L101.500 31.500M113 10.500L115 31.500", None, .9)
    return a.svg("#3b2a1c")


def bigger():
    a = Art(5, "Two towers on two rocks at dusk, one far taller than the other, and the turtle between them looking up", (.95, .02, .85))
    a.p("M0 26Q22 21 46 25T92 20T120 23V84H0Z", "#6f6a50", 0).p("M0 38Q30 34 60 37T120 33V84H0Z", "#a98650", 0).p("M0 49Q30 46 60 48T120 45V84H0Z", "#dcb468", 0)
    a.p("M8 11H30M20 15.500H46M84 9H110M92 14H116M6 30H20M88 29H112M34 41H54M4 43H16", None, .5, o=.5).p("M14 20h.100M36 8h.100M52 12h.100M98 20h.100", None, 1, CREAM, .8)
    # water between the rocks
    a.p("M0 62Q30 60 60 62T120 61V84H0Z", SEA4, .8).p("M46 66H64M50 69.500H60M4 66H14M106 65H118M52 73H66", None, .6, LAMP, .7)
    # the small one
    a.p("M12 84C12 74 16 68 22 66H44C50 69 52 76 53 84Z", "#57483a", heavy=.4).h("M14 84L20 68L34 68L30 84Z", 1.7, .5, .7, run=(1.5, 5, 1, 3))
    a.p("M24 67L26 41H41L43 67Z", "#b98a55", heavy=.8).p("M24 67L26 41H31L30 67Z", "#77532f", 0)
    a.p("M23 41V35H26.500V37.500H31V35H36V37.500H40.500V35H44V41Z", "#b98a55", heavy=.5).p("M33.500 35V27", None, 1).p("M33.500 27C36 25.500 38 28 41 26.500L39.500 30C37 31 35.500 29.500 33.500 30.500Z", RUST, .7)
    a.p("M32 67V60C32 56.500 37.500 56.500 37.500 60V67Z", INK, .8).p("M32.500 47H36.500V52H32.500Z", LAMP, .9).p("M25.500 47H29M38 46H41.500M25 54H30M38.500 55H42M24.500 61H29.500M39.500 62H42.500M32 44H37", None, .45, o=.8)
    # the tall one
    a.p("M66 84C67 74 70 69 75 67H101C107 70 110 77 111 84Z", "#57483a", heavy=.4).h("M68 84L74 69L88 69L84 84Z", 1.7, .5, .7, run=(1.5, 5, 1, 3))
    a.p("M75 68L78 24H98L101 68Z", "#c39a62", heavy=.8).p("M75 68L78 24H84.500L83 68Z", "#7d5932", 0)
    a.p("M74.500 24V19H101.500V24Z", "#c39a62", heavy=.5).p("M77 19L88 6L99 19Z", RUST, heavy=.6).p("M88 6L84 19M88 6L92.500 19M81 14.500H95", None, .5)
    a.p("M85.500 67V58.500C85.500 54.500 92 54.500 92 58.500V67Z", INK, .8)
    for x, y in ((86, 28), (91.5, 38), (86, 46)): a.p("M%s %sh4v6h-4z" % (x, y), LAMP, .9)
    a.p("M78 30H82M93 30H97M77.500 37H81.500M84.500 40H88.500M77 44H81M94 49H98.500M76.500 52H80.500M94.500 57H99.500M76 60H81M94.500 63H100M85.500 21.500H97", None, .45, o=.8)
    # the bridge and the turtle on it
    a.p("M42 68Q60 61 77 68V72.500Q60 65.500 42 72.500Z", WOOD, heavy=.4).p("M47 67V71M53 65.500V69.500M66 65.500V69.500M72 67V71", None, .5); turtle(a, 50, 53.5, .5)
    a.p("M0 84C2 77 8 77 12 80L16 84ZM106 84Q112 77 120 78V84Z", INK, 0)
    return a.svg("#2a3a42")


def bigcountry():
    a = Art(9, "A brass balance: a large country outweighs a small one", (.95, .03, .9))
    # a chart on the wall, a table
    a.p("M8 8L112 5L113 66H7Z", PAPER2, .9).p("M12 12L108 9L109 64H11Z", None, .5, o=.6)
    a.h("M9 10L30 9L20 64H9Z", 1.9, .45, .4, run=(2, 6, 1.5, 5))
    e = lambda lo, la: (60 + (lo - 15) * .62, 36 - (la - 18) * .62); rs, _ = shores(None, e, 1.1); a.p([x for r in (crop(r, 12.5, 11, 108, 63) for r in rs) if len(r) > 2 and area(r) > 3 for x in line(r)], "#d8c594", .5, "#6b5a3a", wob=.15)
    a.p("M36 11.500L35 64M84 10L85 64M12 28L108 25M12 46L109 43.500", None, .4, o=.3)
    a.p("M0 65Q60 62.500 120 64.500V84H0Z", "#5a3d22").p("M0 71Q60 68.500 120 70.500M0 78Q60 76 120 77.500M30 71V77.500M88 64.500V70.500", None, .5)
    # the stand
    a.p("M36 78C52 80 68 80 84 77Q70 73 60 73T36 78Z", INK, 0, o=.5)
    a.p("M44 74C46 69 54 68 57.500 66H62.500C66 68 74 69 76 74Z", OCH2, heavy=.7).p("M47 72.500H73", None, .5).p("M57.500 67L58.500 19H61.500L62.500 67Z", OCH, heavy=.6).p("M56 42H64V46H56Z", OCH2, .9)
    a.p("M60 19C57 16 57 11.500 60 9C63 11.500 63 16 60 19Z", OCH, .9)
    # the beam, down on the left
    a.p("M22 32.500C34 25 48 22 58 18.500L60 14.500L63 17C74 13.500 88 12 99.500 9L100 11.500C88 16 76 18.500 64 21.500L60 25L57.500 22.500C46 26 34 29.500 23 35Z", OCH, heavy=.5).ringed(60.3, 19.5, 2, fill=OCH3, w=.8)
    a.p("M22.500 34L8 58M22.500 34L38 58.500M99.500 10.500L86 38M99.500 10.500L113 37.500", None, .8).p("M22.500 32v2M99.500 9v1.500", None, 2.6)
    # the pans and what lies in them, to one scale
    big = tf(land("Algeria", 22, 13.6), rot=0, dx=23, dy=45.5); small = tf(land("Poland", 16, 13.6), dx=99.5, dy=33)
    for d, c in ((big, RUST), (small, SEA3)): a.p(d, c, heavy=.6, wob=.1).h(d, 1.25, .5, .8, wob=.1, rim=(5, -5) if d is big else (2.4, -2.4), trim=1)
    a.p("M6 57.500H40C39 65 32 68.500 23 68.500C14 68.500 7 65 6 57.500Z", OCH, heavy=.7).p("M6 57.500H40C39.700 60 39 62 37 63.500C38 61 37 60 36 59.500H8Z", OCH3, 0).h("M7 59H20L20 68L10 66Z", 1.5, .5, .7, run=(1.5, 5, 1, 3))
    a.p("M84 37.500H115C114 44 108 47 99.500 47C91 47 85 44 84 37.500Z", OCH, heavy=.7).h("M85 39H97L97 47L88 45Z", 1.5, .5, .7, run=(1.5, 5, 1, 3))
    return a.svg("#6d4a2c")


def scrawl(a, x0, x1, y):
    """A line of handwriting nobody can read."""
    o, x = [], x0
    while x < x1 - 2:
        e = min(x1, x + 3 + a.r.random() * 6); o.append(("M", x, y))
        while x < e: h = .5 + a.r.random() * 1.3; u = .55 + a.r.random() * .5; o += [("Q", x + u * .3, y - h * 1.6, x + u, y - h * .2), ("Q", x + u * 1.2, y + h * .5, x + u * 1.7, y)]; x += u * 1.7
        x += 1.5
    return o


def history():
    a = Art(7, "A logbook open at a drawing of a ship, a quill across the page and an inkwell beside it", (.95, .03, .95))
    a.p("M0 12L120 5M0 27L8 26.500M0 42L6 41.500M0 72L120 66M112 34L120 33.500M114 50L120 49.500", None, .6, "#120d08")
    # the book: cover, page edges, two pages
    a.p("M3 24L60 30L116 20L118 72L60 81L4 74Z", INK, 0, o=.6)
    a.p("M6 20L58 24.500L62 24.500L113 16L115 68L62 77L58 77L8 71Z", RUST2, heavy=.7)
    a.p("M9 17.500C26 13.500 46 15.500 59 22V73.500C46 67.500 28 65.500 11 69Z", PAPER, .9).p("M111 13.500C92 11 72 14 61 22V73.500C74 67 92 63.500 113 65.500Z", "#efe3c4", .9)
    a.p("M12 71C28 68 46 70 59 75.500M112 67.700C94 66 74 69.500 61 75.500", None, .5).h("M51 18.500L59 22V73L51 69.500Z", 1.4, .45, .6, ang=-52, trim=1.5).h("M9 17.500L14 17L16 67.500L11 69Z", 1.6, .4, .5, run=(1.5, 4, 1, 4))
    # left: the log's lines, and a sketch of a border that moved
    for y, x1 in ((24, 46), (28.5, 49), (33, 42)): a.raw(write(scrawl(a, 16, x1, y), 1, K), None, .55, None, .85)
    a.p("M19 40L48 43L47 63L20 60Z", "#d3bf8d", .7).p("M20 46C24 44 26 49 30 47C34 45 36 49 40 47C43 46 45 48 47.800 47L47 63L20 60Z", "#c3a968", .8).p("M30 47C29 52 33 55 31 61.300", None, .9)
    a.o.append(tag("path", d=a.d("M39 47.500C36 52 41 55 39 62"), stroke=RUST, w=6, da="9 10")); a.h("M20 46C24 44 26 49 30 47L31 61L20 60Z", 1.5, .4, .6, trim=1)
    # right: the ship, and the quill that is still drawing her sea
    ship(a, 88, 46.5, .74, .8).p("M70 51C76 48.500 82 51 88 49.500C96 47.500 100 50 106 48M72 55C79 52.500 86 54.500 93 53", None, .6)
    a.p("M70 66.500C78 58 90 50 104 46C111 44 117 42 122 43L119 47.500L121.500 48.500C118 52 114 54 110 55.500L110 57.500L105 58.500C101 61 97 62 93 63L92 65L87 64.800C82 66.500 76 67.500 70 66.500Z", CREAM, heavy=.7)
    a.p("M63 69L70 66C86 58 102 51 119 46", None, 1).p("M63 69L69 65.300L70.500 67.200Z", INK, .8).p("M78 62.500L84 56M84 60L91 52.500M90 57L98 49M97 54L105 46.500M104 51L111 44.500M82 61L90 64M90 57.500L98 61M98 54L105 57.500M106 50.500L113 53.500", None, .5).h("M76 66C92 65 106 60 118 50L117 47C104 50 88 57 74 64Z", 1.4, .4, .6, ang=-20, trim=1)
    # the inkwell
    a.p("M4 86C2 78 5 72 10 70.500V66H27V70.500C32 72 35 78 33 86Z", NIGHT2, heavy=.5).p("M8.500 62.500H28.500V66.500H8.500Z", OCH2, .9).p("M27 74C29.500 76.500 30 79 29.500 82", None, 1.1, "#6b7378")
    return a.svg("#3b2a1c")


def reckoning():
    a = Art(13, "A globe on a brass stand, half in shadow, a rust pin in it", (.95, .03, .9))
    a.p("M0 18Q30 14 60 17T120 13V30H0Z", "#26393e", 0).p("M6 10H30M14 14.500H40M86 8H112M94 12.500H116M8 40H20M98 44H114M4 52H16", None, .5, o=.5).p("M16 28h.100M30 22h.100M10 34h.100M104 26h.100M112 36h.100M100 56h.100M20 58h.100", None, 1, CREAM, .8)
    a.p("M0 70Q60 67 120 69.500V84H0Z", "#5a3d22").p("M0 76Q60 73.500 120 75.500M26 69.500V74.500M92 69V74.500", None, .5)
    C, R, lo0, la0 = (57, 36), 29, 12, 12

    def P(lo, la):
        lo, la, b = math.radians(lo - lo0), math.radians(la), math.radians(la0); x = math.cos(la) * math.sin(lo); y = math.cos(b) * math.sin(la) - math.sin(b) * math.cos(la) * math.cos(lo); z = math.sin(b) * math.sin(la) + math.cos(b) * math.cos(la) * math.cos(lo)
        if z < 0: q = math.hypot(x, y) or 1; x, y = x / q, y / q
        return C[0] + x * R, C[1] - y * R
    a.p("M34 79C48 82 70 82 88 77Q74 73.500 60 74T34 79Z", INK, 0, o=.5)
    # stand and meridian, behind and before the ball
    a.p("M44 76C46 71 53 71 55.500 67H60.500C63 71 70 71 72 76Z", OCH2, heavy=.6).p("M47 74.300H69", None, .5)
    a.ringed(*C, R, fill=SEA2, w=1.2)
    a.defs = '<clipPath id="G"><circle cx="%s" cy="%s" r="%s"/></clipPath>' % (C[0] * K, C[1] * K, (R - .3) * K)
    rs, _ = shores(None, P, 1.4); keep = [r for r in rs if area(r) > 2.2 and any(math.dist(q, C) < R - .6 for q in r)]

    def ball():
        for g in (30, 60, 90, 120, 150): a.raw(a.d(line([P(lo0 - 90 + g, k) for k in range(-80, 81, 16)], False), .15), None, .5, None, .35)
        for g in (-40, -15, 12, 40, 65): a.raw(a.d(line([P(lo0 + k, g) for k in range(-84, 85, 14)], False), .15), None, .5, None, .35)
        a.p([x for r in keep for x in line(r)], OCH, .9, wob=.12)
        a.p("M44 3C24 10 18 34 30 54C36 64 48 70 60 68C44 62 36 50 36 36C36 22 38 12 44 3Z", "#0d1a1e", 0, o=.45).h("M44 3C24 10 18 34 30 54C36 64 48 70 60 68C50 62 42 52 41 38C40 22 40 12 44 3Z", 1.6, .5, .7)
    G, a.o = a.o, []; ball(); G.append('<g clip-path="url(#G)">%s</g>' % "".join(a.o)); a.o = G
    a.p("M71 4.500C92 12 97 40 82 57.500C72 69 54 72 42 64", None, 4.6).p("M71 4.500C92 12 97 40 82 57.500C72 69 54 72 42 64", None, 2.6, OCH).p("M69 9L72 2.500M44.500 61.500L40.500 67", None, 2.6).p("M84 22L87 20.500M87 33L90.500 33M85 45L88.500 46.500M79 55L81.500 58", None, .6)
    # a sandglass, as the reckoner used
    a.p("M99 45.500C99 52 104.500 53 104.500 57C104.500 61 99 62 99 69H114C114 62 108.500 61 108.500 57C108.500 53 114 52 114 45.500Z", "#a9bba5", .9).p("M101 50C103 52.500 105.500 53.500 105.900 56H107.100C107.500 53.500 110 52.500 112 50ZM100 68.500C100.500 65 104 64.500 106.500 62C109 64.500 112.500 65 113 68.500Z", OCH, .5).p("M106.500 56V62", None, .6, OCH3)
    a.p("M96.500 42H116.500V45.500H96.500ZM96.500 69H116.500V73H96.500Z", WOOD, heavy=.5).p("M98 45.500V69M115 45.500V69", None, 1.5).p("M111.500 47.500V49.500M111.800 64.500V67", None, .8, PAPER3)
    # the pin and how far off it was
    p = P(24, -3); a.p("M%.1f %.1fl-4 2" % p, None, 1.4, o=.6).p("M0 0C-1.700 -5 -5 -7 -5 -11C-5 -18 5 -18 5 -11C5 -7 1.700 -5 0 0Z", RUST, 1.2, dx=p[0], dy=p[1]).p("M0 -11.500h.100", None, 2.6, CREAM, dx=p[0], dy=p[1])
    return a.svg(DUSK)


def voyage():
    a = Art(11, "A small sailing boat at dusk between two islands, the turtle at the helm", (.95, .03, .8))
    a.p("M0 0H120V22Q90 26 60 22T0 24Z", "#5e4a44", 0).p("M0 20Q22 16 46 19T92 15T120 18V64H0Z", "#a5613c", 0).p("M0 34Q30 30 60 33T120 29V64H0Z", "#d08a4a", 0).p("M0 46Q30 43 60 45T120 42V64H0Z", "#e8b663", 0)
    a.ringed(58, 47, 25, fill="#efc878", w=0).ringed(58, 48, 18, fill="#f7dfa4", w=.9)
    a.p("M8 10H32M20 14.500H46M86 8H110M94 12.500H116M8 28H26M92 26H114M96 38H112M6 40H16M26 38H34", None, .5, o=.5).p("M86 20q2 -2 3.600 0q1.600 -2 3.600 0M80 30q1.600 -1.600 3 0q1.400 -1.600 3 0", None, .9)
    # the islands
    a.p("M-2 62C4 54 12 50 20 52C28 53 32 57 35 62Z", "#5b6b3c", heavy=.4).h("M-2 62C4 54 12 50 20 52L16 62Z", 1.6, .5, .7).p("M16 52C18 44 18 38 22 32", None, 2.6).p("M16 52C18 44 18 38 22 32", None, 1.2, WOOD)
    a.p("M22 32C16 26 9 28 6 33C12 31 17 31 22 32ZM22 32C20 24 13 21 8 23C14 25 18 28 22 32ZM22 32C24 24 31 23 35 27C29 27 25 29 22 32ZM22 32C28 29 34 32 35 38C31 34 27 32 22 32ZM22 32C16 33 13 38 14 43C16 38 19 34 22 32Z", GRN2, .8)
    a.p("M84 62L90 48L95 51L104 34L111 45L115 42L122 52V62Z", "#6a7a5a", heavy=.5).p("M84 62L90 48L92 55L90 62ZM97 62L99 48L104 34L104.500 48L102 62Z", "#36472f", 0).p("M100.700 40L104 34L108 40.500L105.500 39.500L104 42.500L102.500 39Z", CREAM, .7)
    # the sea with the sun in it
    a.p("M0 61Q10 58.500 20 61T40 61T60 61T80 61T100 60.500T120 61V84H0Z", "#33595a").p("M44 65H74M48 68.500H78M40 72H60M52 76H72", None, 1.5, "#efc878", .75)
    a.p("M4 66Q12 64 20 66M88 65.500Q98 63.500 108 65.500M6 73Q18 70.500 30 73M86 72Q98 70 112 72.500", None, .6, SEA1, .8)
    # the boat
    a.p("M57 60V7", None, 2.6).p("M57 60V7", None, 1.2, WOOD)
    a.p("M59.500 12C74 18 83 34 83.500 53C76 50.500 67 50.500 59.500 52.500Z", CREAM, heavy=.7).p("M54.500 14C52 26 44 40 34 51C41 49.500 48 50 54.500 52Z", PAPER, heavy=.5)
    a.h("M59.500 12C64 14 66 30 66 51.500L59.500 52.500Z", 1.6, .5, .7).p("M60 24Q70 26 77 29M60 38Q72 39 82 42M54 28Q50 29.500 47 32M54 40Q47 41 42 42.500", None, .5, o=.8).p("M70 42.500L76.500 41.500L78 47L71 47.500Z", RUST, .7).p("M71 44l5 -1M71.500 46l5 -1", None, .4)
    a.p("M57 7C61 4 63.500 8 68 5.500L66 10C62.500 11.500 60.500 8.500 57 10.500Z", RUST, .8).p("M59 53.500H84M32 56L57 12", None, .7)
    turtle(a, 63, 49.5, .5); lamp(a, 36, 59.5, .6, .8)
    a.p("M30 59H84C82 68 77 73 71 74H43C36 73 31 67 30 59Z", WOOD, heavy=.7).p("M31.500 64C46 67.500 68 67.500 82.500 63.500C80 70 76 73 71 74H43C37 73 33 69.500 31.500 64Z", WOOD3, 0).p("M31 62.500C46 66 68 66 83 62M34 68C46 70.500 68 70.500 80 67.500", None, .55).p("M28 59H86", None, 2)
    a.p("M0 76Q10 72.500 22 75C32 77.500 36 72 46 73C56 74.500 64 77 74 74.500C84 71.500 92 77 102 75Q112 73 120 75V84H0Z", "#24454a").p("M34 74.500Q41 71.500 47 73.800M70 75.300Q77 72.500 84 74.500", None, 1.3, CREAM).p("M6 80Q18 77.500 30 80M50 79.500Q64 81.500 78 79.500M90 80Q102 78 114 80", None, .6, SEA2)
    return a.svg("#4a3f42")


def stamps():
    a = Art(14, "A postage stamp with a ship on it, postmarked, on an envelope", (.95, .03, .95))
    # the envelope on a dark desk
    a.p("M0 12L120 4M0 30H6M0 50H6M0 72L120 78", None, .6, "#120d08").p("M4 22L108 9L119 72L12 87Z", INK, 0, o=.55)
    a.p("M8 17L111 7L117 70L14 82Z", PAPER2, 1.2).p("M8 17L56 46Q60 48 64 44L111 7M14 82L48 42M117 70L73 38", None, .7, o=.55)
    for i in range(9): a.p("M%.1f %.1fl5.200 -.500 .200 3 -5.200 .500Z" % (12 + i * 11.2, 17.6 - i * 1.1), RUST if i % 2 == 0 else SEA4, 0, o=.9)
    a.p("M18 60Q22 58 26 60T34 59.500M18 65Q22 63 26 65T38 64M18.500 70Q22 68 26 70T31 69.500", None, .9, o=.7)
    # the stamp: a perforated edge, then the picture
    N, r = [], 2.05
    X0, Y0, X1, Y1 = 40, 15, 104, 67
    def side(x0, y0, x1, y1, n):
        o = []
        for k in range(n):
            L = math.hypot(x1 - x0, y1 - y0); m = 1.4 / L; u = (1 - 2 * m) / n; t1, t2 = m + (k + .24) * u, m + (k + .76) * u; q = lambda t: (x0 + (x1 - x0) * t, y0 + (y1 - y0) * t); ix, iy = -(y1 - y0) / L * r * 1.5, (x1 - x0) / L * r * 1.5; a1, a2 = q(t1), q(t2)
            o += [("L", *a1), ("C", a1[0] + ix, a1[1] + iy, a2[0] + ix, a2[1] + iy, *a2)]
        return o + [("L", x1, y1)]
    e = [("M", X0, Y0)] + side(X0, Y0, X1, Y0, 12) + side(X1, Y0, X1, Y1, 10) + side(X1, Y1, X0, Y1, 12) + side(X0, Y1, X0, Y0, 10) + [("Z",)]; T = dict(rot=5, cx=72, cy=41)
    a.p(tf(e, rot=5, cx=72, cy=41, dx=-2, dy=2.6), INK, 0, o=.55, wob=.15).p(tf(e, **T), PAPER3, .9, wob=.15)
    box = "M45.500 20.500H98.500V61.500H45.500Z"; a.p(box, "#8aa79c", .9, wob=.2, **T).p("M45.500 33Q60 30 72 32.500T98.500 31V61.500H45.500Z", "#e0bd77", 0, wob=.2, **T)
    a.ringed(84, 32, 8, fill="#f3dfae", w=.7); a.p("M45.500 50Q52 48 59 50T72 50T85 50T98.500 49.500V61.500H45.500Z", SEA4, .8, wob=.2, **T).p("M49 54Q56 52.500 62 54M80 54.500Q87 53 95 54.500M56 58Q66 56.500 76 58", None, .5, SEA1, **T)
    ship(a, 70, 52, .8, .85); a.p("M52 53.500Q58 51.500 64 53.800T78 54T90 54.500", None, 1, CREAM)
    a.p(box, None, .9, wob=.2, **T)
    # the postmark: two rings and five waves
    a.ringed(37, 34, 15.5, w=1.1, o=.78).ringed(37, 34, 11.5, w=.8, o=.78).p("M37 29.500V41M33 32.500H41M30.500 36.500C31.500 40 34 41.500 37 41.500C40 41.500 42.500 40 43.500 36.500M29.700 38.500L30.500 36.300L32.500 37.500M44.300 38.500L43.500 36.300L41.500 37.500", None, 1, o=.78).ringed(37, 27.7, 1.7, w=.9, o=.78)
    a.p("".join("M52 %.1fq5 -3.500 10 0t10 0t10 0t10 0" % (24 + i * 4.8) for i in range(4)), None, .9, o=.5, rot=4, cx=72, cy=36)
    return a.svg("#3b2a1c")


ART = {"crossings": crossings, "ballast": ballast, "fathoms": fathoms, "city": city, "country": country, "home": home, "daily": daily,
       "bigger": bigger, "bigcountry": bigcountry, "history": history, "reckoning": reckoning, "voyage": voyage, "stamps": stamps}


if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    for k in sys.argv[1:] or [*ART, "scene"]:
        if k == "scene": import inkscene; inkscene.write_page(); continue
        s = ART[k](); open(os.path.join(OUT, k + ".svg"), "w", encoding="utf8").write(s); b = len(s.encode())
        print("%-11s %5d bytes, %4d compressed%s" % (k, b, len(gzip.compress(s.encode(), 9)), "  TOO BIG" if b > 9216 else ""))
