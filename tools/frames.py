#!/usr/bin/env python3
"""Turns the simulator's pictures into the App Store's: a headline over the real screen, at Apple's exact sizes.
    python3 tools/frames.py <folder with iphone/ and ipad/ pictures>     writes store/pictures/"""
import base64, pathlib, sys
from PIL import Image
from playwright.sync_api import sync_playwright
A = pathlib.Path(__file__).resolve().parent.parent; IN = pathlib.Path(sys.argv[1]); OUT = A / "store/pictures"
SAY = [("home", "Five map games a day", "Free, with no ads and no account"), ("lesson", "Learn every country", "South America free, the rest with Plus"), ("school", "Watch the world fill in", "194 countries, one region at a time"), ("crossings", "Cross border by border", "Name the countries in between"),
       ("ballast", "Stack real countries", "On a ship that won't sit still"), ("mystery", "Find today's city", "One clue, five pins"), ("daily", "Four quick stops", "One score, the same for everyone"), ("past", "Every past day", "Back to No. 1 with Plus")]
SIZE = {"iphone": (1320, 2868), "ipad": (2064, 2752)}
b64 = lambda p: base64.b64encode(p.read_bytes()).decode()
font = lambda n: f"url(data:font/woff2;base64,{b64(A / 'Web/fonts' / (n + '-latin-400-normal.woff2'))})"
def html(kind, i, pic, head, sub, size):   # size: the headline's, one for the whole set, in hundredths of the width
    w, h = SIZE[kind]; u = w / 100; tab = kind == "ipad"; W = 77 if tab else 81; top = 25.5 if tab else 35.5; r = 2.4 if tab else 8.4
    return f"""<style>@font-face{{font-family:An;src:{font('anton')}}}@font-face{{font-family:Pa;src:{font('patrick-hand-sc')}}}
*{{margin:0;box-sizing:border-box}}body{{width:{w}px;height:{h}px;overflow:hidden;background:#101316;position:relative}}
.g{{position:absolute;inset:0;background:radial-gradient(circle at {'88%' if i % 2 else '12%'} 3%,rgba(255,196,120,.55),rgba(255,170,90,.16) 30%,transparent 56%)}}
h1{{position:absolute;left:0;right:0;top:{(5.4 if tab else 9.2)*u}px;text-align:center;white-space:nowrap;font:400 {size*u}px/1.06 An;letter-spacing:.02em;color:#F3EAD3;text-shadow:{.5*u}px {.5*u}px 0 #000;transform:rotate({-.6 if i % 2 else .6}deg);padding:0}}
p{{position:absolute;left:50%;top:{(15.6 if tab else 23)*u}px;transform:translateX(-50%) rotate({.5 if i % 2 else -.5}deg);white-space:nowrap;font:400 {(3.5 if tab else 5.7)*u}px/1.1 Pa;color:#14110d;background:#EFE6CF;padding:{.9*u}px {2.6*u}px;box-shadow:{.6*u}px {.6*u}px 0 #000}}
.d{{position:absolute;left:50%;top:{top*u}px;width:{W*u}px;transform:translateX(-50%);padding:{1.5*u}px;background:#000;border:{.42*u}px solid #EFE6CF;border-radius:{(r+1.7)*u}px;box-shadow:{1.6*u}px {1.6*u}px 0 #000}}
.d img{{display:block;width:100%;border-radius:{r*u}px}}</style><div class=g></div><h1>{head}</h1><p>{sub}</p><div class=d><img src="data:image/jpeg;base64,{b64(pic)}"></div>"""
with sync_playwright() as p:
    b = p.chromium.launch()
    m = b.new_page(); m.set_content(f"<style>@font-face{{font-family:An;src:{font('anton')}}}span{{font:400 100px An;letter-spacing:.02em;white-space:nowrap}}</style>" + "".join(f"<span>{h}</span><br>" for _, h, _ in SAY)); m.wait_for_timeout(400)
    widest = max(m.evaluate("[...document.querySelectorAll('span')].map(e => e.getBoundingClientRect().width)")); fits = 90 / (widest / 100); m.close()   # every headline on one line
    for kind, (w, h) in SIZE.items():
        g = b.new_page(viewport={"width": w, "height": h}); (OUT / kind).mkdir(parents=True, exist_ok=True); [f.unlink() for f in (OUT / kind).glob("*")]
        for i, (name, head, sub) in enumerate(SAY):
            pic = IN / kind / f"{name}.jpg"
            if not pic.exists(): print("no picture of", kind, name); continue
            g.set_content(html(kind, i, pic, head, sub, min(fits, 7.4 if kind == "ipad" else 10.5))); g.wait_for_timeout(350); t = OUT / kind / f"{i+1}-{name}.png"; g.screenshot(path=str(t)); im = Image.open(t).convert("RGB"); assert im.size == (w, h); t.unlink(); im.save(OUT / kind / f"{i+1}-{name}.jpg", quality=92)
        g.close()
    b.close()
if (IN / "iphone/plus.jpg").exists(): Image.open(IN / "iphone/plus.jpg").convert("RGB").save(OUT / "iap-review.png")
print(sum(1 for _ in OUT.rglob("*.*")), "pictures in store/pictures")
