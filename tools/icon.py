#!/usr/bin/env python3
"""store/icon.svg to the 1024 px icon Apple wants (no transparency).  python3 tools/icon.py"""
import pathlib
from PIL import Image
from playwright.sync_api import sync_playwright
A = pathlib.Path(__file__).resolve().parent.parent; out = A / "Resources/Assets.xcassets/AppIcon.appiconset/icon-1024.png"
with sync_playwright() as p:
    b = p.chromium.launch(); g = b.new_page(viewport={"width": 1024, "height": 1024}); g.set_content('<style>body{margin:0}svg{display:block}</style>' + (A / "store/icon.svg").read_text()); g.screenshot(path=str(out)); b.close()
Image.open(out).convert("RGB").save(out); print(out, Image.open(out).size)
