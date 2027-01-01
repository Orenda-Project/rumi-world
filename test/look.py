"""Stand somewhere and take a picture. usage: look.py BASE W H OUT "at=th,az&season=winter&hour=night" ... (one picture each)"""
import sys, time
from playwright.sync_api import sync_playwright
BASE, W, H, OUT = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-angle=gl", "--enable-gpu", "--ignore-gpu-blocklist"]); errs = set()
    for i, q in enumerate(sys.argv[5:]):
        pg = b.new_page(viewport={"width": W, "height": H}); pg.on("console", lambda m: m.type in ("error", "warning") and errs.add(m.text[:700])); pg.on("pageerror", lambda e: errs.add("PAGE " + str(e)[:400]))
        keys = ""; 
        if "|" in q: q, keys = q.split("|")
        t = time.time(); pg.goto(BASE + ("?q=high&" if "q=" not in q else "?") + q); pg.wait_for_selector("#title"); load = time.time() - t; time.sleep(.4)
        if "title" not in q:
            pg.click("#title .btn"); pg.wait_for_selector("#goal", timeout=40000); time.sleep(1.2)
            for k in filter(None, keys.split(",")): # w:2 = hold w for 2 s
                n, _, s = k.partition(":"); pg.keyboard.down(n); time.sleep(float(s or .1)); pg.keyboard.up(n); time.sleep(.15)
        time.sleep(.8); pg.screenshot(path=f".shots/{OUT}-{i}.png"); s = pg.evaluate("rumiWorld()"); print(i, q, "load", round(load, 1), {k: s[k] for k in ("calls", "tris", "dpr")}, flush=True); pg.close()
    print("errors:", errs or "none"); b.close()
