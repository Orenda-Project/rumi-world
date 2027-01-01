"""Kites and the whirlwind: take a kite, walk, tie it back; stand in the whirlwind and be thrown up. usage: toys.py BASE W H PREFIX"""
import sys, time
from playwright.sync_api import sync_playwright
BASE, W, H, OUT = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-angle=gl", "--enable-gpu", "--ignore-gpu-blocklist"]); errs = set(); pg = b.new_page(viewport={"width": W, "height": H}); pg.on("console", lambda m: m.type in ("error", "warning") and errs.add(m.text[:500])); pg.on("pageerror", lambda e: errs.add("PAGE " + str(e)[:400]))
    pg.goto(f"{BASE}?q=low&at=home"); pg.click("#title .btn"); pg.wait_for_selector("#goal", timeout=40000); J = pg.evaluate; shot = lambda n: pg.screenshot(path=f".shots/{OUT}-{n}.png")
    J("rumiGo('9,62',0,{season:'spring',hour:'day',weather:'clear'})"); time.sleep(1); pg.wait_for_selector("#card .btn"); card = pg.inner_text("#card"); pg.click("#card .btn"); pg.keyboard.down("w"); time.sleep(1.6); pg.keyboard.up("w"); time.sleep(1); shot("kite")
    gone = J("dev.toys.mine") == 0; print("ok" if "kite" in card.lower() and gone else "FAIL", "kite taken", repr(card))
    J("rumiGo('9,62',0,{})"); time.sleep(1.2); t = pg.inner_text("#card .btn"); pg.click("#card .btn"); print("ok" if "Tie" in t else "FAIL", "kite tied", t)
    J("rumiGo('oasis',0,{hour:'day'})"); time.sleep(.5); J("dev.P.n.copy(dev.toys.whirlN)"); top = 0; end = time.time() + 6
    while time.time() < end: y = J("rumiWorld().y"); top = max(top, y); (y > 3 and top == y and y < 7) and shot("whirl"); time.sleep(.05)
    print("ok" if top > 5 else "FAIL", "thrown up", round(top, 1)); J("rumiGo('50,150',200,{hour:'night',weather:'clear'})"); time.sleep(.8); [(J('dev.sky.star = 9'), time.sleep(.3), shot("night%d" % i)) for i in range(5)]; print("errors:", errs or "none"); b.close()
