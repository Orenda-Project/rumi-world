"""List English sentences the source shows to the player that have no Urdu twin yet. usage: strings.py file.ts ..."""
import re, sys, json, subprocess
UR = subprocess.run(["node", "-e", "import('./src/ur/index.ts').then(m=>console.log(JSON.stringify(Object.keys(m.UR))))"], capture_output=True, text=True); keys = set(json.loads(UR.stdout)); seen = set()
for f in sys.argv[1:]:
    for m in re.finditer(r"'((?:[^'\\\n]|\\.)*)'", open(f).read()):
        s = m.group(1).replace("\\'", "'")
        if s in keys or s in seen or not re.search(r"[A-Z][a-z’]+|[a-z]+ [a-z]+ ", s) or re.search(r"[;{}<>=]|^\.|^#|\$|gl_|KeyA", s.replace("{n}", "").replace("{all}", "").replace("{name}", "").replace("{a}", "").replace("{b}", "").replace("{c}", "")): continue
        seen.add(s); print(f"{f[4:-3]}\t{s}")
