"""The home page's scene: a ship under way along the day's four stops, on chart paper by lantern light. Written into
index.html between its two markers by `python3 tools/ink-art.py scene`; where each piece sits and how it moves is in
ink.css, section 19C. One small svg per moving part, so only transforms are animated. Drawn twice as large (K = 2).
"""
import gzip, math, os, re

from inkpen import INK, Pen, parse, tag, tf, write

PAGE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "index.html")
MARKS = "<!-- hero scene (tools/ink-art.py) -->", "<!-- /hero scene -->"
SAIL, SHADE, WOOD, DARK, RUST, LAMP, FOAM = "#F6EEDC", "#D3BE90", "#8a5a2b", "#55371c", "#A8442E", "#F3C46B", "#F6EEDC"
LAND, LSH = "#dab66b", "#a87f3c"


def path(d, **a): return tag("path", d=d, **a)
def g(_, **a): return tag("g", _=_, **a)
def svg(cls, vb, body): return '<svg class="%s" viewBox="%s">%s</svg>' % (cls, vb, body)


def sail(x, yt, yb, wt, wb, b):
    """A square sail filled by the wind: its outline, its shaded side, its seams."""
    h = yb - yt
    L = f"M{x-wt} {yt}Q{x} {yt+2.5} {x+wt} {yt-1}C{x+wt+b} {yt+h*.35} {x+wb+b} {yt+h*.72} {x+wb+1} {yb-1}Q{x+b*.7} {yb-h*.2} {x-wb} {yb+1}C{x-wb+b*.95} {yb-h*.28} {x-wt+b*.95} {yt+h*.33} {x-wt} {yt}Z"
    S = f"M{x-wt} {yt}L{x-wt*.45} {yt+1.6}C{x-wt*.45+b} {yt+h*.35} {x-wb*.35+b} {yb-h*.34} {x+wb*.25} {yb-h*.135}Q{x-wb*.4} {yb-h*.12} {x-wb} {yb+1}C{x-wb+b*.95} {yb-h*.28} {x-wt+b*.95} {yt+h*.33} {x-wt} {yt}Z"
    seams = "".join(f"M{x+wt*k} {yt+1.6}C{x+wt*k+b*.95} {yt+h*.35} {x+wb*k+b*.95} {yb-h*.32} {x+wb*k+1} {yb-h*.14}" for k in (-.3, .35))
    return L, S, seams


SAILS = {"f1": (134, 85, 111, 17, 20, 8), "f2": (134, 57, 82, 13, 17, 7), "f3": (134, 37, 54, 9, 12.5, 5),
         "m1": (94, 80, 112, 21, 25, 9), "m2": (94, 46, 77, 16, 21, 8.5), "m3": (94, 21, 43, 11, 15.5, 6),
         "z2": (52, 57, 78, 11, 14.5, 6), "z3": (52, 40, 54, 8, 10.5, 4)}


