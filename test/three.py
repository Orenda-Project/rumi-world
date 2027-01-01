"""Plays Three Classes, One Room. usage: three.py W H TAG BASE [good|bad] [en|ur] [rounds] [quality]"""
import sys, time
from playwright.sync_api import sync_playwright
W, H, TAG, BASE = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3], sys.argv[4]
arg = lambda i, d: sys.argv[i] if len(sys.argv) > i else d
MODE, LANG, ROUNDS, Q = arg(5, "good"), arg(6, "en"), int(arg(7, "4")), arg(8, "low")
REACT = 4.0  # the player is slow on purpose
t0 = time.time(); errs = set(); n = [0]; found = []
def log(*a): print(f"{TAG} {time.time()-t0:5.1f}", *a, flush=True)
CHECK = """() => { const out = [], vis = e => { const s = getComputedStyle(e), r = e.getBoundingClientRect(); return s.visibility !== 'hidden' && s.display !== 'none' && r.width > 0 }
  for (const e of document.querySelectorAll('#ui button, #ask, #dots, #three-time, #three-hint, #three-tray, #coach:not(.off), #say')) { if (!vis(e)) continue; const r = e.getBoundingClientRect(), id = e.id || e.textContent.trim().slice(0, 24)
    if (r.left < -.5 || r.right > innerWidth + .5 || r.top < -.5 || r.bottom > innerHeight + .5) out.push('off ' + id)
    if (e.tagName === 'BUTTON' && (r.width < 43.5 || r.height < 43.5)) out.push(`small ${id} ${Math.round(r.width)}x${Math.round(r.height)}`)
    if (e.scrollWidth > e.clientWidth + 1 && e.tagName !== 'DIV') out.push('cut ' + id)
    for (const c of e.querySelectorAll('span, small, b')) if (vis(c) && c.scrollWidth > c.clientWidth + 1 && c.clientWidth) out.push('cut ' + id + ' / ' + c.textContent) }
  const boxes = [...document.querySelectorAll('.three-g, #ask:not(.off), #dots, #leave, #snd, #three-time, #three-hint, #three-tray, #coach:not(.off), #say')].filter(vis)
  for (let i = 0; i < boxes.length; i++) for (let j = i + 1; j < boxes.length; j++) { const a = boxes[i].getBoundingClientRect(), b = boxes[j].getBoundingClientRect(), x = Math.min(a.right, b.right) - Math.max(a.left, b.left), y = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top); const name = e => e.id
    if (x > 4 && y > 4 && !(boxes[i].id === 'three-tray' || boxes[j].id === 'three-tray')) out.push(`overlap ${name(boxes[i])} ${name(boxes[j])} ${Math.round(x)}x${Math.round(y)}`) }
  return out }"""
