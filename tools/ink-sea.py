#!/usr/bin/env python3
"""Bakes Atlas's drawings (0.15.92): ink/deep.svg (the water its sounding chart hangs in), ink/boat.svg (the boat the
line runs down from), ink/marks.svg (waves, a fish, an octopus: the three depths the share text names; and the lead, for the box that is next)
and ink/sounding.svg (the same sea, wide, for the share picture; the marks lie in a row under it).

  python3 tools/ink-sea.py            writes the four files

The picture is only the water: y 0 is the surface, y 340 is 1,000 fathoms, the last 30 units are the sea bed. It is
stretched over its box, so the boat, the rope and the figures are drawn on top by the page itself. Flat bands with an
uneven inked edge, light from the top right that fades out by 400 fathoms, a shoal, a whale far behind, and at the bottom
the giant octopus the share text uses for 750 fathoms and more. Every number comes from a fixed seed."""
import math, os, random

R = random.Random(91)
INK = "#0b1011"
W, H = 264, 370


def f(v):
    s = "%.1f" % v
    return s[:-2] if s.endswith(".0") else s


def cr(pts, closed=False, k=1 / 6):
    """a smooth pen line through the points (Catmull-Rom: each control point mirrors the one before it, so "s" says it all),
    written in whole numbers at twice the size, which is lighter and still exact to half a unit"""
    pts = [(2 * x, 2 * y) for x, y in pts]
    n = len(pts)
    get = (lambda i: pts[i % n]) if closed else (lambda i: pts[max(0, min(n - 1, i))])
    px, py = round(pts[0][0]), round(pts[0][1])
    d = "M%d %d" % (px, py)
    for i in range(n if closed else n - 1):
        p0, p1, p2, p3 = get(i - 1), get(i), get(i + 1), get(i + 2)
        c1 = (p1[0] + (p2[0] - p0[0]) * k, p1[1] + (p2[1] - p0[1]) * k)
        c2 = (p2[0] - (p3[0] - p1[0]) * k, p2[1] - (p3[1] - p1[1]) * k)
        vals = [round(v) for v in (c1[0] - px, c1[1] - py, c2[0] - px, c2[1] - py, p2[0] - px, p2[1] - py)]
        d += "c" + num(vals) if not i else "s" + num(vals[2:]) if i == 1 else glue(num(vals[2:]))
        px, py = px + vals[4], py + vals[5]
    return d + ("z" if closed else "")


def num(vals):
    out = ""
    for v in vals:
        s = f(v)
        s = s.replace("0.", ".") if s.startswith("0.") else s.replace("-0.", "-.") if s.startswith("-0.") else s
        if s in ("-0", "-.0"):
            s = "0"
        out += s if (not out or s.startswith("-")) else " " + s
    return out


def glue(s):
    return s if s[0] == "-" else " " + s


def spline(ctrl, n):
    """n points spread evenly along a smooth curve through ctrl"""
    pts = []
    for i in range(len(ctrl) - 1):
        p = [ctrl[max(0, i - 1)], ctrl[i], ctrl[i + 1], ctrl[min(len(ctrl) - 1, i + 2)]]
        for s in range(24):
            t = s / 24
            pts.append(tuple(0.5 * (2 * p[1][a] + (p[2][a] - p[0][a]) * t + (2 * p[0][a] - 5 * p[1][a] + 4 * p[2][a] - p[3][a]) * t * t + (3 * p[1][a] - p[0][a] - 3 * p[2][a] + p[3][a]) * t ** 3) for a in (0, 1)))
    pts.append(ctrl[-1])
    ds = [0]
    for a, b in zip(pts, pts[1:]):
        ds.append(ds[-1] + math.dist(a, b))
    out, j = [], 0
    for i in range(n):
        g = ds[-1] * i / (n - 1)
        while j < len(ds) - 2 and ds[j + 1] < g:
            j += 1
        u = (g - ds[j]) / max(1e-6, ds[j + 1] - ds[j])
        out.append((pts[j][0] + (pts[j + 1][0] - pts[j][0]) * u, pts[j][1] + (pts[j + 1][1] - pts[j][1]) * u))
    return out