def ship():
    P = Pen(11, .5, 2, 14); D = P.d; o = []
    rig = "M52 40L24 98M52 40L94 60M94 14L58 108M94 14L134 44M134 28L205 91M94 80L80 119M94 80L108 120M134 80L122 119M134 80L148 111M52 78L62 109"
    o.append(path(D(rig, .3), s=INK, w=1.1))
    jibs = ["M136 45Q168 74 200 93.4Q178 97.4 163 105.6Q158 74 136 45Z", "M136 62Q158 86 184 99.4Q166 102.4 152 110Q149 84 136 62Z"]
    spank = "M51 83L27 73.6Q24 90 17.6 103Q34 101.6 50.6 106.6Q48 94 51 83Z"
    o.append(g(path(D(jibs[0])) + path(D(jibs[1]) + D(spank)), fill=SAIL, s=INK, w=2.2))
    o.append(path(D("M138 48Q158 76 163 104L169 102Q162 76 138 48ZM138 65Q149 86 152.400 108.500L158 106.500Q153 86 138 65ZM28 75Q25 90 19 102Q27 101 35 102Q39 88 39 79Z"), fill=SHADE))
    masts = "M50.900 109L51.300 38H52.800L53.600 109ZM92.300 122L93.200 10H95L96.200 122ZM132.500 113L133.200 25H134.800L136 113ZM168 116L203.600 90.200 204.600 91.600 170.600 119Z"
    o.append(path(D(masts), fill="#7a5230", s=INK, w=1.8))
    for names in (("f1", "f2", "f3"), ("m1", "m2", "m3"), ("z2", "z3")):
        A = [sail(*SAILS[n]) for n in names]; i = "hs" + names[0][0]
        o.append(g(tag("path", id=i, d="".join(D(a[0]) for a in A)), fill=SAIL))
        o.append(path("".join(D(a[1]) for a in A), fill=SHADE))
        o.append(path("".join(P.hatch(a[1], 3.1, -38, rim=(6, -3), trim=.8, brk=0, lean=0) for a in A), s=INK, w=1, o=.6))
        o.append(path("".join(D(a[2]) for a in A), s=INK, w=1, o=.5))
        o.append('<use href="#%s" stroke="%s" stroke-width="2.4"/>' % (i, INK))
    yards = "M72 79.400L117 77.600M77 45.400L111 43.800M82 20.600L106 19.200M116 84.400L152 82.600M120.400 56.400L148 54.800M124.600 36.400L143.600 35.200M40.600 56.400L63.600 55M43.600 39.400L60.400 38.400"
    o.append(path(D(yards), s=INK, w=4.2))
    hull = "M20 99C21 110 25 124 31 134C36 146 41 156 46 166L150 166C160 154 168 140 173 126C174 122 176 118 179 113L138 111.600L136.600 120.600C118 126 86 126 66 120.600L64.600 110.400L43 107.600L42.400 101.600Z"
    o.append(path(D(hull), fill=WOOD, s=INK, w=3.4))
    o.append(path(D("M31 134C70 143 130 143 170 133C165 146 158 156 150 166L46 166C41 156 36 146 31 134Z"), fill=DARK))
    o.append(path(D("M26.400 122C70 133 130 133 175 121L172.600 128C130 139 70 139 29 129Z"), fill="#dab66b", s=INK, w=1.4))
    o.append(path("".join(D(f"M{x} {131.2-abs(x-102)*.028-(.9 if x>102 else 0)}h4.800v4.800h-4.800z", .3) for x in (62, 76, 90, 104, 118, 132, 146)), fill=INK))
    o.append(path(D("M24 114C70 126 130 126 176 116M34 141C74 149 130 149 166 140M38 149C76 156 130 156 162 148"), s=INK, w=1.3, o=.75))
    o.append(path(P.hatch("M21 104L44 110L58 121L40 124L26 121Z", 3, -45, trim=.8, brk=0, lean=0) + P.hatch("M30 135L58 140L52 164H46Z", 3, -45, trim=.8, brk=0, lean=0), s=INK, w=1.1, o=.7))
    o.append(path(D("M19 95.600L43.600 98.400M43.600 104.400L65.400 107M137.600 107.600L180 109.200M66 117C86 122 118 122 136.400 117.400") + D("M24 96v4M31 97v4M38 98v4M48 105v4M55 106v4M62 107v4M142 108v4M150 108.400v4M158 108.600v4M166 108.800v4M74 119v4M84 120.500v3.500M94 121v3.500M104 121v3.500M114 120.500v3.500M124 119.500v4", .2), s=INK, w=2))
    o.append(path(D("M24.600 107l5 .800 1.200 6-4.600-.800zM32 108.400l5 .600 1 5.800-4.800-.600zM39.400 109.200l4.600.400.600 5.600-4.200-.400zM12.600 84.400h6.400l.800 7h-8zM12 84.400l4-3.600 3.800 3.600z", .2), fill=LAMP, s=INK, w=1.6))
    o.append(path(D("M16 91.400L20 97"), s=INK, w=2.4))
    o.append(path(D("M94.400 8C103 3 110 11 120 6C124 4 127 4 131 5.600C124 9 119 12 112 11.400C105 10.600 101 10 94.400 13.600Z") + D("M52.600 34C58 31 62 36 69 33L66 38C61 39.400 57 36.400 52.600 38.600ZM134.400 22C140 19 144 24 151 21L148 25.600C143 27 139 24.400 134.400 26.600Z"), fill=RUST, s=INK, w=1.8))
    o.append(path(D("M160 14Q165 8 170 12.500Q176 7 182 11M178 28Q182 23.500 186 27Q191 22.500 196 26M4 44Q8 39.500 12 43Q17 38 22 41.500", .3), s=INK, w=2))  # gulls
    return svg("hs-s", "0 0 420 330", "".join(o))


