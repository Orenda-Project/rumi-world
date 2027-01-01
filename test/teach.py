"""Plays Teach Rumi. usage: teach.py W H TAG BASE [good|bad|repair] [en|ur] [quality] [stop-after-rounds] [set]"""
import json, os, subprocess, sys, time
from playwright.sync_api import sync_playwright
W, H, TAG, BASE = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3], sys.argv[4]
arg = lambda i, d: sys.argv[i] if len(sys.argv) > i else d
MODE, LANG, Q, STOP, SET = arg(5, "good"), arg(6, "en"), arg(7, "low"), int(arg(8, 9)), int(arg(9, 0))
# the winning picks are worked out from the game's own rules: a varied set of yes cards and the “not this” card that finishes it
NODE = """import {CONCEPTS,SETS,learn,sort,allRight} from './src/teach-rules.ts'
console.log(JSON.stringify(SETS.map(s=>s.map(id=>{const c=CONCEPTS.find(x=>x.id===id);for(let a=0;a<6;a++)for(let b=a+1;b<6;b++)for(let d=b+1;d<6;d++)for(let n=0;n<3;n++)
 if(allRight(sort(c,learn(c,[c.yes[a],c.yes[b],c.yes[d]],c.no[n]))))return {yes:[a,b,d],no:n}}))))"""
WIN = json.loads(subprocess.check_output(["bash", "-c", 'source ~/.nvm/nvm.sh; nvm use 22 >/dev/null; node --input-type=module-typescript -e "$0"', NODE]))[SET]
os.makedirs(".shots", exist_ok=True); t0 = time.time(); errs = set(); n = [0]; laid = set(); problems = []
def log(*a): print(f"{TAG} {time.time()-t0:5.1f}", *a, flush=True)
LAYOUT = """()=>{const vis=e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return r.width>0&&s.visibility!=='hidden'&&+s.opacity>.1};
 const out=[];for(const e of document.querySelectorAll('#ui button, #ask, #teach-panel, #coach, #say, #dots')){if(!vis(e))continue;const r=e.getBoundingClientRect(),name=e.id||e.textContent.trim().slice(0,24);
  if(r.left<-1||r.right>innerWidth+1||r.top<-1||r.bottom>innerHeight+1)out.push('off '+name+' '+[r.left,r.top,r.right,r.bottom].map(Math.round));
  if(e.tagName==='BUTTON'&&(r.width<43.5||r.height<43.5))out.push('small '+name+' '+Math.round(r.width)+'x'+Math.round(r.height));
  if(e.tagName==='BUTTON'&&(e.scrollWidth>e.clientWidth+7||e.scrollHeight>e.clientHeight+3))out.push('cut '+name)}
 const p=document.getElementById('teach-panel');if(p&&p.scrollHeight>p.clientHeight+2)out.push('panel scrolls '+(p.scrollHeight-p.clientHeight));
 const box=i=>{const e=document.getElementById(i);return e&&vis(e)?e.getBoundingClientRect():null};
 for(const[a,b]of[['teach-panel','ask'],['teach-panel','dots'],['teach-panel','leave'],['teach-panel','snd'],['ask','dots'],['ask','leave']]){const x=box(a),y=box(b);if(x&&y&&x.left<y.right-2&&y.left<x.right-2&&x.top<y.bottom-2&&y.top<x.bottom-2)out.push('overlap '+a+' / '+b)}
 return out}"""
