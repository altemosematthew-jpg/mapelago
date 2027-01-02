#!/usr/bin/env python3
"""Write the text in copy/copy.json into the site. Run from anywhere: python3 copy/apply.py
It updates each game's title, search description, preview text, structured data and the explainer
at the foot of the page (between <!-- copy:start --> and <!-- copy:end -->), the All games page (each game's
explainer), How to play (each game's steps) and copy.js (share invitations and home-page card lines).

Explainers and steps may hold a passage that is true only from, or only until, a puzzle number:
[[from steep|text]], [[until 60|text]] or [[for steep-nine|text]]. "steep" and "nine" are STEEP and NINE in site.js. The page shows whichever is true today."""
import json, re, os, sys, html
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
C = json.load(open(os.path.join(ROOT, 'copy', 'copy.json'), encoding='utf8'))
esc = lambda t: html.escape(t, quote=True)
STEEP, NINE = (int(re.search(r'var ' + v + r' = (\d+);', open(os.path.join(ROOT, 'site.js'), encoding='utf8').read()).group(1)) for v in ('STEEP', 'NINE'))
DAY = lambda v: {'steep': STEEP, 'nine': NINE}.get(v) or int(v)
def dated(t):
    """escaped text, with [[from N|...]] and [[until N|...]] as spans that site.js (or DATED, below) shows on the right days"""
    def one(m):
        if m.group(1) == 'for': # [[for steep-nine|...]]: from the first, until the second
            a, b = m.group(2).split('-'); return f'<span data-from="{DAY(a)}" data-until="{DAY(b)}" hidden>{m.group(3)}</span>'
        return f'<span data-{m.group(1)}="{DAY(m.group(2))}"{" hidden" if m.group(1) == "until" else ""}>{m.group(3)}</span>'
    out = re.sub(r'\[\[(from|until|for) ((?:steep|nine|\d+)(?:-(?:steep|nine|\d+))?)\|(.*?)\]\]', one, esc(t))
    if '[[' in out: sys.exit('Not applied: a [[...]] passage that cannot be read in: ' + t[:80])
    return out
# the pages without site.js (How to play, All games) pick today's passages with this
DATED = ('<script>/* today\'s rules only (copy/apply.py) */(function(){var d=new Date(),n=Math.round((Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())-Date.UTC(2026,10,14))/864e5)+1;'
         'document.querySelectorAll("[data-from],[data-until]").forEach(function(e){var f=+e.getAttribute("data-from"),u=+e.getAttribute("data-until");e.hidden=!!(f&&n<f||u&&n>=u)})})()</script>')
def restep(s):
    """hand-written passages marked data-steep carry STEEP's number"""
    return re.sub(r'data-(from|until)="[^"]*" data-(steep|nine)', lambda m: f'data-{m.group(1)}="{DAY(m.group(2))}" data-{m.group(2)}', s)
def with_dated(s):
    s = re.sub(r'<script>/\* today\'s rules only.*?</script>\n?', '', s, flags=re.S)
    return s.replace('</body>', DATED + '\n</body>', 1)
bad = []
for gid, g in C['games'].items():
    if len(g['title']) > 60: bad.append(f"{gid}: title is {len(g['title'])} characters (max 60)")
    if len(g['description']) > 155: bad.append(f"{gid}: description is {len(g['description'])} characters (max 155)")
if bad: sys.exit("Not applied:\n  " + "\n  ".join(bad))

def block(g, gid):
    steps = ''.join(f'<li>{dated(s)}</li>' for s in g['howto'])
    return (f'<!-- copy:start -->\n    <h1 class="about-h">{esc(g["heading"])}</h1>\n    <p>{dated(g["explainer"])}</p>\n'
            f'    <h2>How to play</h2>\n    <ol class="howto">{steps}</ol>\n    <!-- copy:end -->\n    ')