def rose():
    """Half a compass rose, rising behind the ship as the sun does on old charts, its rhumb lines the rays."""
    o = []; c, s = math.cos, math.sin
    L = lambda r0, r1, a: "M%.0f %.0fL%.0f %.0f" % (c(a) * r0, -s(a) * r0, c(a) * r1, -s(a) * r1)
    o.append(path("".join(L(112, 900, math.pi * k / 16) for k in range(1, 16)), s=INK, w=.8, o=.16))
    o.append(path("M-80 8A80 80 0 1 1 80 8Z", fill="#E8D7A6", s=INK, w=1.5))
    o.append(path("M-70 8A70 70 0 1 1 70 8", s=INK, w=.8))
    o.append(path("".join(L(70, 80, math.pi * k / 12) for k in range(13)), s=INK, w=.8))
    P = lambda r, w, sd, deg: write(tf(parse(f"M0 {-r}L{sd*w} {-w}L0 0Z"), rot=deg), 0)
    for r, w, degs, dark, light in ((44, 5, (-67.5, -22.5, 22.5, 67.5), "#8C6B30", "#E3D3A8"), (62, 7.5, (-45, 45), "#6b5426", "#E3D3A8"), (98, 9, (-90, 0, 90), "#7c3a22", "#EFE2BC")):
        o.append(g(path("".join(P(r, w, 1, d) for d in degs), fill=light) + path("".join(P(r, w, -1, d) for d in degs), fill=dark), s=INK, w=1.1))
    return svg("hs-c", "-110 -110 220 120", "".join(o))


def isle(n):
    """The four stops: a palm hill, a small town, snowy peaks, a headland with a light; the pin stands at 72 of 100."""
    P = Pen(20 + n, .4, 2, 12); D = P.d; o = []; a = lambda d, **k: o.append(path(D(d), **k))
    a("M-10 53C4 58 30 57 50 57S96 58 110 53M4 61C24 64 74 64 96 61", s="#EFE6CF", w=1.8, o=.75)
    if n == 1:
        a("M2 52C12 42 24 31 38 29C52 28 64 38 76 42C86 45 94 48 99 52Q50 56 2 52Z", fill=LAND, s=INK, w=2.4); a("M2 52C12 42 24 31 38 29C32 36 34 44 44 53Q20 54 2 52Z", fill=LSH); o.append(path(P.hatch("M4 52C12 42 24 31 36 30C30 38 30 46 34 53Z", 3.6, -45, trim=1, brk=0), s=INK, w=1.2, o=.55))
        a("M31 33C31 25 28 16 22 9M22 9C16 5 10 8 7 13M22 9C15 9 13 15 13 20M22 9C27 3 34 4 38 9M22 9C29 9 32 14 32 19M22 9C20 3 15 1 11 2", s=INK, w=3)
        a("M43 41l7.500-6.500 7.500 6.500v7h-15z", fill="#EFE6CF", s=INK, w=1.8)
    if n == 2:
        a("M1 52C8 46 16 43 30 43L64 42C82 43 93 47 99 52Q50 56 1 52Z", fill=LAND, s=INK, w=2.4)
        a("M12 46V20h13v25zM42 44V28h15v16zM26 45v-10l7.500-5 7.500 5v10z", fill="#EFE6CF", s=INK, w=2)
        a("M12 46V20h5v26zM42 44V28h5v16zM26 45v-10l4-2.600v12.600z", fill=LSH); a("M10 20L18.500 5L27 20ZM25 36l8.500-7.500 8.500 7.500z", fill=RUST, s=INK, w=2); a("M40.500 28C41 18.500 58 18.500 58.500 28ZM49.500 20v-6", fill="#7E9C93", s=INK, w=2)
        a("M20 26v4M20 34v4M51.500 33v4M35 39v3", s=INK, w=2.6)
    if n == 3:
        a("M1 52L13 25L21 35L37 5L56 35L64 30L99 52Q50 56 1 52Z", fill=LAND, s=INK, w=2.4); a("M1 52L13 25L16 38L12 53ZM24 53L30 30L37 5L39 25L33 40L38 54ZM56 53L60 41L64 30L65 43Z", fill=LSH); o.append(path(P.hatch("M4 52L13 28L13 42L10 53ZM26 53L31 32L36 12L36 27L31 39L36 53Z", 3.4, -52, trim=1, brk=0), s=INK, w=1.2, o=.55))
        a("M29.500 17L37 5L45 17L40.500 16L37.500 21.500L34 15.500ZM8.500 34L13 25L18.500 32.500L14.500 32L12 37Z", fill="#F6EEDC", s=INK, w=1.8)
    if n == 4:
        a("M1 52C4 42 12 35 24 34L62 31C78 31 92 41 99 52Q50 56 1 52Z", fill=LAND, s=INK, w=2.4); a("M1 52C4 42 12 35 24 34C22 40 26 47 32 53Z", fill=LSH); o.append(path(P.hatch("M2 52C4 42 12 35 22 35C20 41 22 47 26 53Z", 3.6, -45, trim=1, brk=0), s=INK, w=1.2, o=.55))
        a("M31 33L33.500 8H43.500L46 32Z", fill="#F6EEDC", s=INK, w=2.2); a("M32.500 18H44.500L45.200 25H31.800Z", fill=RUST, s=INK, w=1.6); a("M32 8V2L38.500 -2L45 2V8Z", fill=LAMP, s=INK, w=2.2)
        a("M14 41v-8h11v7zM12.500 33.500l7-6.500 7 6z", fill="#EFE6CF", s=INK, w=1.8)
    return svg("hs-i hs-n%d" % n, "0 0 200 116", "".join(o))


