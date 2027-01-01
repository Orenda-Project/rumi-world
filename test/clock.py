"""A held wait must count in real seconds, even when frames are slow. usage: clock.py BASE"""
import sys, time
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-angle=gl", "--enable-gpu", "--ignore-gpu-blocklist"]); pg = b.new_page(viewport={"width": 412, "height": 915}); pg.goto(sys.argv[1] + "?q=low&play=quiet"); pg.wait_for_selector("#title"); pg.click("#title .btn"); pg.wait_for_selector("#ask", timeout=20000); end = time.time() + 45
    while time.time() < end and pg.evaluate("rumiWorld().phase") != "wait":
        s = pg.evaluate("rumiWorld()")
        if s["phase"] == "choose": pg.mouse.click(*s["hands"][0])
        elif pg.query_selector("#coach:not(.off) .more"): pg.keyboard.press("Enter")
        time.sleep(.2)
    r = pg.evaluate("""new Promise(res=>{const c=document.getElementById('c'),f=t=>c.dispatchEvent(new PointerEvent(t,{pointerId:1,clientX:200,clientY:800,bubbles:true}));c.setPointerCapture=()=>{};const w=()=>rumiWorld().waited;f('pointerdown');let n=0,t0=0,a=0,last=performance.now(),worst=0,log=[],t00=last,p0=rumiWorld().programs;const go=()=>{const t=performance.now();if(t-last>300)log.push([Math.round(t-t00),Math.round(t-last),rumiWorld().programs,rumiWorld().dpr]);worst=Math.max(worst,t-last);last=t;if(!t0){t0=t;a=w()}n++;t-t0>4000?res({real:(t-t0)/1000,game:w()-a,fps:n/(t-t0)*1000,worst_ms:worst,programs:rumiWorld().programs-p0,stalls:JSON.stringify(log)}):requestAnimationFrame(go)};requestAnimationFrame(go)})""")
    print({k: round(v, 2) if k != 'stalls' else v for k, v in r.items()}, "OK" if abs(r["real"] - r["game"]) < .35 else "FAIL"); b.close()
