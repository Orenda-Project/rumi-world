"""Plays 40 Minutes. usage: forty.py W H TAG BASE [good|bad] [en|ur] [rounds] [quality] [set]"""
import sys, time, json
from playwright.sync_api import sync_playwright
W, H, TAG, BASE = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3], sys.argv[4]
arg = lambda i, d: sys.argv[i] if len(sys.argv) > i else d
MODE, LANG, ROUNDS, Q, SET = arg(5, "good"), arg(6, "en"), int(arg(7, "4")), arg(8, "low"), int(arg(9, "0"))
GOOD = {"new": "recall tell show together check close", "lunch": "recall show together tell check close", "books": "recall show together pairs check close", "badly": "recall show together alone check close"}
BAD = {"new": "long together check close", "lunch": "recall long together check", "books": "recall show together alone check close", "badly": "recall tell alone"}
t0 = time.time(); errs = set(); n = [0]; found = []
def log(*a): print(f"{TAG} {time.time()-t0:5.1f}", *a, flush=True)
CHECK = """() => { const out = [], vis = e => { const s = getComputedStyle(e), r = e.getBoundingClientRect(); return s.visibility !== 'hidden' && s.display !== 'none' && r.width > 0 }
  const sel = '#ui button, #ask:not(.off), #dots, #coach:not(.off), #forty-build, #forty-live, #forty-stop'
  for (const e of document.querySelectorAll(sel)) { if (!vis(e)) continue; const r = e.getBoundingClientRect(), id = e.id || e.textContent.trim().slice(0, 24)
    if (r.left < -.5 || r.right > innerWidth + .5 || r.top < -.5 || r.bottom > innerHeight + .5) out.push('off ' + id)
    if (e.tagName === 'BUTTON' && (r.width < 43.5 || r.height < 43.5)) out.push(`small ${id} ${Math.round(r.width)}x${Math.round(r.height)}`)
    if (e.tagName === 'BUTTON' && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 2)) out.push('cut ' + id) }
  for (const c of document.querySelectorAll('.forty-strip > *, .forty-strip span, .forty-cards span, .forty-meters div, .forty-meters b, .forty-head b')) { if (!vis(c) || !c.clientWidth) continue; const r = c.getBoundingClientRect(), p = c.parentElement.getBoundingClientRect(); if (c.scrollWidth > c.clientWidth + 1 || r.width > p.width + 1) out.push('cut text ' + c.textContent) }
  const boxes = [...document.querySelectorAll('#ask:not(.off), #dots, #leave, #snd, #coach:not(.off), #forty-build, #forty-live, #forty-stop')].filter(vis)
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) { const a = boxes[i].getBoundingClientRect(), b = boxes[j].getBoundingClientRect(), x = Math.min(a.right, b.right) - Math.max(a.left, b.left), y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)
    const cover = [boxes[i].id, boxes[j].id]; if (x > 4 && y > 4 && !(cover.includes('coach') && cover.some(c => c.startsWith('forty-')))) out.push(`overlap ${cover.join(' ')} ${Math.round(x)}x${Math.round(y)}`) }
  return out }"""
with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-angle=gl", "--enable-gpu", "--ignore-gpu-blocklist"]); pg = b.new_page(viewport={"width": W, "height": H}, has_touch=W < 900)
    pg.on("console", lambda m: m.type == "error" and errs.add(m.text[:300])); pg.on("pageerror", lambda e: errs.add("PAGE " + str(e)[:400]))
    def shot(k): n[0] += 1; pg.screenshot(path=f".shots/{TAG}-{n[0]:02d}{k}.png")
    seen = set()
    def layout(k):
        for x in pg.evaluate(CHECK):
            key = " ".join(x.split(' ')[:3])
            if key not in seen: seen.add(key); found.append(x); log("LAYOUT", k, x)
    pg.goto(BASE + f"?q={Q}&play=forty&lang={LANG}")
    if SET: pg.evaluate("s => localStorage.setItem('rumi-world', JSON.stringify({plays: {forty: s}, lit: {}}))", SET); pg.reload()
    pg.wait_for_selector("#title"); time.sleep(.3); pg.click("#title .btn"); pg.wait_for_selector("#ask", timeout=20000); time.sleep(1); log("in")
    end = time.time() + 400; rnd = 0; tries = 0; last = None; stops = set()
    while time.time() < end and not pg.query_selector("#res"):
        if pg.query_selector("#coach:not(.off) .more"):
            c = pg.inner_text("#coach span")
            if c != last: last = c; log("coach:", c); time.sleep(.5); layout("coach"); (rnd < 1 or (rnd == 1 and tries == 0)) and shot("tip")
            pg.keyboard.press("Enter"); time.sleep(.55); continue
        if pg.query_selector("#forty-stop"):
            t = pg.evaluate("document.getElementById('forty-stop')?.textContent")
            if not t: continue
            if t not in stops: stops.add(t); log("STOP:", t); time.sleep(.5); shot(f"stop{rnd}"); layout("stop")
            time.sleep(.3); continue
        if pg.query_selector("#forty-build"):
            cond = pg.get_attribute("#forty-build", "data-cond"); tries += 1
            if cond != last:
                if tries > 2 or (tries == 2 and getattr(layout, "cond", None) != cond): tries = 1
            if getattr(layout, "cond", None) != cond:
                if getattr(layout, "cond", None) is not None: rnd += 1
                layout.cond = cond; tries = 1
            if rnd >= ROUNDS: break
            time.sleep(.6); shot(f"empty{rnd}"); layout("empty")
            plan = (BAD if MODE == "bad" and (tries == 1 or rnd % 2) else GOOD)[cond].split()
            pg.click('#forty-build [data-a="clear"]') if pg.is_enabled('#forty-build [data-a="clear"]') else None
            if rnd == 1:  # keyboard only
                for c in plan: pg.keyboard.press(str((["recall","tell","long","show","together","alone","pairs","check","copy","close"].index(c) + 1) % 10)); time.sleep(.1)
            else:
                for c in plan: pg.click(f'#forty-build [data-add="{c}"]', timeout=5000); time.sleep(.1)
            if rnd == 0 and tries == 1:  # take one out and put it back
                k = pg.locator('#forty-build .forty-strip button').last; k.click(); pg.click(f'#forty-build [data-add="{plan[-1]}"]')
            time.sleep(.4); shot(f"plan{rnd}"); layout("plan"); log("plan", rnd, cond, plan)
            pg.keyboard.press("b") if rnd == 1 else pg.click('#forty-build [data-a="bell"]')
            for i in range(40):
                time.sleep(.25)
                if i == 22 and pg.query_selector("#forty-live") and not pg.query_selector("#forty-stop"): shot(f"run{rnd}"); layout("run")
                if pg.query_selector("#forty-stop"): break
            continue
        time.sleep(.2)
    if pg.query_selector("#res"):
        time.sleep(1); shot("res"); layout("res"); log("RESULT", pg.inner_text("#res h2")); log("ROWS", pg.inner_text("#res .rows").replace("\n", " | "))
        pg.click('#res [data-a="out"]'); pg.wait_for_selector("#goal", timeout=9000); time.sleep(2); log("back, saved:", pg.evaluate("localStorage.getItem('rumi-world')"), "left over:", pg.evaluate("document.querySelectorAll('[id^=forty-]').length"))
    else:
        pg.click("#leave"); pg.wait_for_selector("#goal", timeout=9000); time.sleep(1); log("left, left over:", pg.evaluate("document.querySelectorAll('[id^=forty-]').length"))
    log("layout:", found or "clean"); log("errors:", errs or "none"); b.close()
