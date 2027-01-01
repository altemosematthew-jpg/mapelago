#!/usr/bin/env python3
"""Bakes the small drawings every page shares (0.15.92), all with the look's pen: an ink outline with round joins, flat
colour, the light from the top right.

  python3 tools/ink-kit.py            writes ink/icons.svg, ink/hand.svg, ink/desk.svg and ink/lamp.svg

  icons.svg   the little pictures that stand where the interface has an emoji: cells of 24 one under the other, in the
              order of ICONS (site.js counts on it: inkEmoji)
  hand.svg    the printer's hand that marks the first move
  desk.svg    a compass rose and its bearings, faint, at the left edge of a wide screen
  lamp.svg    the lantern the page is lit by, at the right edge of a wide screen
"""
import gzip, math, os, random, re

R = random.Random(9119)
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "ink")
INK, CREAM = "#14110d", "#EFE6CF"
ICE, ICE2, SUN, RUST, LEAF, DIM = "#cfe3e0", "#8fb8b8", "#F3C46B", "#A8442E", "#7d9a5a", "#b9ae94"


def p(d, fill="none", w=1.6, stroke=INK, more=""):
    return '<path d="%s"%s stroke="%s" stroke-width="%s"%s/>' % (d, "" if fill == "none" else ' fill="%s"' % fill, stroke, w, more)


def pale(d, c, w, under=2.6):
    """a coloured pen line with an ink edge, so it reads on paper and on the night page"""
    return p(d, w=w + under) + p(d, w=w, stroke=c)


HEART = "M12 21C5 15.500 2 12 2 8.200 2 5 4.300 3 7 3c2.100 0 4 1.200 5 3.500C13 4.200 14.900 3 17 3c2.700 0 5 2 5 5.200 0 3.800-3 7.300-10 12.800z"
STAR = "M12 1.800l3.100 6.600 7.100.9-5.300 4.900 1.500 7.100-6.400-3.600-6.300 3.700 1.400-7.200L1.800 9.300l7.100-.9z"
ICONS = [
    ("freezing", p("M2 3h20v5c-1 1.300-1.600 2.800-2 6-.6-2.700-1.100-4-2.100-5-1.200 3-1.800 6.500-2.400 12-.8-5.300-1.400-9-2.600-11.500-1 1.500-1.500 3.500-1.900 7-.6-3.500-1.100-5.500-2.200-7-1 2-1.500 4.800-2 9-.7-4.200-1.200-7-2.200-9-.9.800-1.200 1.800-1.600 3.500C2.600 11.500 2.500 9.500 2 8z", ICE, 1.7) + p("M4.500 5.500h9M16 5.500h2", w=1.4, stroke="#fff") + p("M4 8.500l1-1M9 9l1.500-1.500M14.500 9L16 7.500", w=1)),
    ("cold", pale("M12 2.500v19M3.800 7.200l16.400 9.600M3.800 16.800l16.400-9.600M9.400 4.200L12 6.700l2.600-2.500M9.400 19.800l2.600-2.500 2.600 2.500M3.300 10.700l3.500-1-.9-3.500M20.700 13.300l-3.500 1 .9 3.500M3.300 13.300l3.500 1-.9 3.500M20.700 10.700l-3.500-1 .9-3.500", ICE, 1.7)),
    ("warm", pale("M15.500 1.800v1M21 4l-.8.800M23 9.500h-.6M10 4l.8.800", SUN, 1.7) + '<circle cx="15.500" cy="9.500" r="4.700" fill="%s" stroke="%s" stroke-width="1.600"/>' % (SUN, INK) + p("M6.500 21c-6.500 0-6-7.800-.6-7.800.7-4.600 7.600-5 8.800-.9 5.700-1 6.600 8.700.3 8.700z", CREAM, 1.7) + p("M4.500 18.500c1 .8 2 .9 3.500.9", w=1.1)),
    ("hot", pale("M12 1.800v2.800M12 19.400v2.800M1.800 12h2.800M19.400 12h2.800M4.800 4.800l2 2M17.200 17.200l2 2M4.800 19.200l2-2M17.200 6.800l2-2", SUN, 1.9) + '<circle cx="12" cy="12" r="5.200" fill="%s" stroke="%s" stroke-width="1.700"/>' % (SUN, INK) + p("M9 12.500c.3 1.800 1.500 2.800 3 3", w=1.2, stroke="#A8712a")),
    ("burning", p("M12.300 1.500c.6 4.300 6.700 6.700 6.700 13.200 0 4.600-3 7.600-7 7.600s-7-2.800-7-7.200c0-3.200 1.700-4.800 2.600-7.300.9.900 1.500 1.900 1.700 3.200 2-2.500 3.300-5.500 3-9.500z", "#c2502f", 1.7) + p("M12.200 11.500c.4 2.700 3.200 3.800 3.200 6.700 0 2-1.500 3.300-3.300 3.300s-3.400-1.200-3.400-3.200c0-2.400 2.700-3.500 3.500-6.800z", SUN, 1)),
    ("turtle", p("M6.500 16l-2 4h4.600l1-3.500M14 16.500l.6 3.500h4.500l-1.800-4M18 13.500c.6-3.600 5-3.700 5-.3 0 2.200-2 3-5 2.800", LEAF, 1.500) + p("M3.500 16.500C3 9.500 7 6 11.800 6s8.500 3.500 8 10.500z", CREAM, 1.700) + p("M8.300 15.500l1-5.500 2.600-3M15.300 15.500l-1-5.500M9.300 10h5", w=1.100) + '<circle cx="21" cy="12.800" r=".8" fill="%s"/>' % INK),
    ("pin", p("M12 22.500S4.500 15.600 4.500 9.500a7.500 7.500 0 0 1 15 0c0 6.100-7.500 13-7.500 13z", RUST, 1.700, CREAM) + '<circle cx="12" cy="9.500" r="2.700" fill="%s"/>' % CREAM),
    ("heart", p(HEART, RUST, 1.700, CREAM) + p("M5 8.500C5 7 5.800 6 7.200 5.900", w=1.500, stroke="#F6EEDC")),
    ("noheart", p(HEART, "#1a1d20", 1.700, "#8f8672") + p("M9 9l-3 3M12.500 9.500l-5 5M15.500 10.500l-5.500 5.500", w=1, stroke="#8f8672", more=' opacity=".7"')),
    ("star", p(STAR, SUN, 1.600) + p("M12 5.500l-1.800 4.200-4 .5", w=1.200, stroke="#F6EEDC")),
    ("nostar", p(STAR, "none", 1.900, "#94733a")),
    ("lock", pale("M7.500 11V7.500a4.500 4.500 0 0 1 9 0V11", DIM, 2) + p("M4.500 10.500h15v11h-15z", "#C9A257", 1.700) + p("M12 14.500v3.500", w=2.400)),
    ("ice", p("M12 2l9 4.700v10.500L12 22l-9-4.800V6.700z", ICE, 1.700) + p("M12 11.500L3.500 7M12 11.500l8.500-4.500V17L12 21.500z", ICE2, 1.200) + p("M6 11.500v4M7.500 14.500v2.500M10.500 4.800L7 6.700", w=1.300, stroke="#fff")),
    ("medal", p("M6.500 1.500h4.700l2.300 7.500H9z", RUST, 1.500) + p("M17.500 1.500h-4.700L10.500 9H15z", "#c2664a", 1.500) + '<circle cx="12" cy="15.500" r="6.500" fill="#dab66b" stroke="%s" stroke-width="1.700"/>' % INK + p("M12 11.700l1.200 2.500 2.700.3-2 1.900.6 2.700-2.500-1.400-2.500 1.400.6-2.700-2-1.900 2.700-.3z", "#F6EEDC", .9)),
]
icons = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 %d"><g fill="none" stroke-linecap="round" stroke-linejoin="round">%s</g></svg>' % (
    24 * len(ICONS), "".join('<g transform="translate(1 %d)scale(.92)">%s</g>' % (24 * i + 1, s) for i, (_, s) in enumerate(ICONS)))

