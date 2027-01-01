"""Plays Shape of an Idea. usage: shape.py W H TAG BASE [good|bad] [en|ur] [set 0|1] [quality] [stop-after-gaps] [keys]"""
import json, sys, time, os
from playwright.sync_api import sync_playwright
W, H, TAG, BASE = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3], sys.argv[4]
A = sys.argv[5:] + [None] * 6; MODE = A[0] or "good"; LANG = A[1] or "en"; SET = int(A[2] or 0); Q = A[3] or "low"; STOP = int(A[4] or 9); KEYS = A[5] == "keys"
# for each gap: the model a good teacher takes first, and one that gets stuck
GOOD = [["blocks", "array", "bar", "balance"], ["array", "bar", "line", "grid"]]; STUCK = [["array", "balance", "blocks", "array"], ["balance", "balance", "array", "balance"]]
ORDER = [[["array", "blocks", "line"], ["array", "balance", "line"], ["blocks", "bar", "line"], ["balance", "array", "line"]], [["balance", "array", "blocks"], ["bar", "balance", "line"], ["array", "blocks", "line"], ["line", "balance", "grid"]]]
NAME = {"line": "Number line", "blocks": "Blocks of ten", "array": "Dots in rows", "bar": "Fraction bar", "balance": "Balance", "grid": "Hundred square"}
t0 = time.time(); errs = set(); n = [0]; os.makedirs(".shots", exist_ok=True)
def log(*a): print(f"{TAG} {time.time()-t0:5.1f}", *a, flush=True)
with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-angle=gl", "--enable-gpu", "--ignore-gpu-blocklist"]); pg = b.new_page(viewport={"width": W, "height": H}, has_touch=W < 900)
    pg.on("console", lambda m: m.type in ("error",) and errs.add(m.text[:300])); pg.on("pageerror", lambda e: errs.add("PAGE " + str(e)[:400]))
    pg.add_init_script(f"if(!sessionStorage.getItem('seeded')){{sessionStorage.setItem('seeded','1');localStorage.setItem('rumi-world',JSON.stringify({{plays:{{shape:{SET}}}}}))}}")
    def shot(k): n[0] += 1; pg.screenshot(path=f".shots/{TAG}-{n[0]:02d}{k}.png")
    bad = lambda: pg.evaluate("""[...document.querySelectorAll('#ui button, #ask, #coach:not(.off), #dots, #res h2')].map(b=>{const r=b.getBoundingClientRect();return [b.id||b.textContent.trim().slice(0,22),Math.round(r.width),Math.round(r.height),r.left<-.5||r.right>innerWidth+.5||(!b.closest('#res')&&(r.top<-.5||r.bottom>innerHeight+.5)),b.scrollWidth>b.clientWidth+1]}).filter(x=>x[2]<43&&x[0]!='ask'&&x[0]!='dots'&&x[0]!=''||x[3]||x[4])""")
    st = lambda: pg.evaluate("rumiWorld()")
    pg.goto(BASE + f"?q={Q}&play=shape&lang={LANG}"); pg.wait_for_selector("#title"); time.sleep(.3); pg.click("#title .btn"); pg.wait_for_selector("#ask", timeout=30000); log("in", st()["place"], "set", SET)
    gap = -1; picks = 0; trapped = set(); end = time.time() + 330; laid = set(); last = None
    def layout(k):
        if k not in laid:
            laid.add(k); x = bad(); x and log("LAYOUT", k, x)
    while time.time() < end and not pg.query_selector("#res"):
        s = st()
        if pg.query_selector("#shape-dock button"):
            if s["phase"] == "pick":
                kinds = pg.eval_on_selector_all("#shape-dock button", "e=>e.map(x=>x.dataset.k)")
                gapn = pg.eval_on_selector_all("#dots i", "e=>e.findIndex(x=>x.className==='now')")
                if gapn != gap: gap = gapn; picks = 0
                if gap >= STOP: break
                time.sleep(.45); shot(f"pick{gap}"); layout(f"pick{gap}")
                want = (STUCK if MODE == "bad" and picks == 0 and gap % 2 == 0 else GOOD)[SET][gap]; picks += 1
                idx = str(ORDER[SET][gap].index(want)); log("gap", gap, "model", want)
                if KEYS: pg.keyboard.press(str(kinds.index(idx) + 1))
                else: pg.click(f'#shape-dock button[data-k="{idx}"]')
                time.sleep(.3)
            else:
                kinds = pg.eval_on_selector_all("#shape-dock button", "e=>e.map(x=>x.dataset.k)")
                wrong = MODE == "bad" and "trap" in kinds
                if f"use{gap}" not in laid: time.sleep(.5); shot(f"use{gap}"); layout(f"use{gap}")
                which = "trap" if wrong else "good"
                if KEYS: pg.keyboard.press(str(kinds.index(which) + 1))
                else: pg.click(f'#shape-dock button[data-k="{which}"]')
                if wrong: time.sleep(1.0); shot(f"trap{gap}")
                time.sleep(.55)
        elif pg.query_selector("#coach:not(.off) .more"):
            c = pg.inner_text("#coach span")
            if c != last: last = c; log("coach:", c); time.sleep(.35); layout("coach" + str(len(laid))); shot("tip")
            if KEYS: pg.keyboard.press("Enter")
            else: pg.mouse.click(W / 2, H * .45)
            time.sleep(.45)
        else:
            ask = pg.inner_text("#ask") if pg.query_selector("#ask") else ""
            if ("bridge" in ask or "پل" in ask) and f"bridge{gap}" not in laid: laid.add(f"bridge{gap}"); time.sleep(1.5); shot(f"walk{gap}"); time.sleep(1.3); shot(f"over{gap}"); pg.mouse.click(W / 2, H * .45)
            time.sleep(.15)
    if pg.query_selector("#res"):
        time.sleep(1); shot("res"); layout("res"); log("RESULT", pg.inner_text("#res h2"), "lit", pg.eval_on_selector_all("#res .rows li", "e=>e.map(x=>x.className=='lit')"))
        log("stats calls", st()["calls"], "tris", st()["tris"])
        pg.click('#res [data-a="out"]'); pg.wait_for_selector("#goal", timeout=9000); time.sleep(2); shot("out"); log("back", pg.inner_text("#goal"), pg.evaluate("localStorage.getItem('rumi-world')"))
    elif STOP > 8: log("NO RESULT")
    left = pg.evaluate("[!!document.querySelector('#shape-dock'), document.body.className]"); log("left over:", left)
    log("errors:", errs or "none"); b.close()
