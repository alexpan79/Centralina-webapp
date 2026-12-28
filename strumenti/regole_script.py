"""Copia le regole di registro.js dentro apps-script/Codice.gs, che non può usare i moduli.
Uso: python strumenti/regole_script.py"""
import re
from pathlib import Path

R = Path(__file__).resolve().parent.parent
SEGNO = "// ================ REGOLE copiate da registro.js: non modificarle qui ================\n"


def codice():
    """Il testo che Codice.gs deve avere."""
    t = (R / "registro.js").read_text(encoding="utf-8")
    t, n = re.subn(r"^export const oggi = .*$", "const oggi = () => Utilities.formatDate(new Date(), 'Europe/Rome', 'yyyy-MM-dd');", t, flags=re.M)
    assert n == 1, "in registro.js non trovo più 'oggi'"
    nomi = re.findall(r"^export (?:const|function) (\w+)", t, flags=re.M)
    t = re.sub(r"^export ", "", t, flags=re.M)
    assert not re.search(r"^import |structuredClone|Intl\.|\.at\(", t, flags=re.M), "registro.js usa qualcosa che Apps Script non ha"
    prima = (R / "apps-script/Codice.gs").read_text(encoding="utf-8").split(SEGNO)[0]
    return prima + SEGNO + "\nconst Regole = (() => {\n" + t + "\nreturn { oggi, " + ", ".join(nomi) + " };\n})();\n"


if __name__ == "__main__":
    (R / "apps-script/Codice.gs").write_text(codice(), encoding="utf-8", newline="\n")
    print("Regole copiate in apps-script/Codice.gs")
