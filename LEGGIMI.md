# Web app della centralina

App installabile (PWA) per vedere da iPhone e Android lo stato di una centralina per allevamento di uccelli.
Legge i dati da un server MQTT, con un collegamento cifrato (`wss`). Si possono mandare
solo i comandi permessi dalla centralina, se lì è acceso "Comandi da remoto".
C'è anche una demo con dati finti.

HTML, CSS e JavaScript semplici: nessun framework, nessuna compilazione.

| File | Contenuto |
|---|---|
| `index.html`, `stile.css` | pagina e grafica |
| `app.js` | avvio, cambio di pagina, aggiornamento dell'app |
| `pagine.js`, `impostazioni.js`, `grafici.js` | le sette pagine, come sul display |
| `pezzi.js` | schede e righe usate da più pagine |
| `disegni.js` | icone, archi e altri pezzi grafici |
| `dati.js` | dai campi di `stato` ai testi da mostrare |
| `collegamento.js` | collegamento al server MQTT, dati di accesso, scelta della demo |
| `mqtt.esm.js` | libreria MQTT.js 5.18.1, copiata senza modifiche (`LICENZA-MQTT.md`) |
| `demo.js` | dati finti e casi da provare |
| `sw.js` | service worker: tiene sul telefono solo i file dell'app |
| `allevamento.html`, `.css`, `.js` | pagina Allevamento: gabbie, soggetti, coppie |
| `registro.js` | regole del registro, senza grafica (prove: `node strumenti/prova_registro.mjs`) |
| `foglio.js` | collegamento fra la pagina Allevamento e il foglio Google, copia sul telefono, esportazione |
| `allevamento-demo.js` | dati finti del registro |
| `apps-script/` | script del foglio Google del registro e guida per installarlo (`INSTALLAZIONE.md`) |
| `strumenti/` | icone e controlli prima di pubblicare (Python) |

## Provarla sul PC

```
python -m http.server 8090 --bind 127.0.0.1
```

Poi aprire `http://localhost:8090`.

## Script del foglio

Le regole stanno solo in `registro.js`: dopo ogni modifica, `python strumenti/regole_script.py` le copia in
`apps-script/Codice.gs`. Prove sul PC: `node strumenti/prova_script.mjs` e, per il
collegamento con l'app, `node strumenti/prova_foglio.mjs` (usano un Google finto). Con lo script installato:
"Prova il foglio" nel menu del foglio e `strumenti/prova_collegamento.html`.

## Pubblicare una versione nuova

1. Cambiare `VERSIONE` in `app.js` **e** in `sw.js`, uguali.
2. Aggiornare `CHANGELOG.md`, poi `python strumenti/controlla.py`
3. Commit e push. Chi ha già l'app vede "Aggiornamento disponibile".

Server, utente, password e codice, e anche indirizzo e chiave del foglio, si scrivono nell'app e restano nel browser del telefono.

Questo repository è pubblico: non mettere mai password, indirizzi, nomi di rete, coordinate o firmware.
