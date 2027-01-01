"""A player who never waits and always tells the answer, then leaves half-way through a second class. Also saves layout shots."""
import sys, time
from playwright.sync_api import sync_playwright
W, H, TAG, BASE = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3], sys.argv[4]; full = len(sys.argv) > 5
with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-angle=gl", "--enable-gpu", "--ignore-gpu-blocklist"]); pg = b.new_page(viewport={"width": W, "height": H}); errs = set()
    pg.on("console", lambda m: m.type == "error" and errs.add(m.text[:300])); pg.on("pageerror", lambda e: errs.add("PAGE " + str(e)[:300]))
    st = lambda: pg.evaluate("rumiWorld()"); shot = lambda n: pg.screenshot(path=f".shots/{TAG}-{n}.png")
    small = lambda: pg.evaluate("""[...document.querySelectorAll('#ui button')].filter(b=>b.offsetParent!==null||getComputedStyle(b).position==='fixed').map(b=>{const r=b.getBoundingClientRect();return [b.id||b.textContent.trim().slice(0,14),Math.round(r.width),Math.round(r.height),r.left<0||r.right>innerWidth+.5||r.top<0||r.bottom>innerHeight+.5]}).filter(x=>x[1]<44||x[2]<44||x[3])""")
    pg.goto(BASE + "?q=low"); pg.wait_for_selector("#title"); time.sleep(1); shot("r0"); print(TAG, "title issues", small())
    pg.click("#title .btn"); pg.wait_for_selector("#goal", timeout=25000); pg.keyboard.down("w")
    for _ in range(60):
        if st()["near"] == "quiet": break
        time.sleep(.2)
    pg.keyboard.up("w"); time.sleep(.5); shot("r1"); print(TAG, "world issues", small()); pg.keyboard.press("e"); pg.wait_for_selector("#ask", timeout=20000)
    end = time.time() + (75 if full else 30); first = True; n = 0
    while time.time() < end and not pg.query_selector("#res"):
        s = st()
        if s["phase"] == "wait":
            need = 3.6 if first else .7; pg.keyboard.down(" "); time.sleep(need); pg.keyboard.up(" "); first = False; time.sleep(.1); pg.keyboard.press("ArrowRight"); pg.keyboard.press("Enter"); time.sleep(.2)
        elif pg.query_selector("#moves button"):
            n += 1; time.sleep(.5)
            if n == 1: shot("r2"); print(TAG, "moves issues", small())
            if not full: break
            ks = pg.eval_on_selector_all("#moves button", "b=>b.map(x=>x.dataset.k)"); pg.keyboard.press(str((ks.index("megaphone") if "megaphone" in ks else 0) + 1)); time.sleep(.2)
        elif s["phase"] == "listen": pg.keyboard.down(" "); time.sleep(5.5); pg.keyboard.up(" ")
        elif s["phase"] == "choose": pg.keyboard.press("Enter")
        elif pg.query_selector("#coach:not(.off) .more"): pg.keyboard.press("Enter")
        time.sleep(.12)
    if full:
        time.sleep(1.2); shot("r3"); print(TAG, "res", bool(pg.query_selector("#res")), pg.inner_text("#res h2") if pg.query_selector("#res") else "", pg.evaluate("localStorage.getItem('rumi-world')"))
        pg.click('#res [data-a="again"]'); time.sleep(3); print(TAG, "second set asks:", pg.inner_text("#ask"))
    pg.click("#leave"); time.sleep(2.5); print(TAG, "after leaving:", st()["mode"], "errors:", errs or "none"); shot("r4"); b.close()
