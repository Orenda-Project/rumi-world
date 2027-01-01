"""Two or three players in one room, against a local room server. usage: crew.py BASE ROOMS_WS"""
import sys, time
from playwright.sync_api import sync_playwright
BASE, WS = sys.argv[1], sys.argv[2]; errs = set(); t0 = time.time()
def log(*a): print(f"{time.time()-t0:5.1f}", *a, flush=True)
with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-angle=gl", "--enable-gpu", "--ignore-gpu-blocklist"])
    def player(name, color, w, h):
        c = b.new_context(viewport={"width": w, "height": h}); g = c.new_page(); g.on("pageerror", lambda e: errs.add(str(e)[:300])); g.on("console", lambda m: m.type == "error" and errs.add(m.text[:200]))
        g.goto(f"{BASE}?q=low&at=mistake&rooms={WS}"); g.wait_for_selector("#title"); g.click(f'.sw >> nth={color}'); g.fill("#nm", name); g.click("#title .btn"); return g
    st = lambda g: g.evaluate("rumiWorld()")
    def until(g, f, what, sec=15):
        e = time.time() + sec
        while time.time() < e:
            if f(st(g)): log("ok  ", what); return True
            time.sleep(.15)
        log("FAIL", what, {k: st(g)[k] for k in ("mode", "mates")}); return False
    A, B = player("Sana", 3, 412, 915), player("03001234567", 5, 740, 360)
    for g in (A, B): g.wait_for_selector("#ppl", timeout=25000)
    log("no socket before joining:", len(st(A)["mates"]) == 0)
    A.click("#ppl"); time.sleep(.4); A.screenshot(path=".shots/cr-1panel.png"); A.click("#join .btn"); A.wait_for_selector("#ppl.on")
    B.click("#ppl"); time.sleep(.3); B.screenshot(path=".shots/cr-2panel.png"); B.click("#join .btn"); B.wait_for_selector("#ppl.on")
    until(A, lambda s: len(s["mates"]) == 1, "A sees B"); until(B, lambda s: len(s["mates"]) == 1, "B sees A")
    n0 = st(A)["mates"][0]["n"]; B.keyboard.down("s"); time.sleep(2.2); B.keyboard.up("s"); B.keyboard.down("d"); time.sleep(.5); B.keyboard.up("d"); until(A, lambda s: sum((x - y) ** 2 for x, y in zip(s["mates"][0]["n"], n0)) ** .5 * 20 > .5, "A sees B move"); time.sleep(1.2)
    A.screenshot(path=".shots/cr-3see.png"); B.screenshot(path=".shots/cr-4see.png")
    B.evaluate("rumiGo('mistake',0,{hour:'day',season:'spring',weather:'clear'})"); time.sleep(2);  B.evaluate("document.querySelector('#card .btn')?.click()")
    if until(A, lambda s: s["mates"][0]["s"][8] >= 0, "B goes inside, A is told"): until(A, lambda s: not s["mates"][0]["on"], "B hidden while inside")
    B.context.close(); until(A, lambda s: not s["mates"], "B closes the page, A sees B leave")
    A.click("#ppl"); time.sleep(.3); A.screenshot(path=".shots/cr-5alone.png"); A.click("#join .btn"); time.sleep(.3); log("left:", A.get_attribute("#ppl", "class"))
    log("errors:", errs or "none"); b.close()