with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-angle=gl", "--enable-gpu", "--ignore-gpu-blocklist"]); pg = b.new_page(viewport={"width": W, "height": H})
    pg.on("console", lambda m: m.type == "error" and errs.add(m.text[:300])); pg.on("pageerror", lambda e: errs.add("PAGE " + str(e)[:400]))
    def shot(k): n[0] += 1; pg.screenshot(path=f".shots/{TAG}-{n[0]:02d}-{k}.png")
    once = set()
    def snap(k):
        x = pg.evaluate(LAYOUT)
        for i in x:
            if i not in laid: laid.add(i); problems.append(i); log("LAYOUT", k, i)
        if k not in once: once.add(k); shot(k)
    st = lambda: pg.evaluate("rumiWorld()"); key = lambda k: pg.click(f'#teach-panel button[data-k="{k}"]')
    pg.goto(BASE + f"?q={Q}&play=teach&lang={LANG}")
    if SET: pg.evaluate("s=>localStorage.setItem('rumi-world',JSON.stringify({lit:{},plays:{teach:s}}))", SET); pg.reload()
    pg.wait_for_selector("#title"); time.sleep(.3); pg.click("#title .btn"); pg.wait_for_selector("#ask", timeout=30000); log("in", st()["place"])
    end = time.time() + 420; last = None; rnd = 0; tries = {}
    while time.time() < end and not pg.query_selector("#res"):
        s = st(); now = pg.evaluate("[...document.querySelectorAll('#dots i')].findIndex(i=>i.className==='now')")
        if now >= 0: rnd = now
        if rnd >= STOP: break
        if pg.query_selector("#coach:not(.off) .more"):
            c = pg.inner_text("#coach span")
            if c != last: last = c; log("coach:", c); snap(f"r{rnd}-tip")
            pg.keyboard.press("Enter"); time.sleep(.45); continue
        if s["phase"] != "pick": time.sleep(.15); continue
        time.sleep(.3); q = lambda sel: pg.query_selector("#teach-panel " + sel)
        t = tries.setdefault(rnd, 0); win = WIN[rnd]
        if q('[data-k="test"]'): snap(f"r{rnd}-rule"); key("test"); time.sleep(1.4); snap(f"r{rnd}-testing")
        elif q('[data-k="on"]') or q('[data-k="fix"]'):
            snap(f"r{rnd}-result{t}"); bad = pg.query_selector_all('#teach-panel .card.bad'); log("round", rnd, "try", t, "wrong cards", len(bad))
            if q('button.card.bad'): pg.click('#teach-panel button.card.bad >> nth=0'); time.sleep(.5); log("why:", pg.inner_text("#teach-panel .why")); snap(f"r{rnd}-why{t}")
            if q('[data-k="fix"]'): key("fix"); tries[rnd] = t + 1
            else: key("on")
        elif MODE == "repair" and t == 1 and q('h3') and not q('[data-k="go"]') and pg.query_selector_all('#teach-panel .card.not') and len(pg.query_selector_all('#teach-panel .card')) == 4:
            snap(f"r{rnd}-swapout"); key(3)  # take out the “not this” card
        elif t == 1 and q('.acts [data-k="back"]') and not q('[data-k="go"]'):
            snap(f"r{rnd}-swapin"); key(0)
        elif t == 1 and len(pg.query_selector_all('#teach-panel .card')) == 4 and not q('[data-k="go"]'):
            snap(f"r{rnd}-swapout"); key(1)
        else:
            snap(f"r{rnd}-pick{'no' if q('[data-k=go]') else 'yes'}")
            picks = [0, 1, 2] if MODE != "good" else win["yes"]; no = (0 if MODE == "bad" else win["no"])
            if q('[data-k="go"]'): key(no); time.sleep(.2); snap(f"r{rnd}-ready"); key("go")
            else:
                for i in picks: key(i); time.sleep(.25)
        time.sleep(.3)
    log("draw calls", st().get("calls"), "tris", st().get("tris"))
    if pg.query_selector("#res"):
        time.sleep(1); snap("res"); log("RESULT", pg.inner_text("#res h2")); pg.click('#res [data-a="out"]'); pg.wait_for_selector("#goal", timeout=9000); time.sleep(2); log("back", pg.inner_text("#goal"), pg.evaluate("localStorage.getItem('rumi-world')"))
    log("layout:", problems or "ok"); log("errors:", errs or "none"); b.close()