def arm(ctrl, w0, w1, n=15, side=1, cups=True, pw=0.8):
    """a tapering arm: its outline, and the suckers along one side as (x, y, radius)"""
    c = spline(ctrl, n)
    left, right, cup = [], [], []
    fine = spline(ctrl, 400)
    for i, p in enumerate(c):
        a, b = c[max(0, i - 1)], c[min(n - 1, i + 1)]
        L = math.dist(a, b) or 1
        nx, ny = -(b[1] - a[1]) / L, (b[0] - a[0]) / L
        t = i / (n - 1)
        w = (w0 + (w1 - w0) * t ** pw) / 2 * (1 + R.uniform(-.04, .04))
        left.append((p[0] + nx * w, p[1] + ny * w))
        right.append((p[0] - nx * w, p[1] - ny * w))
    if cups:
        total = sum(math.dist(u, v) for u, v in zip(fine, fine[1:]))
        for s0, s1, k in ((.13, .4, 3), (.4, .68, 4), (.68, .97, 5)):
            mid = (w0 + (w1 - w0) * ((s0 + s1) / 2) ** pw) / 2
            line = []
            for j in range(k):
                s = s0 + (s1 - s0) * j / (k - 1)
                i = min(399, int(s * 399))
                p, q, b = fine[i], fine[max(0, i - 3)], fine[min(399, i + 3)]
                L = math.dist(q, b) or 1
                w = (w0 + (w1 - w0) * s ** pw) / 2 * .5 * side
                line.append((p[0] - (b[1] - q[1]) / L * w, p[1] + (b[0] - q[0]) / L * w))
            size = max(1.5, mid * .66)
            gap = size * 1.18 + .9
            length = sum(math.dist(u, v) for u, v in zip(line, line[1:])) * 1.02
            cup.append((cr(line), size, length / max(1, round(length / gap))))
    return cr(left + right[::-1], True), cup


def edge(y, amp, seed):
    """the uneven edge of a band of water, from side to side"""
    r = random.Random(seed)
    a, b, c = r.uniform(0, 6.28), r.uniform(0, 6.28), r.uniform(.8, 1.3)
    return [(x, y + amp * (math.sin(x / 41 * c + a) + .55 * math.sin(x / 17 + b)) + r.uniform(-.5, .5)) for x in range(-6, W + 31, 30)]


def tick(x, y, n=0):
    """one of the two groups of short pen strokes (they are in the picture's defs)"""
    return '<use href="#%s" x="%d" y="%d"/>' % ("hk"[n % 2], round(x), round(y))


out = []
add = out.append
add('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d" preserveAspectRatio="none">' % (2 * W, 2 * H))

# ---- the water: each band is painted down to the bottom, so only its top edge is drawn
BANDS = [(-9, "#7E9C93"), (38, "#6b8a84"), (82, "#4f6f6b"), (130, "#3b5a58"), (182, "#2b4a4b"), (236, "#1d3436"), (290, "#13242a")]
strokes, ticks = "", ""
for i, (y, col) in enumerate(BANDS):
    if i == 0:
        add('<path d="M0 0h%dv%dH0z" fill="%s"/>' % (2 * W, 2 * H, col))
        continue
    e = edge(y, 3.1, 40 + i)
    add('<path d="%sV%dH-12z" fill="%s"/>' % (cr(e), 2 * H, col))
    strokes += cr(e)
    # short pen strokes hang under the edge, in small groups, as on an engraved chart
    for g in range(3):
        ticks += tick(14 + g * 86 + R.uniform(0, 44), y + 6 + R.uniform(-1, 1), g + i)
add('<path d="%s" fill="none" stroke="%s" stroke-width="2.2" opacity=".5"/><g transform="scale(2)">' % (strokes, INK))
add('<g stroke="%s" stroke-linecap="round" opacity=".32">%s</g>' % (INK, ticks))

# ---- light from the top right, gone by about 400 fathoms
add('<linearGradient id="l" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#F6EEDC" stop-opacity=".36"/><stop offset=".5" stop-color="#F6EEDC" stop-opacity=".11"/><stop offset="1" stop-color="#F6EEDC" stop-opacity="0"/></linearGradient>')
add('<path d="M206 0h34L141 160H92zM166 0h19L74 160H38zM255 0h9v22L183 160h-26z" fill="url(#l)"/>')

