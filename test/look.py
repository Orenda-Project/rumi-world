"""Stand somewhere and take pictures, all in one page. usage: look.py BASE W H OUT "harbour|face=90|season=summer|hour=day|keys=w:2,x" ... ("title" = the first screen). LANG/Q via env."""
import sys, time, os
from playwright.sync_api import sync_playwright
BASE, W, H, OUT = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-angle=gl", "--enable-gpu", "--ignore-gpu-blocklist"]); errs = set(); pg = b.new_page(viewport={"width": W, "height": H}); t = time.time()
    pg.on("console", lambda m: m.type in ("error", "warning") and errs.add(m.text[:700])); pg.on("pageerror", lambda e: errs.add("PAGE " + str(e)[:400]))
    pg.add_init_script("localStorage.setItem('rumi-world', JSON.stringify(%s))" % os.environ.get("SAVE", "{}"))
    pg.goto(f"{BASE}?q={os.environ.get('Q', 'high')}&at=home{os.environ.get('MORE', '')}"); pg.wait_for_selector("#title"); print("load", round(time.time() - t, 1), flush=True); time.sleep(1.2); inside = False
    for i, q in enumerate(sys.argv[5:]):
        where, *o = q.split("|"); o = dict(x.split("=", 1) for x in o)
        if where != "title":
            if not inside: pg.click("#title .btn"); pg.wait_for_selector("#goal", timeout=40000); inside = True
            pg.evaluate("([w,f,o])=>rumiGo(w,f,o)", [where, float(o.get("face", 0)), {k: o[k] for k in ("season", "hour", "weather") if k in o}]); time.sleep(float(o.get("wait", 1.1))); os.environ.get("CLEAN") and pg.add_style_tag(content="#toast,#keys,#card{display:none}")
            for k in filter(None, o.get("keys", "").split(",")): # w:2 = hold w for 2 s
                n, _, s = k.partition(":"); pg.keyboard.down(n); time.sleep(float(s or .1)); pg.keyboard.up(n); time.sleep(.12)
        pg.screenshot(path=f".shots/{OUT}-{i}.png"); print(i, where, round(time.time() - t, 1), flush=True)
    print("fps", pg.evaluate("new Promise(r=>{let n=0,t=performance.now();(function f(){n++;performance.now()-t>1500?r(Math.round(n/1.5)):requestAnimationFrame(f)})()})"), "dpr", pg.evaluate("rumiWorld().dpr"), "errors:", errs or "none"); b.close()
