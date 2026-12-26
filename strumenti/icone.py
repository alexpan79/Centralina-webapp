"""Disegna le icone dell'app (serve Pillow). Uso: python strumenti/icone.py"""
from pathlib import Path
from PIL import Image, ImageDraw

N = 2048
VERDE, CHIARO, GIALLO = "#2f6f4f", "#ffffff", "#fbbf24"


def disegna(scala, tondo):
    """Un uccellino sul posatoio. scala = quanto spazio occupa, tondo = angoli tagliati."""
    im = Image.new("RGBA", (N, N), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    if tondo:
        d.rounded_rectangle((0, 0, N - 1, N - 1), N * 0.22, fill=VERDE)
    else:
        d.rectangle((0, 0, N, N), fill=VERDE)
    p = lambda x, y: (N / 2 + (x - 50) / 100 * N * scala, N / 2 + (y - 50) / 100 * N * scala)
    box = lambda x, y, r: (*p(x - r, y - r), *p(x + r, y + r))
    d.polygon([p(40, 60), p(4, 74), p(10, 84), p(46, 74)], fill=CHIARO)            # coda
    d.ellipse((*p(26, 36), *p(76, 78)), fill=CHIARO)                               # corpo
    d.ellipse(box(66, 32, 17), fill=CHIARO)                                        # testa
    d.polygon([p(81, 26), p(97, 33), p(81, 39)], fill=GIALLO)                      # becco
    d.ellipse(box(70, 29, 3.2), fill=VERDE)                                        # occhio
    d.chord((*p(30, 40), *p(62, 70)), 0, 180, fill=VERDE)                          # ala
    d.rounded_rectangle((*p(8, 84), *p(92, 90)), N * scala * 0.03, fill=GIALLO)    # posatoio
    for x in (47, 57):
        d.rectangle((*p(x, 76), *p(x + 3, 85)), fill=GIALLO)                       # zampe
    return im


dove = Path(__file__).resolve().parent.parent / "icone"
normale, piena = disegna(0.78, True), disegna(0.56, False)
apple = disegna(0.74, False)
for im, nome, lato in ((normale, "icona-192", 192), (normale, "icona-512", 512),
                       (piena, "icona-maschera-512", 512), (apple, "apple-touch-icon", 180)):
    im = im.resize((lato, lato), Image.LANCZOS)
    if nome.startswith(("apple", "icona-maschera")):
        im = im.convert("RGB")
    im.save(dove / f"{nome}.png", optimize=True)
