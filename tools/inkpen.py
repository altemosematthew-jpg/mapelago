"""The pen behind tools/ink-art.py: path strings go in as they are drawn by hand, and come out a little uneven, small and
always the same (fixed seeds). Nothing here knows what it draws.

  Pen(seed, wob, K)   wob is how far a line may stray, in drawing units; the strays are smooth and tied to the place, so two
                      shapes that share an edge still share it afterwards. Everything is written K times as large in whole
                      numbers (shorter than decimals): put it in a <g transform="scale(1/K)">, stroke widths times K too
  p.d(path)           the path, strayed and written as short as it goes (relative)
  p.hatch(path, ...)  short parallel strokes that stop at the path's edge, each with its own gap, length and lean
  p.brush(path, ...)  a line that swells and thins, as a filled shape
"""
import math, random, re

INK, CREAM, NIGHT = "#14110d", "#EFE6CF", "#1c2226"
NUM = re.compile(r"[a-zA-Z]|[-+]?(?:\d*\.\d+|\d+\.?)(?:e[-+]?\d+)?")


def parse(d):
    """A path as absolute M, L, C, Q and Z segments."""
    t, i, out, c = NUM.findall(d), 0, [], None
    x = y = sx = sy = 0.0
    lc = None  # the last control point, for S and T
    def n():
        nonlocal i
        i += 1
        return float(t[i - 1])
    while i < len(t):
        if t[i].isalpha():
            c = t[i]; i += 1
            if c in "Zz":
                out.append(("Z",)); x, y = sx, sy; lc = None; continue
        r, C = c.islower(), c.upper()
        ox, oy = (x, y) if r else (0, 0)
        if C == "M":
            x, y = n() + ox, n() + oy; sx, sy = x, y; out.append(("M", x, y)); c = "l" if r else "L"; lc = None
        elif C == "L":
            x, y = n() + ox, n() + oy; out.append(("L", x, y)); lc = None
        elif C == "H":
            x = n() + ox; out.append(("L", x, y)); lc = None
        elif C == "V":
            y = n() + oy; out.append(("L", x, y)); lc = None
        elif C == "C":
            a = [n() + (ox if k % 2 == 0 else oy) for k in range(6)]; out.append(("C", *a)); x, y = a[4:]; lc = ("C", a[2], a[3])
        elif C == "S":
            a = [n() + (ox if k % 2 == 0 else oy) for k in range(4)]; q = (2 * x - lc[1], 2 * y - lc[2]) if lc and lc[0] == "C" else (x, y)
            out.append(("C", *q, *a)); x, y = a[2:]; lc = ("C", a[0], a[1])
        elif C == "Q":
            a = [n() + (ox if k % 2 == 0 else oy) for k in range(4)]; out.append(("Q", *a)); x, y = a[2:]; lc = ("Q", a[0], a[1])
        elif C == "T":
            a = [n() + ox, n() + oy]; q = (2 * x - lc[1], 2 * y - lc[2]) if lc and lc[0] == "Q" else (x, y); out.append(("Q", *q, *a)); x, y = a; lc = ("Q", *q)
        else:
            raise ValueError("path command " + c)
    return out


def tf(segs, sx=1, sy=None, dx=0, dy=0, rot=0, cx=0, cy=0):
    """Turn (degrees, round cx, cy), scale, then move."""
    sy = sx if sy is None else sy; a = math.radians(rot); co, si = math.cos(a), math.sin(a); out = []
    for s in segs:
        v = []
        for k in range(1, len(s), 2):
            X, Y = s[k] - cx, s[k + 1] - cy
            v += [(X * co - Y * si + cx) * sx + dx, (X * si + Y * co + cy) * sy + dy]
        out.append((s[0], *v))
    return out


def fmt(v, nd=1):
    s = ("%%.%df" % nd) % v
    if "." in s: s = s.rstrip("0").rstrip(".")
    if s in ("-0", ""): s = "0"
    return s.replace("0.", ".", 1) if s.startswith("0.") else s.replace("-0.", "-.", 1) if s.startswith("-0.") else s