# ---- a whale passes far behind: hardly darker than the water, a thin light along its back
WHALE = "M2 20C2 10 8 5 20 5c20-3 46-1 64 5 14 4 24 8 34 7 4-5 10-9 18-10-2 6-5 10-9 13 5 3 9 8 10 14-8-2-14-6-18-10-13 3-27 6-41 6-8 1-12 6-20 7 0-3 1-6 2-7-16 1-34 2-46 0C6 29 2 26 2 20z"
add('<g transform="translate(26 158)rotate(-15)"><path d="%s" fill="#33504f"/><path d="M3 15C5 8 11 5 20 5c20-3 46-1 64 5 14 4 24 8 34 7 4-5 10-9 18-10" fill="none" stroke="#7E9C93" stroke-width="1.2" stroke-linecap="round" opacity=".8"/><path d="M4 24c9 2 19 2 30-1M39 19.500h0" fill="none" stroke="#1d3436" stroke-width="1.500" stroke-linecap="round"/><g stroke="#1d3436" stroke-linecap="round" opacity=".6"><use href="#h" x="54" y="25"/><use href="#k" x="78" y="22"/></g></g>' % WHALE)

open_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "ink")
defs, layer = [], []


def shape(id_, d, base, shade, rim, sh, sw, rw, extra=""):
    """one shape of an inked figure: a band of shade on its lower left, a thin rim of light on its upper right"""
    defs.append('<path id="%s" d="%s"/><clipPath id="%sc"><use href="#%s"/></clipPath>' % (id_, d, id_, id_))
    s = '<g clip-path="url(#%sc)"><use href="#%s" fill="%s"/><g fill="none"><use href="#%s" x="%s" y="-%s" stroke="%s" stroke-width="%s"/>' % (id_, id_, base, id_, f(2 * sh), f(2 * sh), shade, f(2 * sw))
    return s + (extra and '<g transform="scale(2)">%s</g>' % extra) + '<use href="#%s" x="-3" y="3" stroke="%s" stroke-width="%s"/></g></g>' % (id_, rim, f(2 * rw))


def figure(ids, parts, w=3.4):
    """the parts of a figure share one outline, heavier on the shadow side, so an arm grows out of the body without a seam"""
    return '<g fill="%s" stroke="%s" stroke-width="%s" stroke-linejoin="round" transform="translate(-1 1)">%s</g>%s' % (INK, INK, f(2 * w), "".join('<use href="#%s"/>' % i for i in ids), "".join(parts))


def cupline(id_, cups, col):
    """suckers: each line of dots is drawn in ink and then a little smaller in its colour"""
    s = ""
    for k, (d, size, gap) in enumerate(cups):
        defs.append('<path id="%s%d" d="%s" stroke-dasharray="0 %s"/>' % (id_, k, d, f(2 * gap)))
        s += '<use href="#%s%d" stroke="%s" stroke-width="%d"/><use href="#%s%d" stroke="%s" stroke-width="%d"/>' % (id_, k, INK, round(2 * size + 2.6), id_, k, col, round(2 * size))
    return '<g fill="none" stroke-linecap="round">%s</g>' % s


defs.append('<path id="h" d="M0 0l-5 5M5-1l-6 6M10 0l-5 5M15-1l-6 6M20 1l-4 4"/><path id="k" d="M0 0l-4 4M5-1l-6 6M10 0l-5 5"/>')


# ---- rocks at both sides of the deep
rockL = [(-8, 214), (6, 220), (13, 236), (25, 246), (24, 262), (37, 276), (35, 292), (48, 306), (55, 324), (72, 336), (84, 352), (104, 360), (110, 380), (-8, 380)]
rockR = [(272, 180), (262, 188), (257, 204), (247, 212), (249, 230), (240, 244), (243, 262), (234, 280), (238, 300), (226, 318), (222, 338), (208, 352), (204, 380), (272, 380)]


for pts in (rockL, rockR):
    d = "M" + "L".join("%d %d" % (x + R.uniform(-1.5, 1.5), y + R.uniform(-1.5, 1.5)) for x, y in pts) + "z"
    add('<path d="%s" fill="#0f1d21" stroke="%s" stroke-width="1.8" stroke-linejoin="round"/>' % (d, INK))
add('<g stroke="#35565a" stroke-linecap="round" opacity=".8">%s</g>' % "".join(tick(x, y, 1) for x, y in ((9, 243), (17, 268), (28, 298), (45, 330), (251, 222), (249, 252), (243, 290))))

