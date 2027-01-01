"""usage: shot.py URL OUT.png W H [wait]  - one screenshot, prints console errors"""
import sys, time
from playwright.sync_api import sync_playwright
url, out, w, h = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]); wait = float(sys.argv[5]) if len(sys.argv) > 5 else 2
with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-angle=gl", "--enable-gpu", "--ignore-gpu-blocklist"]); pg = b.new_page(viewport={"width": w, "height": h})
    pg.on("console", lambda m: m.type in ("error", "warning") and print(m.type, m.text[:700])); pg.on("pageerror", lambda e: print("PAGEERROR", str(e)[:500]))
    pg.goto(url); time.sleep(wait); pg.screenshot(path=out); b.close()