# ---- the printer's hand, pointing up: a rust cuff, the shadow side at the lower left
HAND = "M12.500 44c-1.800-5-6.500-9.500-8.700-15.300-1.100-3 2.700-4.700 4.700-2.200l4.300 5.700-.4-23.700c0-4.300 6-4.500 6.200-.2l.8 14.700c.8-2.700 5.400-2.500 5.700.7 1-2 5-1.500 5.200 1.400 1.100-1.500 4.400-.8 4.500 2.200.3 6.500-1.700 10.700-3.300 16.700z"
hand = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 56"><g fill="none" stroke-linecap="round" stroke-linejoin="round">'
hand += p(HAND + "M10 43.500l22.500.5 1.200 9.500H9z", INK, 4, more=' transform="translate(-1 1.200)"')
hand += p(HAND, "#F6EEDC", 2) + p("M19.500 23.500v7M25.300 24.500v6M30.500 26v5M15.400 8v2.500", w=1.500) + p("M14.500 36l-3.500-4M16.500 40.500l-4-4.500M16 34.500l-2-2.200", w=1.200)
hand += p("M10 43.500l22.500.5 1.200 9.500H9z", RUST, 2) + p("M9.800 47l23 .4", w=1.300, stroke="#F6EEDC") + '<circle cx="28.500" cy="50.500" r="1.200" fill="#F3C46B"/>' + p("M11.500 52.500l2.500-3M15 52.500l2.500-3M18.500 52.500l2.500-3", w=1.100, stroke="#5a1d10") + "</g></svg>"


def pol(r, a):
    return "%.1f %.1f" % (r * math.sin(a), -r * math.cos(a))