# ---- a shoal of small fish
defs.append('<path id="s" d="M0 0c3-3.400 9-3.800 13-.6l4.600-3.200-.9 3.900 1.300 3.400-5-2.600C9 4 3 3.600 0 0z"/>')
shoal = "".join('<use href="#s" transform="translate(%s %s)rotate(%s)scale(%s)"/>' % (x, y, R.randint(-9, 3), s) for x, y, s in (
    (154, 92, 1.0), (174, 85, .9), (192, 93, 1.05), (167, 103, .85), (186, 106, .95), (208, 100, .8), (142, 105, .8), (203, 84, .75), (177, 116, .75)))
add('<g fill="#20393b" stroke="#A9BFB7" stroke-width=".7" stroke-linejoin="round">%s</g>' % shoal)

add("</g>")

# ---- the giant octopus, in the colours a lantern would barely reach
N = 11
back = [
    ([(142, 330), (114, 334), (90, 318), (77, 290), (76, 264), (88, 247), (102, 250), (102, 263), (93, 265)], 16, 2.8, -1),
    ([(204, 326), (226, 320), (240, 298), (241, 272), (231, 251), (217, 246), (209, 255), (215, 263)], 15, 2.8, 1),
]
front = [
    ([(140, 344), (112, 358), (76, 358), (44, 346), (26, 324), (27, 304), (41, 300), (47, 311), (39, 317)], 21, 3.4, -1),
    ([(206, 342), (232, 354), (252, 342), (259, 321), (250, 306), (239, 310), (242, 319)], 20, 3.6, 1),
]
cups, ids, parts = [], [], []
for i, (ctrl, a, b, side) in enumerate(back):
    d, c = arm(ctrl, a, b, N, side)
    cups += c
    ids.append("ab"[i])
    parts.append(shape("ab"[i], d, "#4a2620", "#2c1614", "#8a5040", 2.4, 6, 1.2))
layer.append(figure(ids, parts, 3))
layer.append(cupline("p", cups, "#96705f"))
head = [(118, 372), (128, 350), (138, 334), (140, 320), (132, 311), (133, 297), (142, 289), (137, 273), (140, 253), (152, 238), (170, 229), (190, 231), (206, 242), (214, 260), (212, 278), (205, 290), (213, 298), (215, 311), (207, 321), (209, 334), (219, 350), (230, 372)]
spots = "".join("M%s %sh0" % (x, y) for x, y in ((165, 246), (180, 242), (194, 251), (184, 260), (201, 265), (170, 263), (192, 275), (157, 258), (176, 276), (160, 275)))
extra = '<path d="%s" stroke="#3a1d18" stroke-width="5" stroke-linecap="round" opacity=".7"/>' % spots
extra += '<g stroke="%s" stroke-linecap="round" opacity=".7">%s</g>' % (INK, "".join(tick(x, y, n) for x, y, n in ((147, 258, 1), (144, 271, 0), (147, 284, 1), (146, 330, 1), (138, 342, 0))))
extra += '<path d="M176 352c-1-8-3-14-7-19M200 350c-1-8-4-13-9-17M152 350c2-8 5-13 9-16" stroke="%s" stroke-width="1.300" stroke-linecap="round" opacity=".75"/>' % INK
cups, ids, parts = [], [], []
for i, (ctrl, a, b, side) in enumerate(front):
    d, c = arm(ctrl, a, b, N, side)
    cups += c
    ids.append("de"[i])
    parts.append(shape("de"[i], d, "#61332a", "#3a1d19", "#b06a54", 2.8, 8, 1.5))
parts.append(cupline("q", cups, "#c08f7b"))
parts.append(shape("m", cr(head, True), "#61332a", "#3a1d19", "#b06a54", 6, 17, 2, extra))
layer.append(figure(ids + ["m"], parts))
# the eyes sit on the two swellings of the head: a heavy lid, a bar of a pupil, a glint of the lantern
defs.append('<g id="y"><path d="M-10 2C-7-5.500 5-6.500 9 .5 5 6.500-6 7-10 2z" fill="#dab66b" stroke="%s" stroke-width="1.700"/><path d="M-6.500 1.500l12-.6v2.300l-11.300.6z" fill="%s"/><path d="M-12 2.500C-9-8 6-10 11.500 1 5-3-5-2.500-12 2.500z" fill="#4a2620" stroke="%s" stroke-width="1.500" stroke-linejoin="round"/></g>' % (INK, INK, INK))
layer.append('<g transform="scale(2)"><use href="#y" transform="translate(145 305)rotate(9)"/><use href="#y" transform="translate(203 305)scale(-1 1)rotate(9)"/><path d="M149 304.500h0M207 303.500h0" stroke="#F6EEDC" stroke-width="2" stroke-linecap="round"/></g>')

