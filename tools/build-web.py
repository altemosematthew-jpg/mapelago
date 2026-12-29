#!/usr/bin/env python3
"""Puts the app's web pages together in Web/: the website's games, untouched, plus the app's own layer from web-src/.

    python3 tools/build-web.py <folder of the website>      (the website is this repository's other branches)

The games are copied as they are. Each page gets two extra lines at the top (app.css and app.js) and loses what only a
website needs (the visitor counter, search tags, the install manifest). Run it again after every website release.
"""
import json, os, pathlib, re, shutil, subprocess, sys
APP = pathlib.Path(__file__).resolve().parent.parent; SITE = pathlib.Path(sys.argv[1] if len(sys.argv) > 1 else APP.parent / "site").resolve(); OUT = APP / "Web"; SRC = APP / "web-src"
PAGES = ["index.html", "daily.html", "crossings.html", "ballast.html", "fathoms.html", "city.html", "country.html", "games/index.html", "how-to-play/index.html", "about/index.html"]
LEAVE = ("analytics.js", "manifest.webmanifest", "sw.js", "icon-180.png", "offline.html")   # never in the app

# sentences that make no sense inside an app
WORDS = [
    (' The Logbook\'s first 22 days, eight questions each, are still open: <a href="history.html#past-22">past logbooks</a>.', "", "daily.html"),
    ("with no account and nothing to install", "with no account", "games/index.html"),
    ("with no account and nothing to install", "with no account", "how-to-play/index.html"),
]

shutil.rmtree(OUT, ignore_errors=True); OUT.mkdir()
want, seen = list(PAGES), set()
def local(base, ref):
    ref = ref.split("#")[0].split("?")[0]
    if not ref or re.match(r"[a-z]+:|//|\$", ref) or "${" in ref: return None
    p = os.path.normpath(os.path.join(os.path.dirname(base), ref)); return None if p.startswith("..") else p
def page(rel, s):
    up = "../" * rel.count("/")
    s = re.sub(r'\s*<script[^>]*src="[^"]*analytics\.js[^"]*"[^>]*></script>', "", s)
    s = re.sub(r'\s*<script type="application/ld\+json">.*?</script>', "", s, flags=re.S)
    s = re.sub(r'\s*<(?:meta|link)[^>]*(?:property="og:|name="twitter:|rel="canonical"|rel="manifest"|rel="apple-touch-icon"|rel="icon")[^>]*>', "", s)
    for old, new, where in WORDS:
        if rel == where:
            assert old in s, f"{rel} no longer says: {old}"   # the website changed its words: look at them again
            s = s.replace(old, new)
    m = re.search(r"<meta charset=[^>]*>", s); assert m, rel
    # the style layer goes last in the head, so it can hide what the page shows; the script goes first, before any other
    s = s[:m.end()] + f'\n<script src="{up}app.js"></script>' + s[m.end():]
    return s.replace("</head>", f'<link rel="stylesheet" href="{up}app.css">\n</head>', 1)
while want:
    rel = want.pop()
    if rel in seen or rel.endswith("/") or rel in LEAVE: continue
    f = SITE / rel
    if f.is_dir(): continue
    if not f.exists(): continue
    if rel.endswith(".html") and rel not in PAGES: continue   # retired pages, the teachers' and hints pages stay on the website
    seen.add(rel); (OUT / rel).parent.mkdir(parents=True, exist_ok=True)
    if rel.endswith((".html", ".js", ".css")):
        s = f.read_text(encoding="utf8")
        refs = re.findall(r'(?:href|src)="([^"]+)"', s) + re.findall(r"url\(['\"]?([^'\")]+)['\"]?\)", s) + re.findall(r'["\'`]((?:\.\./)?(?:ink|fonts|vendor)/[A-Za-z0-9_./-]+|[a-z0-9-]+\.js)(?:\?v=[0-9.]+)?["\'`]', s)
        for r in refs:
            p = local(rel, r)
            if p: want.append(p)
        if rel.endswith(".js"):   # a script's addresses are read from the page it runs in, at the top of the site
            for r in refs:
                p = local("index.html", r)
                if p: want.append(p)
        (OUT / rel).write_text(page(rel, s) if rel.endswith(".html") else s, encoding="utf8")
    else: shutil.copyfile(f, OUT / rel)
for extra in ("world-lite.js", "ink/paper.jpg", "ink/hatch.svg", "ink/blots.svg"): shutil.copyfile(SITE / extra, OUT / extra); seen.add(extra)
for a in (SITE / "ink/art").glob("*.svg"): (OUT / "ink/art").mkdir(parents=True, exist_ok=True); shutil.copyfile(a, OUT / "ink/art" / a.name)
shutil.copytree(SITE / "ballast", OUT / "ballast")   # the flags, whose addresses are made up as the game runs
for l in (SITE / "fonts").glob("LICENSE*"): shutil.copyfile(l, OUT / "fonts" / l.name)

# the app's own pages borrow the home page's style, so they always match it
home = (SITE / "index.html").read_text(encoding="utf8"); style = re.search(r"<style>.*?</style>", home, re.S).group(0)
def head(title, up):
    fonts = "".join(f'<link rel="preload" href="{up}fonts/{n}-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>\n' for n in ("anton", "patrick-hand", "patrick-hand-sc"))
    st = re.sub(r"url\((['\"]?)(fonts|ink)/", lambda m: f"url({m.group(1)}{up}{m.group(2)}/", style)
    return f'<meta charset="utf-8">\n<script src="{up}app.js"></script>\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>{title}</title>\n{fonts}{st}\n<link rel="stylesheet" href="{up}ink.css">\n<link rel="stylesheet" href="{up}app.css">'
for f in SRC.rglob("*"):
    if f.is_dir(): continue
    rel = f.relative_to(SRC).as_posix(); (OUT / rel).parent.mkdir(parents=True, exist_ok=True)
    if rel.endswith(".html"):
        up = "../" * rel.count("/"); (OUT / rel).write_text(re.sub(r"\{\{HEAD:([^}]+)\}\}", lambda m: head(m.group(1), up), f.read_text(encoding="utf8")), encoding="utf8")
    else: shutil.copyfile(f, OUT / rel)

ver = re.search(r'mapelago-([0-9.]+)', (SITE / "sw.js").read_text()).group(1)
try: sha = subprocess.run(["git", "-C", str(SITE), "rev-parse", "HEAD"], capture_output=True, text=True).stdout.strip()
except Exception: sha = ""
(APP / "tools/site-version.json").write_text(json.dumps({"site": ver, "commit": sha}, indent=1) + "\n")
n = [p for p in OUT.rglob("*") if p.is_file()]
print(f"site {ver} ({sha[:7]}): {len(n)} files, {sum(p.stat().st_size for p in n)/1e6:.1f} MB")
miss = set()   # every address a page or style names must be in the bundle, or be one the app hides or leaves out on purpose
for p in n:
    if p.suffix not in (".html", ".css"): continue
    rel = p.relative_to(OUT).as_posix(); s = p.read_text(encoding="utf8")
    for r in re.findall(r'(?:href|src)="([^"]+)"', s) + re.findall(r"url\(['\"]?([^'\")]+)['\"]?\)", s):
        q = local(rel, r)
        if q is None: continue
        t = OUT / q
        if not (t.is_file() or (t / "index.html").is_file()): miss.add(q)
print("named but left out:", ", ".join(sorted(miss)) or "nothing")
