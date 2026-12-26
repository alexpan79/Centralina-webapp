"""Controlli prima di pubblicare. Uso: python strumenti/controlla.py"""
import re
import sys
from pathlib import Path

R = Path(__file__).resolve().parent.parent
leggi = lambda f: (R / f).read_text(encoding="utf-8")
guai = []

v = {f: re.search(r"VERSIONE = '([\d.]+)'", leggi(f)).group(1) for f in ("app.js", "sw.js")}
if len(set(v.values())) != 1:
    guai.append(f"versioni diverse: {v}")

elenco = set(re.findall(r"'([^']+)'", re.search(r"FILE = \[(.*?)\]", leggi("sw.js"), re.S).group(1))) - {"./"}
veri = {p.relative_to(R).as_posix() for m in ("*.html", "*.css", "*.js", "*.webmanifest", "icone/*.png") for p in R.glob(m)} - {"sw.js"}
if elenco != veri:
    guai.append(f"elenco di sw.js diverso dai file: {sorted(elenco ^ veri)}")

for f in sorted(veri | {"sw.js"}):
    if not f.endswith(".png"):
        t = leggi(f)
        if re.search(r"""(src|href)=["']/|from ['"]/""", t):
            guai.append(f"{f}: percorso assoluto (su GitHub Pages non funziona)")
        if re.search(r"innerHTML|insertAdjacentHTML|document\.write", t):
            guai.append(f"{f}: testo inserito come HTML")

print("\n".join(guai) or f"Tutto a posto, versione {v['app.js']}")
sys.exit(bool(guai))