# ---- the bed in front of it
bed = [(-6, 366), (20, 361), (44, 366), (72, 363), (96, 367), (112, 362), (124, 349), (139, 345), (150, 351), (164, 349), (176, 342), (193, 345), (203, 353), (219, 350), (232, 360), (250, 364), (270, 362)]
layer.append('<path d="%sV760H-12z" fill="#0a1214" stroke="%s" stroke-width="3"/><g transform="scale(2)" stroke="#2b4a4b" stroke-linecap="round" opacity=".9">%s</g>' % (cr(bed), INK, "".join(tick(x, y, n) for x, y, n in ((128, 353, 1), (176, 350, 0), (214, 357, 1)))))
out.insert(1, "<defs>%s</defs>" % "".join(defs))
out += layer
add("</svg>")
svg = "".join(out)

# ---- the boat: a small open boat, its lantern on a crook at the bow, the site's turtle minding the line
BOAT = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 46"><g stroke="#0b1011" stroke-linejoin="round" stroke-linecap="round">
<circle cx="56" cy="13" r="8" fill="#F3C46B" opacity=".22" stroke="none"/>
<path d="M50 24V7c0-4.500 5.500-5 6-.5" fill="none" stroke-width="3.600"/><path d="M50 24V7c0-4.500 5.500-5 6-.5" fill="none" stroke="#c08a50" stroke-width="1.500"/>
<path d="M53.600 9.500h4.800l1 7.500h-6.800z" fill="#F3C46B" stroke-width="1.200"/><path d="M52.800 9.500l3.200-3 3.200 3zM52.400 17h7.200v1.800h-7.200z" fill="#3a2614" stroke-width="1"/>
<path d="M3 24c14 3 42 2 57-6-14 1-42 3-57 6z" fill="#2c1b0e" stroke-width="1.300"/>
<path d="M30 22c-1-5 1-10 5-11.500 3-1 5.500 1 5 4-.4 2.500-2.500 3-3 5.500z" fill="#7d9a5a" stroke-width="1.400"/><circle cx="37.200" cy="13.300" r=".9" fill="#0b1011" stroke="none"/>
<path d="M12 25c0-8 5-12.500 11.500-12.500S35 17 35 25z" fill="#EFE6CF" stroke-width="1.600"/><path d="M17.500 24.500l1.500-7 4.500-4.500M23.500 13l5 4.500 1.500 7M19 17.500h9.500" fill="none" stroke-width="1"/><path d="M19.500 18h8.500l1.500 6.500h-11z" fill="#C9A257" stroke="none"/><path d="M13 24c.3-5 2.500-8 5-9.500l-.8 9.500z" fill="#A9BFB7" stroke="none"/>
<path d="M3 24c16 6 42 4 57-6-1 10-5 18-11 23-9 3-27 3.500-36 .5C7 38 3.500 31 3 24z" fill="#0b1011" stroke-width="2.600" transform="translate(-.8 .8)"/>
<path d="M3 24c16 6 42 4 57-6-1 10-5 18-11 23-9 3-27 3.500-36 .5C7 38 3.500 31 3 24z" fill="#8a5a2b" stroke-width="1.500"/>
<path d="M4 25.500c16 5.500 40 4 55-5.500l-.5 3.500c-15 8.500-38 10-54 5z" fill="#c08a50" stroke="none"/>
<path d="M4.500 29c16 5 39 3.500 54-5M7 34.500c14 4 33 3.500 48-3.500M10.500 39c12 3 27 3 40.500-1" fill="none" stroke-width="1.100"/>
<path d="M9 31l-2 2M13 32.500l-3.500 3.500M17.500 33.500l-4.500 4.500M22 34l-4.500 4.500M14 38.500l-1.500 1.500" fill="none" stroke-width=".9" opacity=".7"/></g></svg>"""

# ---- the three depths, one under the other in cells of 26: waves (under 400), a fish (400), an octopus (750); then the lead
MARKS = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 26 104"><g fill="none" stroke-linecap="round" stroke-linejoin="round">
<path d="M2 9c2.200 3.600 6 3.600 8 0 2 3.600 6 3.600 8 0 1.500 2.600 3.800 3.300 6 2.200M4 16c2.200 3.600 6 3.600 8 0 2 3.600 6 3.600 8 0" stroke="#14110d" stroke-width="1.700"/>
<path d="M2.500 39.500c4-6 11.500-7 16.500-1.800l5-4c-.9 3.600-.8 6.700.2 9.800l-5.200-3.300c-5 5-12.500 4.700-16.500-.7z" fill="#2b4a4b" stroke="#A9BFB7" stroke-width="1.500"/><path d="M10.500 36c1.400 2.200 1.400 4.600 0 7M14 38l2 .4M13.500 41l2-.2" stroke="#A9BFB7" stroke-width="1.100"/><circle cx="7" cy="38.600" r="1" fill="#F6EEDC"/>
<path d="M8 64.500c-.4 3-2 4.600-4 4-1.500-.5-1.700-2.100-.4-2.600M10 66c.2 4-1.800 7-4.300 6.800-1.500-.1-1.900-1.700-.7-2.300M12.200 66.500c.3 4-.6 7.600-2.400 8.500M18 64.500c.4 3 2 4.600 4 4 1.500-.5 1.700-2.100.4-2.600M16 66c-.2 4 1.800 7 4.300 6.800 1.500-.1 1.900-1.700.7-2.300M13.800 66.500c-.3 4 .6 7.600 2.400 8.500" stroke="#d98a70" stroke-width="1.800"/><path d="M7.600 65.500C5.500 60 8 54.500 13 54.500s7.500 5.500 5.400 11c-3 1.800-7.800 1.800-10.800 0z" fill="#74382b" stroke="#d98a70" stroke-width="1.500"/><circle cx="10.700" cy="63" r="1.200" fill="#F3C46B"/><circle cx="15.300" cy="63" r="1.200" fill="#F3C46B"/>
<path d="M10.300 84.500h5.400l3.600 14-1.800 3.500h-9l-1.800-3.500z" fill="#59676a" stroke="#0b1011" stroke-width="1.800"/><path d="M15.200 87l2 10" stroke="#A9BFB7" stroke-width="1.800"/><circle cx="13" cy="82" r="2.400" fill="#93a5a5" stroke="#0b1011" stroke-width="1.600"/></g></svg>"""


