"""Plays the game like a person. usage: play.py W H TAG [quality] [stop-at: title|world|class] [base]"""
import sys, time, math
from playwright.sync_api import sync_playwright
W, H, TAG = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3]; Q = sys.argv[4] if len(sys.argv) > 4 else "high"; STOP = sys.argv[5] if len(sys.argv) > 5 else "end"; BASE = sys.argv[6] if len(sys.argv) > 6 else "http://localhost:5310/"
WAITS = [3.8, 5.0, 4.6, 5.2, 5.0]; t0 = time.time(); seen = set()
def log(*a): print(f"{time.time()-t0:5.1f}", *a, flush=True)
def err(t):
    if t[:60] not in seen: seen.add(t[:60]); log("CONSOLE", t[:900])
with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-angle=gl", "--enable-gpu", "--ignore-gpu-blocklist"]); pg = b.new_page(viewport={"width": W, "height": H}, has_touch=W < 700)
    pg.on("console", lambda m: m.type in ("error", "warning") and err(m.text)); pg.on("pageerror", lambda e: err("PAGEERROR " + str(e)))
    shot = lambda n: pg.screenshot(path=f".shots/{TAG}-{n}.png"); st = lambda: pg.evaluate("rumiWorld()")
    pg.goto(BASE + f"?q={Q}"); pg.wait_for_selector("#title"); time.sleep(2.5); shot("0title"); log("title")
    if STOP == "title": b.close(); sys.exit()
    pg.fill("#nm", "Kamal"); pg.click("#title .btn"); time.sleep(1.5); shot("1land"); pg.wait_for_selector("#goal", timeout=20000); time.sleep(1); shot("2world"); log("world", {k: st()[k] for k in ("dpr", "calls", "tris")})
    pg.keyboard.down("w"); time.sleep(.8); shot("3walk"); pg.keyboard.press(" "); time.sleep(.3); shot("4jump")
    for _ in range(40):
        if st()["near"] == "quiet": break
        time.sleep(.25)
    pg.keyboard.up("w"); time.sleep(.8); shot("5door"); log("near", st()["near"])
    fps = lambda: round(pg.evaluate("new Promise(r=>{let n=0,t=performance.now();(function f(){n++;performance.now()-t>1500?r(n/1.5):requestAnimationFrame(f)})()})"), 1)
    log("fps world", fps(), "dpr", st()["dpr"])
    if STOP == "world": b.close(); sys.exit()
    pg.click("#card .btn"); pg.wait_for_selector("#ask", timeout=20000); log("class"); n = 0; waits = iter(WAITS); held = 0
    end = time.time() + 220
    while time.time() < end and not pg.query_selector("#res"):
        s = st()
        if s["phase"] == "wait":
            if held == 0: time.sleep(.3); shot("6silent") 
            w = next(waits, 5.0); pg.mouse.move(W / 2, H * .9); pg.mouse.down(); time.sleep(w * .55); held == 0 and shot("7wait"); time.sleep(w * .45); held == 0 and shot("8hands"); pg.mouse.up(); held += 1; s = st(); log("waited", round(s["waited"], 2), "hands", len(s["up"]))
            pick = s["up"][-1]; x, y = s["hands"][pick]; time.sleep(.3); pg.mouse.click(x, y); time.sleep(.3); log("picked", pick, "->", st()["phase"])
        elif s["phase"] == "listen": pg.mouse.move(W / 2, H * .8); pg.mouse.down(); time.sleep(2.2); shot("10listen"); time.sleep(3.2); pg.mouse.up()
        elif pg.query_selector("#moves button"):
            n += 1; time.sleep(.5); shot(f"9moves{n}"); want = ["question", "ear", "magnifier", "magnifier"][min(n - 1, 3)]; pg.click(f'#moves [data-k="{want}"]'); time.sleep(.9); shot(f"11form{n}")
        elif s["phase"] == "choose": shot("5zip"); x, y = s["hands"][0]; pg.mouse.click(x, y); time.sleep(.2)
        elif pg.query_selector("#coach:not(.off) .more"): pg.keyboard.press("Enter"); time.sleep(.15)
        else: time.sleep(.15)
    log("results" if pg.query_selector("#res") else "NO RESULTS", "fps class"); time.sleep(1.4); shot("12result")
    if pg.query_selector("#res"):
        pg.click('#res [data-a="out"]'); time.sleep(3.2); shot("13back"); pg.keyboard.down("q"); time.sleep(3); shot("14bloom"); pg.keyboard.up("q"); log("done", pg.evaluate("localStorage.getItem('rumi-world')"))
    b.close()