for gid, g in C['games'].items():
    p = os.path.join(ROOT, g['file']); s = open(p, encoding='utf8').read()
    t, d = esc(g['title']), esc(g['description'])
    s = re.sub(r'<title>[^<]*</title>', f'<title>{t}</title>', s, count=1)
    s = re.sub(r'<meta property="og:title" content="[^"]*">', f'<meta property="og:title" content="{t}">', s, count=1)
    s = re.sub(r'<meta name="description" content="[^"]*">', f'<meta name="description" content="{d}">', s, count=1)
    s = re.sub(r'<meta property="og:description" content="[^"]*">', f'<meta property="og:description" content="{d}">', s, count=1)
    s = re.sub(r'("@type":\["VideoGame","WebApplication"\][^<]*?"description":)"(?:[^"\\]|\\.)*"', lambda m: m.group(1) + json.dumps(g['description'], ensure_ascii=False), s, count=1)
    # the page's one h1 is the explainer heading; the header name is a styled paragraph
    s = re.sub(r'<h1 class="word"([^>]*)>([^<]*)</h1>', r'<p class="word"\1>\2</p>', s, count=1)
    if '<!-- copy:start -->' in s:
        s = re.sub(r'<!-- copy:start -->.*?<!-- copy:end -->\n    ', lambda m: block(g, gid), s, count=1, flags=re.S)
    else:
        s = re.sub(r'(<footer class="about">\n    )<h2>.*?(?=<nav)', lambda m: m.group(1) + block(g, gid), s, count=1, flags=re.S)
    if '.about-h{' not in s:
        s = s.replace('</style>\n</head>', '.about-h{margin:0 0 10px;font-size:22px;line-height:1.2}.howto{margin:6px 0 14px;padding-left:22px;line-height:1.45}\n</style>\n</head>', 1)
    open(p, 'w', encoding='utf8').write(s)
    print('updated', g['file'])

# All games page
p = os.path.join(ROOT, 'games', 'index.html'); s = open(p, encoding='utf8').read()
s = re.sub(r'<p class="lede">.*?</p>', f'<p class="lede">{esc(C["allGames"]["intro"])}</p>', s, count=1, flags=re.S)
for gid, g in C['games'].items():
    url = '../' + g['file']
    sec_id = 'mystery-city' if g['file'] == 'city.html' else g['file'].replace('.html', '')
    s = re.sub(r'(<section id="' + re.escape(sec_id) + r'">(?:<span id="[^"]*"></span>)*\n<h2><a href="[^"]*">[^<]*</a></h2>\n).*?(?=<p><a class="play")',
               lambda m: m.group(1) + f'<p>{dated(g["explainer"])}</p>\n', s, count=1, flags=re.S)
s = with_dated(restep(s))
open(p, 'w', encoding='utf8').write(s); print('updated games/index.html')

# How to play: each <!-- rules:ID --> block is that game's steps, the same as at the foot of the game's page
p = os.path.join(ROOT, 'how-to-play', 'index.html'); s = open(p, encoding='utf8').read()
for gid, g in C['games'].items():
    tag = f'<!-- rules:{gid} -->'
    if tag not in s: continue
    steps = ''.join(f'<li>{dated(x)}</li>\n' for x in g['howto'])
    s = re.sub(re.escape(tag) + r'.*?<!-- /rules:' + re.escape(gid) + ' -->', lambda m: f'{tag}\n<ol>\n{steps}</ol>\n<!-- /rules:{gid} -->', s, count=1, flags=re.S)
# the hand-written lines that wait for the steeper week carry its number and date
import datetime
_d = datetime.date(2026, 11, 14) + datetime.timedelta(STEEP - 1)
s = restep(s)
s = re.sub(r'(<span data-steep-n>)[^<]*', lambda m: m.group(1) + str(STEEP), s)
s = re.sub(r'(<span data-steep-date>)[^<]*', lambda m: m.group(1) + _d.strftime('%A ') + str(_d.day) + _d.strftime(' %B %Y'), s)
s = with_dated(s)
open(p, 'w', encoding='utf8').write(s); print('updated how-to-play/index.html')

# copy.js: read by the games at run time
data = {'invite': {k: g['invite'] for k, g in C['games'].items()}, 'cards': C['home']['cards'], 'home': {'headline': C['home']['headline'], 'line': C['home']['line']}}
open(os.path.join(ROOT, 'copy.js'), 'w', encoding='utf8').write(
    '// Written by copy/apply.py from copy/copy.json. Edit copy.json, not this file.\nwindow.MXCOPY = ' + json.dumps(data, ensure_ascii=False, indent=1) + ';\n')
print('wrote copy.js')
