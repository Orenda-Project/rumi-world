"""The Quiet Class in short: both first lessons and one round, any language. usage: quiet.py BASE W H PREFIX [en|ur]"""
import sys, time
from playwright.sync_api import sync_playwright
BASE, W, H, OUT = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]; L = sys.argv[5] if len(sys.argv) > 5 else "en"
with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-angle=gl", "--enable-gpu", "--ignore-gpu-blocklist"]); errs = set(); pg = b.new_page(viewport={"width": W, "height": H}); pg.on("console", lambda m: m.type == "error" and errs.add(m.text[:400])); pg.on("pageerror", lambda e: errs.add("PAGE " + str(e)[:400])); n = held = 0; end = time.time() + 85
    pg.goto(f"{BASE}?q=low&play=quiet&lang={L}"); pg.wait_for_selector("#title"); time.sleep(.6); pg.screenshot(path=f".shots/{OUT}-title.png"); pg.click("#title .btn"); pg.wait_for_selector("#ask", timeout=30000); shot = lambda k: pg.screenshot(path=f".shots/{OUT}-{k}.png")
    while time.time() < end and not pg.query_selector("#res") and n < 3:
        s = pg.evaluate("rumiWorld()")
        if s["phase"] is None: print("FAIL left the room"); break
        if s["phase"] == "wait": pg.mouse.move(W / 2, H * .9); pg.mouse.down(); time.sleep(4.6); held or shot("hands"); pg.mouse.up(); held += 1; s = pg.evaluate("rumiWorld()"); x, y = s["hands"][s["up"][-1]]; time.sleep(.2); pg.mouse.click(x, y); time.sleep(.3)
        elif s["phase"] == "listen": pg.mouse.move(W / 2, H * .8); pg.mouse.down(); time.sleep(5); shot("listen"); pg.mouse.up()
        elif pg.query_selector("#moves button"): n += 1; time.sleep(.5); shot(f"moves{n}"); pg.click(f'#moves [data-k="{["question", "ear", "magnifier"][n - 1]}"]'); time.sleep(2.4); shot(f"reply{n}")
        elif s["phase"] == "choose": x, y = s["hands"][0]; pg.mouse.click(x, y); time.sleep(.2)
        elif pg.query_selector("#coach:not(.off) .more"): shot("tip"); pg.keyboard.press("Enter"); time.sleep(.15)
        else: time.sleep(.15)
    print("ok" if n == 3 else "FAIL", "rounds", n, "no Urdu for:", pg.evaluate("[...dev.missing]"), "errors:", errs or "none"); b.close()
