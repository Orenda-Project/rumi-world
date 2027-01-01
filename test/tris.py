import time
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(args=["--use-angle=gl", "--enable-gpu", "--ignore-gpu-blocklist"]); pg = b.new_page(viewport={"width": 412, "height": 915})
    pg.goto("http://localhost:5310/?q=low"); pg.click("#title .btn"); pg.wait_for_selector("#goal", timeout=20000); time.sleep(.5)
    for r in pg.evaluate("""(()=>{const o=[];dev.scene.traverse(m=>{if(!m.isMesh)return;let v=m.visible;m.traverseAncestors(a=>v=v&&a.visible);const g=m.geometry,t=(g.index?Math.min(g.index.count,g.drawRange.count):g.attributes.position.count)/3*(m.isInstancedMesh?m.count:1);if(v)o.push([Math.round(t),m.type||'',m.isInstancedMesh?m.count:1,m.castShadow])});o.sort((a,b)=>b[0]-a[0]);return o.slice(0,16)})()"""): print(r)
    b.close()
