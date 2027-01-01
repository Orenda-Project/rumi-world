"""Plays the travel parts of the world and checks the numbers. usage: travel.py BASE W H PREFIX part... (parts: move ride map errand)"""
import sys, time, json
from playwright.sync_api import sync_playwright
BASE, W, H, PRE, PARTS = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4], sys.argv[5:] or ["move", "ride", "map", "errand"]; bad = []
def ok(c, t): print("ok  " if c else "FAIL", t, flush=True); c or bad.append(t)
with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-angle=gl", "--enable-gpu", "--ignore-gpu-blocklist"]); pg = b.new_page(viewport={"width": W, "height": H}, has_touch=W < 800); errs = []
    pg.on("console", lambda m: m.type == "error" and errs.append(m.text[:300])); pg.on("pageerror", lambda e: errs.append("PAGE " + str(e)[:300]))
    pg.goto(f"{BASE}?q=low&at=home&season=summer&hour=day&weather=clear"); pg.wait_for_selector("#title"); time.sleep(.8); pg.click("#title .btn:not(.lang)"); pg.wait_for_selector("#mapb", timeout=40000)
    S = lambda: pg.evaluate("rumiWorld()"); goto = lambda w, f=0, o="{}": (pg.evaluate(f"rumiGo('{w}',{f},Object.assign({{season:'summer',hour:'day',weather:'clear'}},{o}))"), time.sleep(.5)); shot = lambda n: pg.screenshot(path=f".shots/{PRE}-{n}.png")
    def far(a, c): return sum((x - y) ** 2 for x, y in zip(a, c)) ** .5 * 36
    def run(k, s): a = S()["n"]; pg.keyboard.down(k); time.sleep(s); pg.keyboard.up(k); return far(a, S()["n"]) / s
    def watch(s): # highest point over s seconds
        return pg.evaluate("s=>new Promise(r=>{let m=0,t=performance.now();(function f(){m=Math.max(m,rumiWorld().y);performance.now()-t>s*1000?r(m):requestAnimationFrame(f)})()})", s)
    if "move" in PARTS:
        goto("20,200"); pg.keyboard.press("Space"); blob = watch(1.4); pg.keyboard.press("k"); time.sleep(.5); pg.keyboard.press("Space"); roo = watch(.55); shot("roo"); roo = max(roo, watch(1.2)); ok(roo > 2.5 * blob, f"kangaroo jumps {roo:.1f}, slime {blob:.1f}")
        pg.keyboard.press("b"); time.sleep(.5); pg.keyboard.down("Space"); pg.keyboard.down("w"); time.sleep(4); shot("bird"); y = S()["y"]; pg.keyboard.up("Space"); pg.keyboard.up("w"); ok(y > 9, f"bird is {y:.1f} high after 4 s"); pg.keyboard.press("b"); pg.wait_for_function("!rumiWorld().air", timeout=9000); ok(not S()["air"], "falls and lands safely")
        goto("121,242", 90); time.sleep(.6); ok(S()["wet"], "in the sea"); a = run("w", 1.5); pg.keyboard.press("v"); goto("121,242", 90); time.sleep(.6); c = run("w", .6); shot("fish"); ok(c > 2 * a, f"fish swims {c:.1f} a second, slime {a:.1f}"); goto("121,242", 90); pg.keyboard.press("Space"); y = watch(.5); shot("leap"); ok(y > 1.5, f"fish leaps {y:.1f}")
    if "ride" in PARTS:
        for r in ("ship", "plane", "dragon"):
            pg.evaluate("r=>{const x=dev.travel.rides.find(x=>x.id===r); rumiGo('home',0,{season:'summer',hour:'day',weather:'clear'}); dev.P.n.copy(x.n); dev.board(x)}", r); time.sleep(1.2); a = S(); time.sleep(6 if r == "ship" else 3); shot(r); c = S(); ok(c["ride"] == r, f"on the {r}, {c['y']:.1f} high, moved {far(a['n'], c['n']):.1f}")
            pg.keyboard.press("Space"); time.sleep(.2); ok(S()["ride"] is None, f"jumps off the {r}"); time.sleep(.5)
    if "map" in PARTS:
        goto("home"); pg.click("#mapb"); pg.wait_for_selector("#map canvas"); time.sleep(.5); shot("map"); pg.click("#map [data-id=harbour]"); ok("Not found" in pg.inner_text("#map .pick"), "an unknown ring cannot be used"); pg.click("#map [data-id=exact]"); time.sleep(.2); shot("map2"); pg.click("#map .pick .btn"); time.sleep(2.6); s = S(); ok(s["near"] == "exact", f"map travel to a building: near {s['near']}")
        goto("harbour"); time.sleep(.6); ok("harbour" in S()["found"], "walking there finds the ring")
        over = pg.evaluate("[...document.querySelectorAll('#ui > *')].filter(e=>{const r=e.getBoundingClientRect();return r.width&&(r.left<-1||r.right>innerWidth+1||r.bottom>innerHeight+1)}).map(e=>e.id)"); ok(not over, f"nothing hangs off the screen {over}")
    if "errand" in PARTS:
        pg.evaluate("()=>{const b=dev.folk.all.find(b=>b.p.id==='mithu'); rumiGo('home',0,{season:'spring',hour:'day',weather:'clear'}); dev.P.n.copy(b.n).add({x:.03,y:0,z:.03}).normalize()}"); pg.wait_for_selector("#card .btn", timeout=8000); time.sleep(.6); shot("ask"); ok("Mithu" in pg.inner_text("#card"), "asks for help"); pg.click("#card .btn"); ok(S()["job"] == "mithu", "errand taken")
        pg.evaluate("()=>{const e=dev.folk.job.errand; dev.P.n.copy(e.at); dev.P.r=36+e.up+2; dev.P.vy=0; dev.P.air=true}"); time.sleep(1.3); shot("found"); s = S(); ok(s["carrying"], "picked up the hat on the cloud island"); ok(s["r"] > 5 and not s["air"], f"stands on the island, {s['r']:.1f} up")
        pg.evaluate("()=>{const b=dev.folk.all.find(b=>b.p.id==='mithu'); dev.P.n.copy(b.n).add({x:.03,y:0,z:.03}).normalize(); dev.P.r=37; dev.P.air=false}"); time.sleep(1.4); shot("thanks"); ok(S()["hats"] == ["mithu"], "got a hat"); pg.click("#mapb"); time.sleep(.6); shot("hats"); ok(pg.locator("#map [data-hat]").count() == 1, "the hat is on the map page")
    ok(not errs, f"no errors {errs[:3]}"); b.close()
sys.exit(bool(bad))
