"""Controlli prima di pubblicare. Uso: python strumenti/controlla.py"""
import hashlib
import re
import sys
from pathlib import Path

import regole_script

R = Path(__file__).resolve().parent.parent
leggi = lambda f: (R / f).read_text(encoding="utf-8")
guai = []
MQTT = "a40456086c1ad93776f19e18585188e3bf2e8b2ab66ab48cf046c711e163638e"   # mqtt.esm.js di MQTT.js 5.18.1, copiato senza modifiche

v = {f: re.search(r"VERSIONE = '([\d.]+)'", leggi(f)).group(1) for f in ("app.js", "sw.js")}
if len(set(v.values())) != 1:
    guai.append(f"versioni diverse: {v}")

elenco = set(re.findall(r"'([^']+)'", re.search(r"FILE = \[(.*?)\]", leggi("sw.js"), re.S).group(1))) - {"./"}
veri = {p.relative_to(R).as_posix() for m in ("*.html", "*.css", "*.js", "*.webmanifest", "icone/*.png") for p in R.glob(m)} - {"sw.js"}
if elenco != veri:
    guai.append(f"elenco di sw.js diverso dai file: {sorted(elenco ^ veri)}")

for f in sorted(veri | {"sw.js"}):
    if f == "mqtt.esm.js":
        if hashlib.sha256((R / f).read_bytes()).hexdigest() != MQTT:
            guai.append("mqtt.esm.js diverso dalla versione prevista")
    elif not f.endswith(".png"):
        t = leggi(f)
        if re.search(r"""(src|href)=["']/|from ['"]/""", t):
            guai.append(f"{f}: percorso assoluto (su GitHub Pages non funziona)")
        if re.search(r"innerHTML|insertAdjacentHTML|document\.write", t):
            guai.append(f"{f}: testo inserito come HTML")

if regole_script.codice() != leggi("apps-script/Codice.gs"):
    guai.append("Codice.gs non ha le regole di registro.js: python strumenti/regole_script.py")
for p in [*R.glob("*.*"), *R.glob("apps-script/*"), *R.glob("strumenti/*.*")]:   # il repository è pubblico
    if p.suffix in (".js", ".mjs", ".html", ".md", ".gs", ".json", ".py") and re.search(r"macros/s/[\w-]{20}|spreadsheets/d/[\w-]{20}", p.read_text(encoding="utf-8")):
        guai.append(f"{p.name}: contiene l'indirizzo dello script o del foglio")

print("\n".join(guai) or f"Tutto a posto, versione {v['app.js']}")
sys.exit(bool(guai))
