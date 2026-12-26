# Web app della centralina

App installabile (PWA) per vedere da iPhone e Android lo stato di una centralina per allevamento di uccelli.
**Versione attuale: solo demo, con dati finti.** Non si collega ancora a niente.

HTML, CSS e JavaScript semplici: nessun framework, nessuna compilazione.

| File | Contenuto |
|---|---|
| `index.html`, `stile.css` | pagina e grafica |
| `app.js` | avvio, cambio di pagina, aggiornamento dell'app |
| `pagine.js`, `impostazioni.js`, `grafici.js` | le sette pagine, come sul display |
| `pezzi.js` | schede e righe usate da più pagine |
| `disegni.js` | icone, archi e altri pezzi grafici |
| `dati.js` | dai campi di `stato` ai testi da mostrare |
| `collegamento.js` | da dove arrivano i dati (per ora dalla demo) |
| `demo.js` | dati finti e casi da provare |
| `sw.js` | service worker: tiene sul telefono solo i file dell'app |
| `strumenti/` | icone e controlli prima di pubblicare (Python) |

## Provarla sul PC

```
python -m http.server 8090 --bind 127.0.0.1
```

Poi aprire `http://localhost:8090`.

## Pubblicare una versione nuova

1. Cambiare `VERSIONE` in `app.js` **e** in `sw.js`, uguali.
2. `python strumenti/controlla.py`
3. Commit e push. Chi ha già l'app vede "Aggiornamento disponibile".

Questo repository è pubblico: non mettere mai password, indirizzi, nomi di rete, coordinate o firmware.
