"""Plays Mistake Detective or Exactly What You Said. usage: games.py W H TAG mistake|exact BASE [good|bad] [quality] [stop-after-rounds]"""
import sys, time, os, json, subprocess
from playwright.sync_api import sync_playwright
W, H, TAG, GAME, BASE = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3], sys.argv[4], sys.argv[5]; MODE = sys.argv[6] if len(sys.argv) > 6 else "good"; Q = sys.argv[7] if len(sys.argv) > 7 else "low"; STOP = int(sys.argv[8]) if len(sys.argv) > 8 else 9
BEST = ["52 − 38", "2/9 or 7/8?", "0.12 or 0.007?", "a small iron weight"]; DULL = ["78 − 35", "1/4 or 1/8?", "0.72 or 0.5?", "a feather"]
RULE = ["Takes the small digit", "Bigger bottom number", "More digits", "Heavy things"]; FIX = ["Use sticks", "Share a roti", "Number line", "Try it"]
SAY = [["the red blocks", "in the basket"], ["three blocks", "on the mat", "blue first"], ["one yellow block", "on each mat", "then stop"], ["Everyone", "when I clap", "your block", "one by one"]]
WRONG = [["the blocks", "away"], ["the blocks", "on the mat", "with blue"], ["the yellow blocks", "on the mat", "and so on"], ["Everyone", "now", "it", "together"]]
if os.environ.get("UR"): # play it in Urdu: the same buttons by their Urdu names
    D = json.loads(subprocess.run(["node", "-e", "import('./src/ur/index.ts').then(m=>console.log(JSON.stringify(m.UR)))"], capture_output=True, text=True).stdout); U = lambda x: D.get(x, x); BEST = [U(x) for x in ["52 − 38", "x", "y", "a small iron weight"]]; BEST[1:3] = ["2/9 یا 7/8؟", "0.12 یا 0.007؟"]; DULL = ["78 − 35", "1/4 یا 1/8؟", "0.72 یا 0.5؟", U("a feather")]
    RULE = [next(D[k] for k in D if k.startswith(x)) for x in ["Takes the small digit", "Bigger bottom number, bigger", "More digits", "Heavy things"]]; FIX = [U(x) for x in FIX]; MORE = "&lang=ur"; RUSH = U("Just rushed this one"); TELL = U("Tell them")
    SAY = [["سارے لال بلاک", "ٹوکری میں"], ["تین بلاک", "چٹائی پر", "سب سے پہلے نیلا"], ["ایک پیلا بلاک", "ہر چٹائی پر", "پھر رک جائیں"], ["سب بچے", "تالی بجتے ہی", "اپنا اپنا بلاک", "باری باری"]]; WRONG = [["بلاک", "ایک طرف"], ["بلاک", "چٹائی پر", "نیلے کے ساتھ"], ["سارے پیلے بلاک", "چٹائی پر", "اور اسی طرح آگے"], ["سب بچے", "ابھی", "اسے", "ایک ساتھ"]]
