"""Disegna le icone dell'app (serve Pillow). Uso: python strumenti/icone.py"""
from pathlib import Path
from PIL import Image, ImageDraw

N = 2048
FONDO, CHIARO, GIALLO, ROSSO = "#2f3fc4", "#ffffff", "#fbbf24", "#e5383b"


def disegna(scala, tondo):
    """Un uccellino sul posatoio. scala = quanto spazio occupa, tondo = angoli tagliati."""
    im = Image.new("RGBA", (N, N), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    # Sfumatura dal blu al viola, come l'orologio del display
    sopra, sotto = (0x25, 0x63, 0xEB), (0x3B, 0x1D, 0x8F)
    fascia = Image.new("RGB", (1, N))
    fascia.putdata([tuple(round(a + (b - a) * y / N) for a, b in zip(sopra, sotto)) for y in range(N)])
    maschera = Image.new("L", (N, N), 0 if tondo else 255)
    if tondo:
        ImageDraw.Draw(maschera).rounded_rectangle((0, 0, N - 1, N - 1), N * 0.22, fill=255)
    im.paste(fascia.resize((N, N)), (0, 0), maschera)
    d = ImageDraw.Draw(im)
    p = lambda x, y: (N / 2 + (x - 50) / 100 * N * scala, N / 2 + (y - 50) / 100 * N * scala)
    box = lambda x, y, r: (*p(x - r, y - r), *p(x + r, y + r))
    d.polygon([p(40, 60), p(4, 74), p(10, 84), p(46, 74)], fill=CHIARO)            # coda
    d.ellipse((*p(26, 36), *p(76, 78)), fill=CHIARO)                               # corpo
    d.ellipse(box(66, 32, 17), fill=CHIARO)                                        # testa
    d.chord(box(66, 32, 17), -75, 75, fill=ROSSO)                                  # maschera rossa
    d.polygon([p(81, 26), p(97, 33), p(81, 39)], fill=GIALLO)                      # becco
    d.ellipse(box(73, 28, 3.2), fill="#111827")                                        # occhio
    d.chord((*p(30, 40), *p(62, 70)), 0, 180, fill="#111827")                      # ala
    d.chord((*p(36, 46), *p(56, 64)), 0, 180, fill=GIALLO)                         # banda gialla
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
