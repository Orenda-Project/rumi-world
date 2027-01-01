"""Plays Read to Glide. usage: glide.py W H TAG BASE [good|bad] [en|ur] [set 0|1] [quality] [keys]
The good player breathes at the sentence ends by watching the words; the bad player breathes after every other word."""
import sys, time, os
from playwright.sync_api import sync_playwright
W, H, TAG, BASE = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3], sys.argv[4]
A = sys.argv[5:] + [None] * 5; MODE = A[0] or "good"; LANG = A[1] or "en"; SET = int(A[2] or 0); Q = A[3] or "low"; KEYS = A[4] == "keys"
TONE = [["up", "strong", "down"], ["strong", "down", "up"]]
t0 = time.time(); errs = set(); n = [0]; os.makedirs(".shots", exist_ok=True)
def log(*a): print(f"{TAG} {time.time()-t0:5.1f}", *a, flush=True)
with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-angle=gl", "--enable-gpu", "--ignore-gpu-blocklist"]); pg = b.new_page(viewport={"width": W, "height": H}, has_touch=W < 900)
    pg.on("console", lambda m: m.type == "error" and errs.add(m.text[:300])); pg.on("pageerror", lambda e: errs.add("PAGE " + str(e)[:400]))
    pg.add_init_script(f"if(!sessionStorage.getItem('seeded')){{sessionStorage.setItem('seeded','1');localStorage.setItem('rumi-world',JSON.stringify({{plays:{{glide:{SET}}}}}))}}")
    def shot(k): n[0] += 1; pg.screenshot(path=f".shots/{TAG}-{n[0]:02d}{k}.png")
    bad = lambda: pg.evaluate("""[...document.querySelectorAll('#ui button, #ask, #coach:not(.off), #dots, #res h2, #glide-slots div')].map(b=>{const r=b.getBoundingClientRect();return [b.id||b.textContent.trim().slice(0,22),Math.round(r.width),Math.round(r.height),r.left<-.5||r.right>innerWidth+.5||(!b.closest('#res')&&(r.top<-.5||r.bottom>innerHeight+.5)),b.scrollWidth>b.clientWidth+1]}).filter(x=>(x[2]<43&&x[0]!=''&&x[0]!='ask')||x[3]||x[4])""")
    st = lambda: pg.evaluate("rumiWorld()")
    laid = set()
    def layout(k):
        if k not in laid:
            laid.add(k); x = bad(); x and log("LAYOUT", k, x)
    def press(sel):
        if KEYS:
            ks = pg.eval_on_selector_all("#glide-dock button", "e=>e.map(x=>x.dataset.k)"); want = pg.get_attribute(sel, "data-k"); pg.keyboard.press(str(ks.index(want) + 1))
        else: pg.click(sel)
    pg.goto(BASE + f"?q={Q}&play=glide&lang={LANG}"); pg.wait_for_selector("#title"); time.sleep(.3); pg.click("#title .btn"); pg.wait_for_selector("#ask", timeout=30000); log("in", st()["place"], "set", SET)
    end = time.time() + 300; last = None; voice = 0; asked = 0; read_done = False
    while time.time() < end and not pg.query_selector("#res"):
        s = st()
        if s["phase"] == "read" and not read_done:
            read_done = True; time.sleep(.6); layout("read"); shot("read")
            # words that end a sentence; tap just after each has passed the mark
            words = pg.eval_on_selector_all("#glide-river span", "e=>e.map(x=>x.textContent)")
            done = set(); mid = 0; seen = 0
            while st()["phase"] == "read":
                i = pg.evaluate("[...document.querySelectorAll('#glide-river span')].findIndex(x=>x.classList.contains('now'))")
                hit = i > 0 and i - 1 not in done and ((MODE == "good" and words[i - 1][-1] in ".!?۔؟“”") or (MODE == "bad" and i % 2 == 0))
                if hit:
                    done.add(i - 1)
                    if KEYS: pg.keyboard.press("Space")
                    elif mid % 2: pg.mouse.click(W / 2, H * .3)
                    else: pg.dispatch_event('#glide-dock button', 'pointerdown')
                    mid += 1
                    if mid in (1, 2): time.sleep(.25); shot(f"breath{mid}")
                time.sleep(.05)
            log("breaths", mid); time.sleep(.8); shot("readend")
        elif pg.query_selector("#glide-dock button"):
            ks = pg.eval_on_selector_all("#glide-dock button:not([disabled])", "e=>e.map(x=>x.dataset.k)")
            time.sleep(.7)
            if "go" in ks: layout("go"); shot("go"); press('#glide-dock button[data-k="go"]')
            elif "up" in ks:
                if f"v{voice}" not in laid: layout(f"v{voice}"); shot(f"voice{voice}")
                want = TONE[SET][voice]
                if MODE == "bad" and f"vbad{voice}" not in laid: laid.add(f"vbad{voice}"); want = [k for k in ks if k != want][0]
                else: voice += 1
                press(f'#glide-dock button[data-k="{want}"]'); time.sleep(.5); shot("said")
            elif "talk" in ks or "kind" in ks:
                layout(f"pace{asked}"); shot(f"pace{asked}"); good = "talk" if "talk" in ks else "kind"
                want = good if MODE == "good" else ([k for k in ks if k != good] or [good])[0]
                if want == good: asked += 1
                press(f'#glide-dock button[data-k="{want}"]'); time.sleep(1.4); shot(f"pacing")
            elif "i" in ks or "we" in ks or "you" in ks:
                layout("order"); shot("order")
                want = next(k for k in ["i", "we", "you"] if k in ks)
                if MODE == "bad" and "ordbad" not in laid: laid.add("ordbad"); want = "you"
                press(f'#glide-dock button[data-k="{want}"]'); time.sleep(.4)
        elif pg.query_selector("#coach:not(.off) .more"):
            c = pg.inner_text("#coach span")
            if c != last: last = c; log("coach:", c); time.sleep(.35); layout("coach" + str(len(laid))); shot("tip")
            if KEYS: pg.keyboard.press("Enter")
            else: pg.mouse.click(W / 2, H * .3)
            time.sleep(.45)
        else: time.sleep(.12)
    if pg.query_selector("#res"):
        time.sleep(1); shot("res"); layout("res"); log("RESULT", pg.inner_text("#res h2"), "lit", pg.eval_on_selector_all("#res .rows li", "e=>e.map(x=>x.className=='lit')"))
        log("stats calls", st()["calls"], "tris", st()["tris"])
        pg.click('#res [data-a="out"]'); pg.wait_for_selector("#goal", timeout=9000); time.sleep(2); shot("out")
    else: log("NO RESULT")
    log("left over:", pg.evaluate("[!!document.querySelector('#glide-dock'), !!document.querySelector('#glide-river'), document.body.className]"))
    log("errors:", errs or "none"); b.close()