def pin(n):
    """Three stops made, the fourth still to come."""
    P = Pen(31, .3, 2, 10); D = P.d; on = n < 4
    return svg("hs-p hs-n%d" % n, "-1 0 50 70", path(D("M12 33C8 25 2 19 2 11.500C2 5 6.500 1.500 12 1.500C17.500 1.500 22 5 22 11.500C22 19 16 25 12 33Z"), fill=RUST if on else "#F6EEDC", s=INK, w=3.2) + path(P.ring(12, 11.5, 4), fill="#F6EEDC" if on else INK, s=INK, w=2))


# one tile of each row of waves: width, height, crest, lit foam, thin lines that follow it, water; and how many tiles
WAVES = {
  0: (120, 60, "M0 12Q12 11 21 5Q25 3 28 5Q26 8 30 11Q36 15 46 13Q56 11 63 6Q66 4 69 6Q68 9 72 12Q80 15 90 12Q98 9 103 5Q106 3 109 5Q108 8 111 10Q114 12 120 12",
      "M18 8Q23 4.500 27 5.500M60 9Q65 5.500 68 6.500M100 8.500Q104 4.500 108 5.500", "M5 16Q14 15 22 10M36 19Q48 19 58 13M78 19Q90 18 99 12", "#93ae9f", 10),
  1: (200, 90, "M0 22Q18 20 31 8Q36 3 43 7Q38 11 43 17Q51 26 66 24Q84 21 96 11Q101 7 107 10Q103 13 107 19Q114 26 128 25Q148 22 163 7Q169 2 176 6Q171 11 176 17Q184 24 200 22",
      "M24 15Q34 5 41 7.500M89 18Q99 9 105 10.500M155 15Q167 4 174 6.500", "M6 28Q20 26 32 15M16 34Q28 31 37 21M54 31Q74 32 92 20M68 37Q86 37 98 25M118 32Q142 31 160 16M136 38Q156 35 168 22", "#6b8a84", 6),
  2: (320, 120, "M0 34C22 33 40 22 54 9C62 2 76 0 84 8C89 14 86 22 79 21C81 14 74 11 68 15C64 24 74 36 94 37C122 38 142 29 160 21C172 16 184 17 190 24C194 30 190 35 185 34C186 29 181 27 177 30C176 38 190 44 208 42C234 39 248 21 264 12C274 7 286 9 291 17C295 24 290 30 285 28C286 22 280 20 275 24C274 32 294 36 320 34",
      "M48 20C58 9 72 3 81 10M156 27C168 20 180 19 187 26M258 21C268 11 281 11 288 18", "M12 42C32 39 48 30 60 18M26 50C44 46 58 36 65 26M100 45C126 46 148 37 166 30M116 53C140 53 158 45 172 38M214 50C240 46 254 30 268 20M230 58C250 53 264 41 272 31M20 66Q50 64 74 54M104 70Q140 70 170 60M206 74Q240 72 270 60M284 70Q300 72 318 68", "#3f5f5c", 5)}


def waves(k):
    w, h, crest, foam, inner, fill, n = WAVES[k]; D = Pen(40 + k, 0, 2, 16).d
    t = path(D(f"M-1 {h}V{re.match(r'M0 ([0-9.]+)', crest).group(1)}L" + crest[1:] + f"V{h}Z"), fill=fill) + path(D(re.sub(r"M0 ([0-9.]+)", r"M-2 \1L0 \1", crest, count=1)), s=INK, w=[2.2, 3, 3.6][k]) + path(D(foam), s=FOAM, w=[2.4, 4, 6][k]) + path(D(inner), s=INK, w=[1.2, 1.5, 1.8][k], o=.55)
    return svg("hs-w hs-w%d" % k, "0 0 %d %d" % (2 * w * n, 2 * h), '<defs><g id="hw%d">%s</g></defs>' % (k, t) + "".join('<use href="#hw%d" x="%d"/>' % (k, 2 * w * i) if i else '<use href="#hw%d"/>' % k for i in range(n)))


