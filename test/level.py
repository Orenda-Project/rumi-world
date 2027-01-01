"""Plays Right Level Camp. usage: level.py W H TAG BASE [good|bad] [en|ur] [quality] [stop-after-rounds]"""
import os, sys, time
from playwright.sync_api import sync_playwright
W, H, TAG, BASE = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3], sys.argv[4]
arg = lambda i, d: sys.argv[i] if len(sys.argv) > i else d
MODE, LANG, Q, STOP = arg(5, "good"), arg(6, "en"), arg(7, "low"), int(arg(8, 9))
RIGHT_JOB = [2, 1, 0, 2]  # where the right job sits for each tent (see level-rules.ts)
os.makedirs(".shots", exist_ok=True); t0 = time.time(); errs = set(); n = [0]; laid = set(); problems = []
def log(*a): print(f"{TAG} {time.time()-t0:5.1f}", *a, flush=True)
LAYOUT = """()=>{const vis=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>0&&s.visibility!=='hidden'&&+s.opacity>.1};
 const out=[];for(const e of document.querySelectorAll('#ui button, #ask, #level-panel, #level-card, #coach, #say, #dots')){if(!vis(e))continue;const r=e.getBoundingClientRect(),name=e.id||e.textContent.trim().slice(0,24);
  if(r.left<-1||r.right>innerWidth+1||r.top<-1||r.bottom>innerHeight+1)out.push('off '+name+' '+[r.left,r.top,r.right,r.bottom].map(Math.round));
  if(e.tagName==='BUTTON'&&(r.width<43.5||r.height<43.5))out.push('small '+name+' '+Math.round(r.width)+'x'+Math.round(r.height));
  if(e.tagName==='BUTTON'&&(e.scrollWidth>e.clientWidth+2||e.scrollHeight>e.clientHeight+3)&&!e.querySelector('.mark'))out.push('cut '+name)}
 const box=i=>{const e=document.getElementById(i);return e&&vis(e)?e.getBoundingClientRect():null};
 for(const[a,b]of[['level-card','level-panel'],['level-card','ask'],['level-card','coach'],['ask','dots'],['ask','leave'],['level-panel','ask']]){const x=box(a),y=box(b);if(x&&y&&x.left<y.right-2&&y.left<x.right-2&&x.top<y.bottom-2&&y.top<x.bottom-2)out.push('overlap '+a+' / '+b)}
 return out}"""
with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-angle=gl", "--enable-gpu", "--ignore-gpu-blocklist"]); pg = b.new_page(viewport={"width": W, "height": H})
    pg.on("console", lambda m: m.type == "error" and errs.add(m.text[:300])); pg.on("pageerror", lambda e: errs.add("PAGE " + str(e)[:400]))
    def shot(k): n[0] += 1; pg.screenshot(path=f".shots/{TAG}-{n[0]:02d}-{k}.png")
    def layout(k):
        x = pg.evaluate(LAYOUT)
        for i in x:
            if i not in laid: laid.add(i); problems.append(i); log("LAYOUT", k, i)
    st = lambda: pg.evaluate("rumiWorld()")
    pg.goto(BASE + f"?q={Q}&play=level&lang={LANG}"); pg.wait_for_selector("#title"); time.sleep(.3); pg.click("#title .btn"); pg.wait_for_selector("#ask", timeout=30000); log("in", st()["place"])
    end = time.time() + 420; last = None; seen = set(); child = None; tried = False; rnd = 0; once = set()
    def snap(k):
        if k not in once: once.add(k); shot(k)
    while time.time() < end and not pg.query_selector("#res"):
        s = st(); rnd = pg.evaluate("[...document.querySelectorAll('#dots i.on')].length") ; now = pg.evaluate("[...document.querySelectorAll('#dots i')].findIndex(i=>i.className==='now')")
        if now >= 0: rnd = now
        if rnd >= STOP: break
        if pg.query_selector("#coach:not(.off) .more"):
            c = pg.inner_text("#coach span")
            if c != last: last = c; log("coach:", c); layout("coach"); snap(f"r{rnd}-tip") if MODE == "good" else shot(f"r{rnd}-tip")
            pg.keyboard.press("Enter"); time.sleep(.45); continue
        if s["phase"] != "pick": time.sleep(.15); continue
        time.sleep(.25)
        if pg.query_selector("#level-panel .jobs"):
            snap(f"r{rnd}-jobs"); layout("jobs"); title = pg.inner_text("#ask")
            seen.add(title); tent = len(seen) - 1; left = pg.query_selector_all("#level-panel .jobs button")
            keys = [e.get_attribute("data-k") for e in left]  # data-k counts within what is still offered
            want = RIGHT_JOB[tent]
            if MODE == "bad" and len(left) == 3: pick = 0 if want != 0 else 1
            else:
                if MODE == "bad": want -= 1 if want > (0 if want != 0 else 1) else 0
                pick = keys.index(str(want))
            left[pick].click(); time.sleep(.9); snap(f"r{rnd}-jobdone"); continue
        if not pg.query_selector("#level-panel .cards"): time.sleep(.15); continue
        who = pg.inner_text("#ask")
        if who != child: child = who; tried = False
        snap(f"r{rnd}-first"); layout("choose")
        marks = {int(e.get_attribute("data-k")[1]): "ok" in (e.get_attribute("class") or "") for e in pg.query_selector_all("#level-panel .cards button.ok, #level-panel .cards button.no")}
        card = lambda i: pg.click(f'#level-panel [data-k="c{i}"]')
        send = lambda i: pg.click(f'#level-panel [data-k="t{i}"]')
        if MODE == "bad" and not tried: tried = True; send(3 if rnd != 1 else 0); log("bad send", who); time.sleep(2.6); shot(f"r{rnd}-wrong"); continue
        level = next((l for l in range(3, -1, -1) if marks.get(l) is True and (l == 3 or marks.get(l + 1) is False)), None)
        if level is not None:
            snap(f"r{rnd}-proven"); layout("proven"); send(level); log("send", who, level); time.sleep(1.2); snap(f"r{rnd}-sent"); continue
        nxt = 2
        if marks: 
            lowest_fail = min((i for i, ok in marks.items() if not ok), default=None); highest_ok = max((i for i, ok in marks.items() if ok), default=None)
            nxt = highest_ok + 1 if highest_ok is not None else lowest_fail - 1
        card(nxt); time.sleep(.75); snap(f"r{rnd}-reading"); 
        pg.wait_for_function("rumiWorld().phase==='pick'", timeout=20000); time.sleep(.4); k = f"r{rnd}-read{'ok' if 'ok' in pg.get_attribute('#level-card header b', 'class') else 'no'}{nxt}"; snap(k); layout(k)
    log("draw calls", st().get("calls"), "tris", st().get("tris"))
    if pg.query_selector("#res"):
        time.sleep(1); shot("res"); layout("res"); log("RESULT", pg.inner_text("#res h2")); pg.click('#res [data-a="out"]'); pg.wait_for_selector("#goal", timeout=9000); time.sleep(2); log("back", pg.inner_text("#goal"), pg.evaluate("localStorage.getItem('rumi-world')"))
    log("layout:", problems or "ok"); log("errors:", errs or "none"); b.close()