def join(nums):
    s = ""
    for k in nums:
        if s and not k.startswith("-") and not (k.startswith(".") and "." in re.split(r"[-a-zA-Z ]", s)[-1]): s += " "
        s += k
    return s


def write(segs, nd=1, K=1):
    """Short relative path text; positions are rounded before the difference is taken, so nothing drifts."""
    if K != 1: segs, nd = tf(segs, K), 0
    out, cx, cy, sx, sy, last = "", 0.0, 0.0, 0.0, 0.0, None
    R = lambda v: round(v, nd)
    for s in segs:
        if s[0] == "Z": out += "z"; cx, cy, last = sx, sy, "z"; continue
        v = [R(k) for k in s[1:]]
        if s[0] == "M":
            rel = join([fmt(v[0] - cx, nd), fmt(v[1] - cy, nd)]); ab = join([fmt(v[0], nd), fmt(v[1], nd)])
            out += ("m" + rel) if out and len(rel) < len(ab) else ("M" + ab)
            cx, cy = v; sx, sy = v; last = "m"; continue
        if s[0] == "L":
            dx, dy = R(v[0] - cx), R(v[1] - cy)
            if dx == 0 and dy == 0: continue
            c, n = ("v", [fmt(dy, nd)]) if dx == 0 else ("h", [fmt(dx, nd)]) if dy == 0 else ("l", [fmt(dx, nd), fmt(dy, nd)])
        else:
            c, n = s[0].lower(), [fmt(k - (cx if i % 2 == 0 else cy), nd) for i, k in enumerate(v)]
        t = join(n)
        out += t if c == last and t.startswith("-") else (" " + t if c == last else c + t)
        cx, cy, last = v[-2], v[-1], c
    return out


def flat(segs, step=1.2):
    """The path's outlines as lists of points."""
    lines, cur, x, y = [], [], 0, 0
    for s in segs:
        if s[0] == "M":
            if len(cur) > 1: lines.append(cur)
            cur = [(s[1], s[2])]
        elif s[0] == "Z":
            if cur: cur.append(cur[0]); lines.append(cur); cur = [cur[0]]
        elif s[0] == "L":
            cur.append((s[1], s[2]))
        else:
            P = [(x, y)] + [(s[k], s[k + 1]) for k in range(1, len(s), 2)]
            L = sum(math.dist(P[k], P[k + 1]) for k in range(len(P) - 1)); m = max(2, int(L / step))
            for k in range(1, m + 1):
                t = k / m; Q = P
                while len(Q) > 1: Q = [((1 - t) * a[0] + t * b[0], (1 - t) * a[1] + t * b[1]) for a, b in zip(Q, Q[1:])]
                cur.append(Q[0])
        x, y = cur[-1] if cur else (x, y)
    if len(cur) > 1: lines.append(cur)
    return lines