else: MORE = ""; RUSH = "Just rushed"; TELL = "Tell them"
t0 = time.time(); errs = set(); n = [0]
def log(*a): print(f"{TAG} {time.time()-t0:5.1f}", *a, flush=True)
with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-angle=gl", "--enable-gpu", "--ignore-gpu-blocklist"]); pg = b.new_page(viewport={"width": W, "height": H})
    pg.on("console", lambda m: m.type == "error" and (errs.add(m.text[:300]), log("CONSOLE", m.text[:600]))); pg.on("pageerror", lambda e: (errs.add("PAGE " + str(e)[:400]), log("PAGE", str(e)[:300], (e.stack or "")[:500])))
    def shot(k): n[0] += 1; pg.screenshot(path=f".shots/{TAG}-{n[0]:02d}{k}.png")
    bad = lambda: pg.evaluate("""[...document.querySelectorAll('#ui button, #ask, #build, #coach:not(.off)')].map(b=>{const r=b.getBoundingClientRect();return [b.id||b.textContent.trim().slice(0,22),Math.round(r.width),Math.round(r.height),r.left<-.5||r.right>innerWidth+.5||r.top<-.5||r.bottom>innerHeight+.5,b.tagName=='BUTTON'&&b.scrollWidth>b.clientWidth+1]}).filter(x=>x[2]<43||x[3]||x[4])""")
    st = lambda: pg.evaluate("rumiWorld()"); click = lambda sel, text: pg.evaluate("([s,t])=>{const e=[...document.querySelectorAll(s)].find(x=>x.textContent.replace(/[\\u2066\\u2069]/g,'').trim().startsWith(t));if(!e)throw new Error('no '+t);e.click()}", [sel, text])
    pg.goto(BASE + f"?q={Q}&play={GAME}{MORE}"); pg.wait_for_selector("#title"); time.sleep(.3); pg.click("#title .btn"); pg.wait_for_selector("#ask", timeout=20000); log("in", st()["place"])
    r = -1; last = None; tries = 0; end = time.time() + 330; laid = set()
    def layout(k):
        if k not in laid: laid.add(k); x = bad(); x and log("LAYOUT", k, x)
    while time.time() < end and not pg.query_selector("#res"):
        s = st()
        if s['phase'] is None and os.environ.get('DBG'): shot('lost'); log('LOST', s, pg.evaluate("location.href+' '+document.getElementById('ui').innerText.slice(0,200)")); break
        ask = pg.inner_text("#ask") if pg.query_selector("#ask") else ""
        if GAME == "mistake":
            if s["phase"] == "ask" and pg.query_selector("#moves.cards button"):
                fresh = len(pg.query_selector_all("#tags .out")) == 0 and not any(x for x in pg.eval_on_selector_all("#tags small", "e=>e.map(x=>x.textContent)")); labels = pg.eval_on_selector_all("#moves button", "e=>e.map(x=>x.textContent.replace(/[\\u2066\\u2069]/g,'').trim())"); cur = next(i for i in range(4) if BEST[i] in labels or DULL[i] in labels)
                if cur != r: r = cur; tries = 0; time.sleep(.5); shot(f"case{r}"); layout(f"case{r}")
                if r >= STOP: break
                if MODE == "bad" and tries == 0: click("#moves button", DULL[r]); tries = 1
                elif MODE == "bad" and tries == 1 and r == 0: click("#tags button", RUSH); tries = 2
                elif BEST[r] in labels: click("#moves button", BEST[r]); tries = 3
                else: click("#tags button", RULE[r])
                time.sleep(.4)
            elif s["phase"] == "accuse": time.sleep(.3); shot(f"accuse{r}"); click("#tags button", RULE[r]); time.sleep(.4)
            elif s["phase"] == "fix" and pg.query_selector("#moves.fix button"): time.sleep(.5); shot(f"fix{r}"); layout(f"fix{r}"); click("#moves button", FIX[r] if MODE == "good" or r % 2 else TELL); time.sleep(.4)
        elif s["phase"] == "build" and pg.query_selector("#build .btn"):
            labels = pg.eval_on_selector_all("#build .chips button", "e=>e.map(x=>x.textContent)"); cur = next(i for i in range(4) if SAY[i][0] in labels)
            if cur != r: r = cur; tries = 0; time.sleep(1); shot(f"build{r}"); layout(f"build{r}")
            if r >= STOP: break
            words = WRONG[r] if MODE == "bad" and tries == 0 else SAY[r]; tries += 1
            for w in words: pg.evaluate("t=>[...document.querySelectorAll('#build .chips button')].find(x=>x.textContent===t).click()", w)
            time.sleep(.1); pg.click("#build .btn"); log("say", r, words); time.sleep(3.2); shot(f"act{r}"); time.sleep(1.4); shot(f"act{r}b")
        if os.environ.get('DBG') and int(time.time()*4)%8==0: log(s['phase'], ask[:40])
        if pg.query_selector("#coach:not(.off) .more"):
            c = pg.inner_text("#coach span"); 
            if c != last: last = c; log("coach:", c); layout("coach"); (r >= 0 or MODE == "bad") and shot("tip")
            pg.keyboard.press("Enter"); time.sleep(.45)
        else: time.sleep(.12)
    if pg.query_selector("#res"): time.sleep(1); shot("res"); layout("res"); log("RESULT", pg.inner_text("#res h2")); pg.click('#res [data-a="out"]'); pg.wait_for_selector("#goal", timeout=9000); time.sleep(2); shot("out"); log("back", pg.inner_text("#goal"), pg.evaluate("localStorage.getItem('rumi-world')"))
    MORE and log("no Urdu for:", pg.evaluate("[...dev.missing]")); log("errors:", errs or "none"); b.close()