# ---- a faint compass rose with its bearings. Its centre lies on the left edge of the screen, so only the right half is drawn
def rose():
    turn = lambda i, k: '<use href="#%s" transform="rotate(%s)"/>' % (i, ("%.1f" % k).replace(".0", ""))
    s = '<radialGradient id="r" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="520"><stop offset=".25" stop-color="%s" stop-opacity=".2"/><stop offset="1" stop-color="%s" stop-opacity="0"/></radialGradient>' % (CREAM, CREAM)
    d = '<path id="l" d="M0-150V-520" stroke="url(#r)" stroke-width="1.200"/><path id="k" d="M0-150V-360" stroke="url(#r)" stroke-width="1.200"/>'
    for name, r1, r0, n in (("a", 92, 20, 24), ("b", 112, 24, 16), ("c", 128, 26, 16)):
        da = math.tau / n
        d += '<g id="%s"><path d="M0 0L%sL0-%dz" fill="%s" opacity=".17"/><path d="M0 0L%sL0-%dz" fill="#0b0d0f" stroke="%s" stroke-opacity=".3" fill-opacity=".8"/></g>' % (name, pol(r0, da), r1, CREAM, pol(r0, -da), r1, CREAM)
    s += "<defs>%s</defs>" % d + "".join(turn("kl"[i % 2 == 0], 180 * i / 16) for i in range(17))
    s += '<g stroke="%s" opacity=".2"><circle r="150" stroke-width="2"/><circle r="137"/><circle r="58" stroke-width="1.200"/>' % CREAM
    for r, w, n in ((141.5, 7, 72), (143.5, 11, 36)):
        s += '<circle r="%s" stroke-width="%d" stroke-dasharray="1 %.2f"/>' % (r, w, math.tau * r / n - 1)
    s += "</g>" + "".join(turn("a", 22.5 + 45 * i) for i in range(4)) + "".join(turn("b", 45 + 90 * i) for i in range(2)) + "".join(turn("c", 90 * i) for i in range(3))
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -300 540 600"><g fill="none" stroke-linejoin="round">%s</g></svg>' % s


# ---- the lantern: a ship's lamp on a hook and a chain
def lamp():
    s = '<radialGradient id="g"><stop stop-color="#F3C46B" stop-opacity=".5"/><stop offset=".45" stop-color="#F0B070" stop-opacity=".16"/><stop offset="1" stop-color="#F0B070" stop-opacity="0"/></radialGradient><circle cx="80" cy="148" r="80" fill="url(#g)"/>'
    links = "".join('<ellipse cx="80" cy="%d" rx="%s" ry="6.500"/>' % (4 + i * 10, 3.6 if i % 2 else 1.4) for i in range(8))
    s += '<g stroke="#0b0d0f" stroke-width="4.500">%s</g><g stroke="#8a7a58" stroke-width="1.800">%s</g>' % (links, links)
    A = lambda d, f, w=2.2, st="#0b0d0f": '<path d="%s"%s stroke="%s" stroke-width="%s"/>' % (d, ' fill="%s"' % f if f else "", st, w)
    s += A("M80 78c-9 0-12 7-12 13h24c0-6-3-13-12-13z", None, 5) + A("M80 78c-9 0-12 7-12 13h24c0-6-3-13-12-13z", None, 2.2, "#C9A257")
    s += A("M55 193h50l-2 9H57z", "#0b0d0f", 5) + A("M58 108l22-15 22 15z", "#0b0d0f", 5) + A("M62 114l-5 72h46l-5-72z", "#0b0d0f", 5)
    s += A("M63 112l-5 76h44l-5-76z", "#F3C46B") + A("M82 122c1 13 11 20 10 35-.7 11-6 20-12.500 20S68 169 68 159c0-8 5-11 7-18 2 3 3 5 3.500 8 3-7 4.500-16 3.500-27z", "#F6EEDC", 1.4, "#d98f3a") + A("M81 156c.6 4 4.500 6 4.500 11.500 0 5-2.500 8-5.500 8s-5.800-2.800-5.800-7c0-4 5.200-6 6.800-12.500z", "#e58a3c", 1.2, "#b0562a")
    s += A("M71 112l-4 76M89 112l4 76M60 150h40", None, 4.4) + A("M71 112l-4 76M89 112l4 76M60 150h40", None, 1.8, "#8a5a2b")
    s += A("M56 111l24-17 24 17z", "#7a5230") + A("M80 95l22 15H84z", "#c08a50", 1) + A("M58 107l4-3M63 107l6-5M69 107l7-6", None, 1.3)
    s += A("M54 188h52l-3 11H57z", "#7a5230") + A("M86 190h17l-2 6H86z", "#c08a50", 1) + A("M59 197l4-6M64 197l4-6M69 197l4-6", None, 1.3) + A("M66 199h28v4H66z", "#3a2614", 1.8)
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 232"><g fill="none" stroke-linecap="round" stroke-linejoin="round">%s</g></svg>' % s


def tidy(s):
    s = re.sub(r"(\.\d*?[1-9])0+(?=\D)", r"\1", s)
    s = re.sub(r"\.0+(?=\D)", "", s)
    return re.sub(r"(?<=[^\d.])0(?=\.\d)", "", s)


for name, text in (("icons", icons), ("hand", hand), ("desk", rose()), ("lamp", lamp())):
    text = tidy(text)
    with open(os.path.join(OUT, name + ".svg"), "w") as fh:
        fh.write(text)
    print("ink/%s.svg" % name, len(text), "bytes,", len(gzip.compress(text.encode(), 9)), "compressed")