class Pen:
    def __init__(self, seed, wob=.5, K=1, wave=9.0):
        self.r, self.wob, self.K, self.wave = random.Random(seed), wob, K, wave
        self.g = {}
        self.seed = seed

    def j(self, a=1.0): return (self.r.random() - .5) * 2 * a

    def _g(self, ix, iy):
        k = (ix, iy)
        if k not in self.g:
            q = random.Random((self.seed * 73856093) ^ (ix * 19349663) ^ (iy * 83492791)); a = q.random() * math.tau
            self.g[k] = (math.cos(a) * (.4 + .6 * q.random()), math.sin(a) * (.4 + .6 * q.random()))
        return self.g[k]

    def stray(self, x, y, amp=None):
        """How far the hand strays at this place: smooth, so neighbours stray together."""
        a = self.wob if amp is None else amp
        if not a: return x, y
        u, v = x / self.wave, y / self.wave; iu, iv = math.floor(u), math.floor(v); fu, fv = u - iu, v - iv
        fu, fv = fu * fu * (3 - 2 * fu), fv * fv * (3 - 2 * fv); dx = dy = 0
        for a0, b0, w in ((0, 0, (1 - fu) * (1 - fv)), (1, 0, fu * (1 - fv)), (0, 1, (1 - fu) * fv), (1, 1, fu * fv)):
            g = self._g(iu + a0, iv + b0); dx += g[0] * w; dy += g[1] * w
        return x + dx * a, y + dy * a

    def hand(self, segs, amp=None, bend=7):
        """Strays every point; a straight line longer than `bend` bows a little."""
        a = self.wob if amp is None else amp
        if not a: return segs
        out, x, y = [], 0, 0
        for s in segs:
            if s[0] == "Z": out.append(s); continue
            if s[0] == "L" and math.dist((x, y), s[1:]) > bend:
                L = math.dist((x, y), s[1:]); mx, my = (x + s[1]) / 2, (y + s[2]) / 2; o = self.j(a * min(1.6, L / 16)); nx, ny = -(s[2] - y) / L, (s[1] - x) / L
                out.append(("Q", *self.stray(mx + nx * o, my + ny * o, a), *self.stray(s[1], s[2], a)))
            else:
                v = []
                for k in range(1, len(s), 2): v += self.stray(s[k], s[k + 1], a)
                out.append((s[0], *v))
            x, y = s[-2], s[-1]
        return out

    def segs(self, d, wob=None, **t):
        s = parse(d) if isinstance(d, str) else d
        if t: s = tf(s, **t)
        return self.hand(s, wob)

    def d(self, d, wob=None, nd=1, **t): return write(self.segs(d, wob, **t), nd, self.K)

    def hatch(self, d, gap=1.7, ang=-45, brk=.25, trim=.8, lean=4, over=0, nd=1, wob=None, keep=1.0, run=None, rim=None, **t):
        """Strokes at `ang` inside a closed path. brk: how often a stroke is broken; trim: how far ends fall short.
        run=(a, b, c, d): short strokes a to b long with gaps of c to d instead of whole ones.
        rim=(x, y): only where the path moved by x, y no longer covers it, so the strokes hug the side away from the light."""
        polys = flat(self.segs(d, wob, **t)); a = math.radians(ang); co, si = math.cos(a), math.sin(a)
        rot = [[(x * co + y * si, -x * si + y * co) for x, y in p] for p in polys]
        ys = [q[1] for p in rot for q in p]; y = min(ys) + gap * .6; out = []
        cut = [[(q[0] + rim[0] * co + rim[1] * si, q[1] - rim[0] * si + rim[1] * co) for q in p] for p in rot] if rim else []
        while y < max(ys):
            xs = []
            for p in rot:
                for (x1, y1), (x2, y2) in zip(p, p[1:]):
                    if (y1 <= y) != (y2 <= y): xs.append(x1 + (y - y1) * (x2 - x1) / (y2 - y1))
            xs.sort(); spans = list(zip(xs[::2], xs[1::2]))
            for p in cut:
                c = sorted(x1 + (y - y1) * (x2 - x1) / (y2 - y1) for (x1, y1), (x2, y2) in zip(p, p[1:]) if (y1 <= y) != (y2 <= y))
                for a0, b0 in zip(c[::2], c[1::2]): spans = [k for u, v in spans for k in ((u, min(v, a0)), (max(u, b0), v)) if k[1] - k[0] > .3]
            for u, v in spans:
                u, v = u + abs(self.j(trim)) - over, v - abs(self.j(trim)) + over
                if v - u < 1.1 or self.r.random() > keep: continue
                parts = [(u, v)]
                if run:
                    parts, q = [], u + self.r.random() * run[3]
                    while q < v - run[0] * .6:
                        e = min(v, q + run[0] + self.r.random() * (run[1] - run[0]))
                        if self.r.random() < .82: parts.append((q, e))
                        q = e + run[2] + self.r.random() * (run[3] - run[2])
                elif v - u > 5 and self.r.random() < brk:
                    m = u + (v - u) * (.35 + .4 * self.r.random()); g = .6 + self.r.random() * .9; parts = [(u, m - g), (m + g, v)]
                for p, q in parts:
                    if q - p < .9: continue
                    k = math.tan(math.radians(self.j(lean))) * (q - p) / 2; y0, y1 = y - k, y + k
                    out += [("M", p * co - y0 * si, p * si + y0 * co), ("L", q * co - y1 * si, q * si + y1 * co)]
            y += gap * (1 + self.j(.28))
        return write(out, nd, self.K)

    def brush(self, d, w=1.6, ends=(.25, .1), at=.45, n=None, nd=1, wob=None, **t):
        """A pen line that swells to w at `at` of its length and thins to the given shares of w at its ends."""
        out = []
        for p in flat(self.segs(d, wob, **t), .6):
            L = [0]
            for a, b in zip(p, p[1:]): L.append(L[-1] + math.dist(a, b))
            T = L[-1] or 1; k = n or max(3, min(14, int(T / 6) + 2)); q = []
            for i in range(k + 1):
                s = T * i / k; m = next(m for m in range(1, len(L)) if L[m] >= s - 1e-9); f = (s - L[m - 1]) / ((L[m] - L[m - 1]) or 1)
                a, b = p[m - 1], p[m]; h = math.hypot(b[0] - a[0], b[1] - a[1]) or 1; u = i / k
                e = ends[0] + (1 - ends[0]) * math.sin(math.pi / 2 * u / at) if u < at else ends[1] + (1 - ends[1]) * math.sin(math.pi / 2 * (1 - u) / (1 - at))
                q.append((a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, -(b[1] - a[1]) / h * w * e / 2, (b[0] - a[0]) / h * w * e / 2))
            for sd, ps in ((1, q), (-1, q[::-1])):
                pts = [(x + sd * nx, y + sd * ny) for x, y, nx, ny in ps]
                out.append(("M" if sd == 1 else "L", *pts[0]))
                for a, b in zip(pts[1:-1], pts[2:]): out.append(("Q", *a, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2)) if b is not pts[-1] else out.append(("Q", *a, *b))
            out.append(("Z",))
        return write(out, nd, self.K)

    def dots(self, d, gap=2.2, nd=1, keep=1.0, wob=None, **t):
        """Ink stipple inside a closed path (draw it with a round-capped stroke)."""
        polys = flat(self.segs(d, wob, **t)); xs = [q[0] for p in polys for q in p]; ys = [q[1] for p in polys for q in p]; out = []; y = min(ys) + gap / 2; row = 0
        while y < max(ys):
            x = min(xs) + (gap / 2 if row % 2 else 0)
            while x < max(xs):
                px, py = x + self.j(gap * .35), y + self.j(gap * .35); c = False
                for p in polys:
                    for (x1, y1), (x2, y2) in zip(p, p[1:]):
                        if (y1 <= py) != (y2 <= py) and px < x1 + (py - y1) * (x2 - x1) / (y2 - y1): c = not c
                if c and self.r.random() < keep: out += [("M", px, py), ("L", px + max(.1, 1 / self.K), py)]
                x += gap
            y += gap * .87; row += 1
        return write(out, nd, self.K)

    def ring(self, cx, cy, rx, ry=None, k=9, rough=.05):
        """A circle drawn by hand: closed, smooth, never quite round."""
        ry = ry or rx; p = []
        for i in range(k):
            a = math.tau * i / k + self.j(.12); f = 1 + self.j(rough); p.append((cx + math.cos(a) * rx * f * 1.04, cy + math.sin(a) * ry * f * 1.04))
        m = lambda a, b: ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); o = [("M", *m(p[-1], p[0]))]
        for i in range(k): o.append(("Q", *p[i], *m(p[i], p[(i + 1) % k])))
        return write(o + [("Z",)], 1, self.K)


def tag(name, **a):
    """tag("path", d=..., fill=..., w=...) -> text; w is stroke-width, s stroke, o opacity."""
    k = {"w": "stroke-width", "s": "stroke", "o": "opacity", "lc": "stroke-linecap", "lj": "stroke-linejoin", "da": "stroke-dasharray", "tr": "transform", "fo": "fill-opacity", "so": "stroke-opacity"}
    inner = a.pop("_", None); s = "".join(' %s="%s"' % (k.get(x, x.replace("_", "-")), v if isinstance(v, str) else fmt(v, 2)) for x, v in a.items() if v is not None)
    return "<%s%s/>" % (name, s) if inner is None else "<%s%s>%s</%s>" % (name, s, inner, name)