# ---- the share picture (site.js inkArtFor): 860 by 602, the surface at 108, a band of water for each of the three depths, light from the
# lantern side; the seven lines and the score stamp (lower right) go on top. Under it, y 602 to 654, the first three marks in cells of 52
def sounding():
    r = random.Random(1126)
    wave = lambda y, amp, seed: [(x / 2, (y + amp * (math.sin(x / 97 + seed) + .5 * math.sin(x / 41 + 2 * seed))) / 2) for x in range(-20, 921, 60)]
    o = ['<svg xmlns="http://www.w3.org/2000/svg" width="860" height="654"><defs>%s<radialGradient id="g" cx=".93" cy="0" r=".8"><stop stop-color="#F3C46B" stop-opacity=".5"/><stop offset=".5" stop-color="#F3C46B" stop-opacity=".12"/><stop offset="1" stop-color="#F3C46B" stop-opacity="0"/></radialGradient>' % "".join(d for d in defs)]
    o.append('<linearGradient id="r" x2="0" y2="1"><stop stop-color="#F6EEDC" stop-opacity=".34"/><stop offset=".6" stop-color="#F6EEDC" stop-opacity=".1"/><stop offset="1" stop-color="#F6EEDC" stop-opacity="0"/></linearGradient></defs>')
    o.append('<svg width="860" height="602"><path d="M0 0h860v602H0z" fill="#22343a"/><path d="M40 40h120M70 62h64M330 34h170M392 58h84M196 84h70" stroke="%s" stroke-width="4" stroke-linecap="round" opacity=".45"/><path d="M250 28h0M560 62h0M36 84h0" stroke="#EFE6CF" stroke-width="6" stroke-linecap="round" opacity=".7"/>' % INK)
    boat = BOAT[BOAT.index("<g"):BOAT.index("</svg>")]
    o.append('<g transform="translate(596 12) scale(3)">%s</g>' % boat)
    ticks, lines = "", ""
    for i, (y, col) in enumerate([(108, "#7E9C93"), (166, "#6b8a84"), (226, "#4f6f6b"), (292, "#3b5a58"), (364, "#2b4a4b"), (438, "#1d3436"), (524, "#13242a")]):
        d = cr(wave(y, 4, i * 1.7 + 1))
        o.append('<path d="%sV602H-20z" fill="%s"/>' % (d, col))
        lines += '<path d="%s" stroke-width="%s" opacity="%s"/>' % (d, 5 if not i else 3.4, 1 if not i else .5)
        for g in range(4):
            ticks += '<use href="#%s" x="%d" y="%d"/>' % ("hk"[(g + i) % 2], 16 + g * 108 + r.uniform(0, 70), (y + 16) / 2)
    o.append('<g fill="none" stroke="%s">%s</g><g transform="scale(2)" stroke="%s" stroke-width="1.2" stroke-linecap="round" opacity=".34">%s</g>' % (INK, lines, INK, ticks))
    o.append('<path d="M640 112h70L430 420H290zM556 112h40L290 400H210zM770 112h30L590 420h-70z" fill="url(#r)"/>')
    o.append('<g transform="translate(548 262) rotate(-9) scale(1.9)"><path d="%s" fill="#33504f"/><path d="M3 15C5 8 11 5 20 5c20-3 46-1 64 5 14 4 24 8 34 7 4-5 10-9 18-10" fill="none" stroke="#7E9C93" stroke-width="1.200" stroke-linecap="round" opacity=".8"/><path d="M4 24c9 2 19 2 30-1M39 19.500h0" fill="none" stroke="#1d3436" stroke-width="1.500" stroke-linecap="round"/></g>' % WHALE)
    o.append('<g fill="#20393b" stroke="#A9BFB7" stroke-width=".7" stroke-linejoin="round" transform="translate(290 0) scale(2)">%s</g>' % shoal)
    o.append('<path d="M-8 380L22 392L30 430L56 452L52 492L80 520L76 560L110 602H-8z" fill="#0f1d21" stroke="%s" stroke-width="4" stroke-linejoin="round"/>' % INK)
    o.append('<g transform="translate(-6 -30) scale(.86)">%s</g>' % "".join(layer[:-1]))
    o.append('<path d="M-8 580C60 566 120 588 190 574S330 562 400 578S560 566 640 580S800 570 868 582V612H-8z" fill="#0a1214" stroke="%s" stroke-width="4"/>' % INK)
    o.append('<path d="M0 0h860v602H0z" fill="url(#g)"/>')
    o.append('<path d="M-4 14C200 8 640 18 866 10M846-6C850 200 842 420 850 610M864 588C600 596 260 584-6 592M12 606C8 420 16 160 10-4" fill="none" stroke="#EFE6CF" stroke-width="21" stroke-linecap="round"/>')
    o.append("</svg>")
    marks = MARKS[MARKS.index("<g"):MARKS.index("</svg>")]
    cells = [m for m in marks[marks.index(">") + 1:marks.rindex("</g>")].split("\n") if m]
    o.append('<g fill="none" stroke-linecap="round" stroke-linejoin="round">%s</g>' % "".join('<g transform="translate(%d %d) scale(2)">%s</g>' % (52 * i, 602 - 52 * i, c) for i, c in enumerate(cells[:3])))
    return "".join(o) + "</svg>"


def tidy(s):
    """1.500 is written 1.5 and line breaks go"""
    import re
    s = s.replace("\n", "")
    s = re.sub(r"(\.\d*?[1-9])0+(?=\D)", r"\1", s)
    return re.sub(r"\.0+(?=\D)", "", s)


if __name__ == "__main__":
    import gzip
    for name, text in (("deep", svg), ("boat", BOAT), ("marks", MARKS), ("sounding", sounding())):
        text = tidy(text)
        with open(os.path.join(open_dir, name + ".svg"), "w") as fh:
            fh.write(text)
        print("ink/%s.svg" % name, len(text), "bytes,", len(gzip.compress(text.encode(), 9)), "compressed")