with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-angle=gl", "--enable-gpu", "--ignore-gpu-blocklist"]); pg = b.new_page(viewport={"width": W, "height": H}, has_touch=W < 900)
    pg.on("console", lambda m: m.type == "error" and errs.add(m.text[:300])); pg.on("pageerror", lambda e: errs.add("PAGE " + str(e)[:400]))
    def shot(k): n[0] += 1; pg.screenshot(path=f".shots/{TAG}-{n[0]:02d}{k}.png")
    seen = set()
    def layout(k):
        for x in pg.evaluate(CHECK):
            key = x.split(' ')[0] + x.split(' ')[1] + (x.split(' ')[2] if x.startswith('overlap') else '')
            if key not in seen: seen.add(key); found.append(x); log("LAYOUT", k, x)
    pg.goto(BASE + f"?q={Q}&play=three&lang={LANG}"); pg.wait_for_selector("#title"); time.sleep(.3); pg.click("#title .btn"); pg.wait_for_selector("#ask", timeout=20000); time.sleep(1); log("in")
    data = lambda: pg.evaluate("""() => { const t = document.getElementById('three-time'); return { t: t ? +t.dataset.t : -1, away: t?.dataset.away === 'true', visit: t ? +t.dataset.visit : -1, g: [...document.querySelectorAll('.three-g')].map(e => ({ card: e.dataset.card, left: +e.dataset.left, learn: +e.dataset.learn, cap: +e.dataset.cap, idle: +e.dataset.idle })) } }""")
    def give(i, card, look=False):
        pg.click(f"#three-g{i}", timeout=3000); pg.wait_for_selector("#three-tray", timeout=5000)
        if look: time.sleep(.4); shot(f"tray{rnd}"); layout("tray")
        pg.click(f'#three-tray [data-c="{card}"]', timeout=3000)
    def choose(s):
        G = s["g"]
        if s["away"]: return None
        rem = lambda i: 0 if G[i]["card"] == "none" else G[i]["left"]
        done = lambda i: G[i]["learn"] >= .999
        if s["visit"] >= 0 and s["visit"] - 9 < s["t"] < s["visit"]:
            o = sorted([i for i in range(3) if G[i]["card"] != "pairs" or G[i]["left"] < 14], key=rem)
            if o: return o[0], "pairs"
        u = sorted([i for i in range(3) if rem(i) <= 5], key=rem)
        if u:
            i = u[0]
            if G[i]["cap"] < .6 and G[i]["learn"] >= G[i]["cap"] - .05: return i, "watch"
            return i, "alone" if i == 2 and done(i) else "pairs"
        w = next((i for i in range(3) if G[i]["card"] == "watch"), None)
        if w is not None and G[w]["cap"] < .99: return None
        gap = lambda i: 0 if done(i) else (1 - G[i]["cap"]) * 2 + (1 - G[i]["learn"])
        best = max(range(3), key=gap)
        return None if w == best else (best, "watch")
    end = time.time() + 520; rnd = -1; last = None; nxt = 0; shots = set(); started = False; keys_used = False
    while time.time() < end and not pg.query_selector("#res"):
        if pg.query_selector("#coach:not(.off) .more"):
            c = pg.inner_text("#coach span")
            if c != last: last = c; log("coach:", c); layout("coach"); (rnd < 1) and shot("tip")
            pg.keyboard.press("Enter"); time.sleep(.5); continue
        s = data()
        if s["t"] < 0 or not s["g"]: time.sleep(.15); continue
        if s["t"] == 0 and not started:
            rnd += 1
            if rnd >= ROUNDS: break
            started = True; nxt = time.time(); time.sleep(.6); shot(f"start{rnd}"); layout(f"start{rnd}")
        if s["t"] > 0: started = False
        coach = pg.query_selector("#coach:not(.off)")
        if coach: time.sleep(.2); continue
        for mark in (6, 14, 27, 36, 52):
            if s["t"] >= mark and (rnd, mark) not in shots and not pg.query_selector("#three-tray"): shots.add((rnd, mark)); shot(f"r{rnd}t{mark}"); layout(f"r{rnd}t{mark}"); log("r", rnd, "t", s["t"], [(g["card"], g["learn"], g["idle"]) for g in s["g"]])
        if time.time() >= nxt:
            if MODE == "bad":
                if rnd % 2 == 0: a = (0, "watch") if s["g"][0]["card"] != "watch" else None
                else: a = next(((i, "copy") for i in range(3) if s["g"][i]["card"] in ("none", "ready")), None)
                nxt = time.time() + 1.0
            else: a = choose(s); nxt = time.time() + REACT
            if a:
                try:
                    if rnd == 1 and not keys_used:  # keyboard only, once
                        keys_used = True; pg.keyboard.press(str(a[0] + 1)); pg.wait_for_selector("#three-tray", timeout=4000); pg.keyboard.press(str(["watch", "pairs", "alone", "help", "copy"].index(a[1]) + 1)); log("keys", a, "tray closed:", not pg.query_selector("#three-tray"))
                    else: give(a[0], a[1], look=(rnd, "tray") not in shots); shots.add((rnd, "tray"))
                except Exception as e: log("could not give", a, str(e)[:80])
        time.sleep(.15)
    if pg.query_selector("#res"):
        time.sleep(1); shot("res"); layout("res"); log("RESULT", pg.inner_text("#res h2")); log("ROWS", pg.inner_text("#res .rows").replace("\n", " | "))
        pg.click('#res [data-a="out"]'); pg.wait_for_selector("#goal", timeout=9000); time.sleep(2); log("back, saved:", pg.evaluate("localStorage.getItem('rumi-world')"), "left over:", pg.evaluate("document.querySelectorAll('[id^=three-]').length"))
    else:  # leave in the middle of the room
        if pg.query_selector("#leave"): pg.click("#leave"); pg.wait_for_selector("#goal", timeout=9000); time.sleep(1); log("left, left over:", pg.evaluate("document.querySelectorAll('[id^=three-]').length"))
    log("layout:", found or "clean"); log("errors:", errs or "none"); b.close()
