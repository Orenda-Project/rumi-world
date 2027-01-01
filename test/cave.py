"""Plays the Crystal Cave from end to end. usage: cave.py BASE W H PREFIX [good|bad] [en|ur] [set]"""
import sys, time
from playwright.sync_api import sync_playwright
BASE, W, H, PRE = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]; GOOD = (sys.argv[5:] or ["good"])[0] == "good"; LANG = (sys.argv[6:] or ["en"])[0]; SET = (sys.argv[7:] or ["0"])[0]
with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-angle=gl", "--enable-gpu", "--ignore-gpu-blocklist"]); pg = b.new_page(viewport={"width": W, "height": H}); errs = []; t0 = time.time()
    pg.on("console", lambda m: m.type == "error" and errs.append(m.text[:300])); pg.on("pageerror", lambda e: errs.append("PAGE " + str(e)[:400]))
    pg.add_init_script("localStorage.setItem('rumi-world', JSON.stringify({plays:{temple:%s}}))" % SET)
    pg.goto(f"{BASE}?q=low&play=temple&lang={LANG}"); pg.wait_for_selector("#title"); time.sleep(.6); pg.click("#title .btn:not(.lang)"); pg.wait_for_selector("#coach .more", timeout=40000); time.sleep(.8)
    shot = lambda n: pg.screenshot(path=f".shots/{PRE}-{n}.png"); R = lambda: pg.evaluate("({...dev.room.p, form: dev.room.form, phase: dev.room.phase})"); tap = lambda: pg.mouse.click(W / 2, H * .45)
    shot("0"); tap(); time.sleep(.4)
    def until(f, sec):
        t = time.time()
        while time.time() - t < sec:
            r = R()
            if f(r): return r
            time.sleep(.05)
        shot("stuck"); print("STUCK", R(), errs, flush=True); b.close(); sys.exit(1)
    def door(i):
        until(lambda r: r["phase"] == "door", 12); pg.wait_for_selector("#moves button"); pg.keyboard.up("d"); pg.keyboard.up("Space"); time.sleep(.9); shot(f"door{i}"); best = {"0": 0}["0"]
        over = pg.evaluate("[...document.querySelectorAll('#ui *')].filter(e=>{const r=e.getBoundingClientRect(),c=getComputedStyle(e);return r.width&&c.visibility!='hidden'&&(r.left<-1||r.right>innerWidth+1||r.bottom>innerHeight+1)}).map(e=>e.id||e.className)"); over and print("OFF SCREEN", over)
        if not GOOD and i == 0: pg.click("#moves button:not([data-k='0'])"); time.sleep(1.2); shot("wrong"); pg.wait_for_selector("#coach .more"); time.sleep(.3); tap(); pg.wait_for_selector("#moves button"); time.sleep(.5)
        pg.click("#moves button[data-k='0']"); time.sleep(2.3); shot(f"open{i}"); pg.wait_for_selector("#coach .more"); time.sleep(.5); tap(); until(lambda r: r["phase"] == "walk", 5); print("door", i, round(time.time() - t0), flush=True)
    pg.keyboard.down("d"); door(0); pg.keyboard.down("d"); until(lambda r: r["x"] > 14, 8); time.sleep(.5); shot("water"); x = R()["x"]; assert x < 15.5, "a slime must not pass under the arch"
    pg.keyboard.press("v"); until(lambda r: r["x"] > 17, 8); shot("dive"); until(lambda r: r["x"] > 21, 8); pg.keyboard.press("v"); pg.keyboard.press("Space"); until(lambda r: r["x"] > 23, 9) if True else None; door(1)
    pg.keyboard.down("d"); until(lambda r: r["x"] > 30.5, 8); time.sleep(.5); pg.keyboard.press("Space"); time.sleep(.9); assert R()["y"] < 2, "a slime must not reach the ledge"; pg.keyboard.press("k"); time.sleep(.5); pg.keyboard.press("Space"); time.sleep(.45); shot("roo"); until(lambda r: r["x"] > 33 and r["y"] > 3, 6); pg.keyboard.press("k"); door(2)
    pg.keyboard.down("d"); until(lambda r: r["y"] < 2, 9); shot("fall"); pg.keyboard.up("d"); until(lambda r: r["y"] > 3.6 and not r["air"], 6); pg.keyboard.press("b"); time.sleep(.5); pg.keyboard.down("Space"); pg.keyboard.down("d"); until(lambda r: r["x"] > 50, 9); shot("fly"); until(lambda r: r["x"] > 58, 9); pg.keyboard.up("Space"); door(3)
    pg.keyboard.down("d"); until(lambda r: r["phase"] == "end", 12); pg.keyboard.up("d"); time.sleep(1.2); shot("heart"); pg.wait_for_selector("#res .btn"); time.sleep(.6); shot("end"); pg.click("#res [data-a=out]"); time.sleep(2.4); shot("out"); s = pg.evaluate("rumiWorld()"); print("ok" if s["hats"] == ["temple"] and not errs else "FAIL", s["hats"], s["lit"].get("temple"), errs, round(time.time() - t0)); b.close()
