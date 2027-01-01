"""Plays Calm Corner. usage: calm.py W H TAG BASE [good|bad|keys|leave] [lang] [set] [stop-after-rounds]"""
import sys, time
from playwright.sync_api import sync_playwright
W, H, TAG, BASE = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3], sys.argv[4]; MODE = sys.argv[5] if len(sys.argv) > 5 else "good"; LANG = sys.argv[6] if len(sys.argv) > 6 else "en"; SET = int(sys.argv[7]) if len(sys.argv) > 7 else 0; STOP = int(sys.argv[8]) if len(sys.argv) > 8 else 4
t0 = time.time(); errs = set(); n = [0]; fails = []
def log(*a): print(f"{TAG} {time.time()-t0:5.1f}", *a, flush=True)
LAYOUT = """()=>{const R=e=>e.getBoundingClientRect(),out=[],els=[...document.querySelectorAll('#ui button, #ui #ask:not(.off), #ui #calm-panel, #ui #coach:not(.off), #ui #say, #ui #dots, #res>div')].filter(e=>R(e).width)
 for(const e of els){const r=R(e),name=(e.id||e.textContent.trim().slice(0,28));if(!e.closest('#res')&&(r.left<-1||r.right>innerWidth+1||r.top<-1||r.bottom>innerHeight+1))out.push([name,'outside',Math.round(r.left),Math.round(r.top),Math.round(r.right),Math.round(r.bottom)])
  if(e.tagName=='BUTTON'&&(r.height<43.5||r.width<43.5))out.push([name,'small',Math.round(r.width),Math.round(r.height)]);if(e.tagName=='BUTTON'&&!e.matches('.calm-clue, #calm-hold')&&(e.scrollWidth>e.clientWidth+2||e.scrollHeight>e.clientHeight+2))out.push([name,'cut'])}
 const boxes=['#ask:not(.off)','#calm-panel','#dots','#leave','#snd','#say','.calm-clue'].flatMap(s=>[...document.querySelectorAll(s)].map(e=>[s,R(e)]))
 for(let i=0;i<boxes.length;i++)for(let j=i+1;j<boxes.length;j++){const[a,p]=boxes[i],[b,q]=boxes[j],x=Math.min(p.right,q.right)-Math.max(p.left,q.left),y=Math.min(p.bottom,q.bottom)-Math.max(p.top,q.top);if(x>4&&y>4)out.push([a,'over',b,Math.round(x),Math.round(y)])}
 return out}"""
with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-angle=gl", "--enable-gpu", "--ignore-gpu-blocklist"]); pg = b.new_page(viewport={"width": W, "height": H}, has_touch=False)
    pg.on("console", lambda m: m.type == "error" and errs.add(m.text[:300])); pg.on("pageerror", lambda e: errs.add("PAGE " + str(e)[:400]))
    if SET: pg.add_init_script("if(!localStorage.getItem('rumi-world'))localStorage.setItem('rumi-world', JSON.stringify({plays:{calm:%d}}))" % SET)
    def shot(k): n[0] += 1; pg.screenshot(path=f".shots/{TAG}-{n[0]:02d}-{k}.png")
    seen = set()
    def look(k):
        if k in seen: return
        seen.add(k); time.sleep(.7); shot(k); x = pg.evaluate(LAYOUT)
        if x: log("LAYOUT", k, x); fails.append(k)
    pg.goto(BASE + f"?q=low&play=calm&lang={LANG}"); pg.wait_for_selector("#title"); time.sleep(.3); pg.click("#title .btn"); pg.wait_for_selector("#ask", timeout=20000)
    end = time.time() + 400; q = 0; last = None; tried = set(); held = False
    st = lambda: pg.evaluate("rumiWorld().phase")
    while time.time() < end and not pg.query_selector("#res"):
        dots = pg.evaluate("document.querySelectorAll('#dots i.on, #dots i.now').length"); q = pg.evaluate("[...document.querySelectorAll('#dots i')].findIndex(x=>x.className=='now')"); q = q if q >= 0 else q
        if q >= STOP: break
        if MODE == "leave" and q == 1 and pg.query_selector(".calm-list"): pg.click("#leave"); pg.wait_for_selector("#goal", timeout=9000); time.sleep(1); left = pg.evaluate("document.querySelectorAll('[id^=calm]').length"); log("left, calm parts remaining:", left); left and fails.append("leftover"); break
        if pg.query_selector("#coach:not(.off) .more"):
            c = pg.inner_text("#coach span")
            if c != last: last = c; log("coach:", c); look(f"r{q}-coach{len(seen)}" if q == 0 else f"r{q}-coach")
            time.sleep(.45); pg.keyboard.press("Enter"); time.sleep(.3)
        elif pg.query_selector(".calm-clue"):
            look(f"r{q}-look")
            for i, k in enumerate(["face", "body", "before"]):
                if MODE == "keys": pg.keyboard.press(str(i + 1))
                else: pg.click(f'.calm-clue[data-k="{k}"]', force=True)
                time.sleep(.25)
            pg.wait_for_selector("#calm-go"); look(f"r{q}-facts")
        elif pg.query_selector("#calm-go"):
            look(f"r{q}-go{st()}")
            if MODE == "keys": pg.focus("#calm-go"); pg.keyboard.press("Enter")
            else: pg.click("#calm-go")
            time.sleep(.3)
        elif st() == "breathe" and pg.query_selector("#calm-hold"):
            look(f"r{q}-breathe")
            if MODE == "keys": pg.keyboard.down(" ")
            else: box = pg.query_selector("#calm-hold").bounding_box(); pg.mouse.move(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2); pg.mouse.down()
            time.sleep(2.2); "in" + str(q) not in seen and (seen.add("in" + str(q)), shot(f"r{q}-breathing")); time.sleep(2.2)
            if MODE == "keys": pg.keyboard.up(" ")
            else: pg.mouse.up()
            time.sleep(4.4)
        elif pg.query_selector(".calm-list"):
            step = st(); look(f"r{q}-{step}"); key = (q, step); want = 0
            if MODE == "bad" and key not in tried: tried.add(key); want = 1
            log("choose", step, q, want)
            if MODE == "keys": order = pg.eval_on_selector_all(".calm-list button", "e=>e.map(x=>+x.dataset.i)"); pg.keyboard.press(str(order.index(want) + 1))
            else: pg.click(f'.calm-list button[data-i="{want}"]')
            time.sleep(1.4)
            if want: look(f"r{q}-{step}-wrong")
            else: look(f"r{q}-{step}-right")
        else: time.sleep(.15)
    if pg.query_selector("#res"):
        time.sleep(1.2); shot("res"); x = pg.evaluate(LAYOUT); x and log("LAYOUT res", x); title = pg.inner_text("#res h2"); log("RESULT", title, "| lit rows:", pg.evaluate("document.querySelectorAll('#res li.lit').length")); log("calls", pg.evaluate("rumiWorld().calls"), "tris", pg.evaluate("rumiWorld().tris"))
        pg.click('#res [data-a="out"]'); pg.wait_for_selector("#goal", timeout=9000); time.sleep(1.5); log("saved", pg.evaluate("localStorage.getItem('rumi-world')"))
    log("layout problems:", fails or "none"); log("errors:", errs or "none"); b.close()