def lantern():
    P = Pen(61, .3, 2, 10); D = P.d; o = []; a = lambda d, **k: o.append(path(D(d), **k))
    a("M25 -8V13", s=INK, w=3); a("M17 22C16 12 34 12 33 22", s=INK, w=3.4)
    a("M12 32L18 22H32L38 32Z", fill="#2a2f33", s=INK, w=3); a("M13 32H37L35.500 64H14.500Z", fill=LAMP, s=INK, w=3); a("M14 33.500H19L20 62.500H15.500Z", fill="#d79a4a"); a("M25 36C31 44 32 50 29.500 56C28 60 22 60 20.500 56C18 50 21 46 25 36Z", fill="#FFF6DC"); a("M19.500 33L20.500 63M30.500 33L29.500 63", s=INK, w=2)
    a("M10.500 64H39.500L37 72H13Z", fill="#2a2f33", s=INK, w=3); a("M31 25L35 31M36 65L35 70", s="#dab66b", w=2)
    return svg("hs-l", "0 0 100 150", "".join(o))


def glint():
    """The lantern's light on the water."""
    return svg("hs-q", "0 0 120 60", path(Pen(71, .4, 2).d("M14 3H46M22 8H40M8 13H30M36 13.500H52M18 19H48M28 25H40"), s=LAMP, w=3.4))


def turtle():
    """The mascot, swimming along."""
    P = Pen(81, .35, 2, 10); D = P.d; o = []; a = lambda d, **k: o.append(path(D(d), **k))
    a("M46 20C50 20 53 17 54 13C55 8 61 6 65 9C68 11.500 67 16 62.500 16.500C61 21 56 25 48 25Z", fill="#7d9a5a", s=INK, w=2.4); a("M61.400 11.400h.200", s=INK, w=3.4)
    a("M8 24C8 12 17 4 28 4C39 4 47 12 48 24Q28 28 8 24Z", fill=LAND, s=INK, w=3)
    a("M8 24C8 12 17 4 28 4C20 9 17 17 19 25.600Z", fill=LSH); a("M9 21C20 24.500 36 24.500 47.500 21M13 12.500C22 16 34 16 43 12M22 5C18 11 18 18 20 25M34 5C37.500 11 38 18 36.500 25", s=INK, w=1.6)
    a("M36 19C43 15 51 17 56 23C50 27 42 27 35 24Z", fill="#4f6b38", s=INK, w=2.2)
    a("M-6 25Q6 19 17 23T38 24T58 22T80 24V44H-6Z", fill="#3f5f5c"); a("M-6 25Q6 19 17 23T38 24T58 22T80 24", s=INK, w=2.4); a("M2 29Q11 26 20 28.500M44 28.500Q55 26.500 68 28.500", s=FOAM, w=2.6); a("M10 34Q22 31 34 33.500M52 34Q60 32 72 34", s=INK, w=1.4, o=.5)
    return svg("hs-t", "0 0 148 84", "".join(o))


def route():
    ph = "M34 22C46 36 75 36 89 22C103 36 128 38 170 37S252 38 283 20C296 33 316 33 330 22"; wd = "M80 24C110 62 230 66 286 24C330 64 410 66 474 24C500 60 560 74 690 72S850 60 890 26"
    return '<svg class="hs-r hs-rp" viewBox="0 0 343 50"><path d="%s"/></svg><svg class="hs-r hs-rw" viewBox="0 0 948 90"><path d="%s"/></svg>' % (ph, wd)


def scene():
    return ('<div class="hs" aria-hidden="true" data-ink-copy>' + rose() + '<i class="hs-sea"></i><i class="hs-g"></i>' + "".join(isle(n) for n in (1, 2, 3, 4)) + waves(0) + '<div class="hs-rr"><div>' + route() + "</div></div>"
            + "".join(pin(n) for n in (1, 2, 3, 4)) + waves(1) + ship() + glint() + waves(2) + turtle() + lantern() + "</div>")


def write_page():
    s, (a, b) = scene(), MARKS; t = open(PAGE, encoding="utf8").read(); t = t[:t.index(a)] + a + s + t[t.index(b):]; open(PAGE, "w", encoding="utf8").write(t); z = lambda x: len(gzip.compress(x.encode(), 9))
    print("scene       %5d bytes, %4d compressed; index.html %d compressed" % (len(s), z(s), z(t)))
