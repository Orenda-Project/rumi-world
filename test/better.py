"""Plays Better Than "Good". usage: better.py W H TAG BASE [good|bad|keys|leave] [lang] [set] [stop-after-rounds]"""
import sys, time
from playwright.sync_api import sync_playwright
W, H, TAG, BASE = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3], sys.argv[4]; MODE = sys.argv[5] if len(sys.argv) > 5 else "good"; LANG = sys.argv[6] if len(sys.argv) > 6 else "en"; SET = int(sys.argv[7]) if len(sys.argv) > 7 else 0; STOP = int(sys.argv[8]) if len(sys.argv) > 8 else 4
t0 = time.time(); errs = set(); n = [0]; fails = []
def log(*a): print(f"{TAG} {time.time()-t0:5.1f}", *a, flush=True)
LAYOUT = """()=>{const R=e=>e.getBoundingClientRect(),out=[],els=[...document.querySelectorAll('#ui button, #ui #ask:not(.off), #ui #better-panel, #ui #coach:not(.off), #ui #say, #ui #dots, #res>div')].filter(e=>R(e).width)
 for(const e of els){const r=R(e),name=(e.id||e.textContent.trim().slice(0,28));if(!e.closest('#res')&&(r.left<-1||r.right>innerWidth+1||r.top<-1||r.bottom>innerHeight+1))out.push([name,'outside',Math.round(r.left),Math.round(r.top),Math.round(r.right),Math.round(r.bottom)])
  if(e.tagName=='BUTTON'&&(r.height<43.5||r.width<43.5))out.push([name,'small',Math.round(r.width),Math.round(r.height)]);if(e.tagName=='BUTTON'&&!e.matches('#better-hits button')&&(e.scrollWidth>e.clientWidth+2||e.scrollHeight>e.clientHeight+2))out.push([name,'cut'])}
 const boxes=['#better-panel','#dots','#leave','#snd','#better-hits button'].flatMap(s=>[...document.querySelectorAll(s)].map(e=>[s,R(e)]))
 for(let i=0;i<boxes.length;i++)for(let j=i+1;j<boxes.length;j++){const[a,p]=boxes[i],[b,q]=boxes[j],x=Math.min(p.right,q.right)-Math.max(p.left,q.left),y=Math.min(p.bottom,q.bottom)-Math.max(p.top,q.top);if(x>4&&y>4)out.push([a,'over',b,Math.round(x),Math.round(y)])}
 return out}"""
with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-angle=gl", "--enable-gpu", "--ignore-gpu-blocklist"]); pg = b.new_page(viewport={"width": W, "height": H}, has_touch=False)
    pg.on("console", lambda m: m.type == "error" and errs.add(m.text[:300])); pg.on("pageerror", lambda e: errs.add("PAGE " + str(e)[:400]))
    if SET: pg.add_init_script("if(!localStorage.getItem('rumi-world'))localStorage.setItem('rumi-world', JSON.stringify({plays:{better:%d}}))" % SET)
    def shot(k): n[0] += 1; pg.screenshot(path=f".shots/{TAG}-{n[0]:02d}-{k}.png")
    seen = set()
    def look(k):
        if k in seen: return
        seen.add(k); time.sleep(.7); shot(k); x = pg.evaluate(LAYOUT)
        if x: log("LAYOUT", k, x); fails.append(k)
    pg.goto(BASE + f"?q=low&play=better&lang={LANG}"); pg.wait_for_selector("#title"); time.sleep(.3); pg.click("#title .btn"); pg.wait_for_selector("#better-panel", timeout=20000)
    # which part is which, set by set: [a part that works, the gap, a wrong part]
    PARTS = [[("rest", "end", "art"), ("leaves", "labels", "flower"), ("sum", "steps", "smudge"), ("open", "place", "smudge")], [("num", "unit", "label"), ("trees", "key", "school"), ("bars", "axes", "title"), ("a", "why", "art")]][SET]
    end = time.time() + 400; q = 0; last = None; tried = set()
    st = lambda: pg.evaluate("rumiWorld().phase")
    while time.time() < end and not pg.query_selector("#res"):
        x = pg.evaluate("[...document.querySelectorAll('#dots i')].findIndex(x=>x.className=='now')"); q = x if x >= 0 else q
        if q >= STOP: break
        if MODE == "leave" and q == 0 and pg.query_selector(".better-list"): pg.click("#leave"); pg.wait_for_selector("#goal", timeout=9000); time.sleep(1); left = pg.evaluate("document.querySelectorAll('[id^=better]').length"); log("left, better parts remaining:", left); left and fails.append("leftover"); break
        if pg.query_selector("#coach:not(.off) .more"):
            c = pg.inner_text("#coach span")
            if c != last: last = c; log("coach:", c); look(f"r{q}-coach{len(seen)}" if q == 0 else f"r{q}-coach")
            time.sleep(.45); pg.keyboard.press("Enter"); time.sleep(.3)
        elif pg.query_selector("#better-hits button") and st() in ("works", "change"):
            step = st(); look(f"r{q}-{step}"); good, gap, wrong = PARTS[q]; want = good if step == "works" else gap
            if MODE == "bad" and (q, step) not in tried: tried.add((q, step)); want = gap if step == "works" else wrong
            log("tap", step, q, want)
            if MODE == "keys": order = pg.eval_on_selector_all("#better-hits button", "e=>e.map(x=>x.dataset.p)"); pg.keyboard.press(str(order.index(want) + 1))
            else: pg.click(f'#better-hits button[data-p="{want}"]')
            time.sleep(.9); look(f"r{q}-{step}-after-{want}")
        elif pg.query_selector(".better-list"):
            look(f"r{q}-say"); want = "next"
            if MODE == "bad":
                for k in ["praise", "mark", "neat", "doit", "all"]:
                    if (q, k) not in tried and pg.query_selector(f'.better-list button[data-k="{k}"]:not([disabled])') and sum(1 for t in tried if t[0] == q and t[1] not in ("works", "change")) < (3 if q < 2 else 1): want = k; tried.add((q, k)); break
            log("say", q, want)
            if MODE == "keys": order = pg.eval_on_selector_all(".better-list button", "e=>e.map(x=>x.dataset.k)"); pg.keyboard.press(str(order.index(want) + 1))
            else: pg.click(f'.better-list button[data-k="{want}"]')
            time.sleep(2.0); shot(f"r{q}-do-{want}")
            if want in ("next", "doit"): time.sleep(2.2); look(f"r{q}-done-{want}")
        else: time.sleep(.15)
    if pg.query_selector("#res"):
        time.sleep(1.2); shot("res"); x = pg.evaluate(LAYOUT); x and log("LAYOUT res", x); title = pg.inner_text("#res h2"); log("RESULT", title, "| lit rows:", pg.evaluate("document.querySelectorAll('#res li.lit').length")); log("calls", pg.evaluate("rumiWorld().calls"), "tris", pg.evaluate("rumiWorld().tris"))
        pg.click('#res [data-a="out"]'); pg.wait_for_selector("#goal", timeout=9000); time.sleep(1.5); log("saved", pg.evaluate("localStorage.getItem('rumi-world')"))
    log("layout problems:", fails or "none"); log("errors:", errs or "none"); b.close()
