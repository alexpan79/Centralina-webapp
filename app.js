// Avvio, cambio di pagina e aggiornamento dell'app. Le pagine sono in pagine.js, impostazioni.js e grafici.js.
import * as D from './dati.js';
import { trasforma } from './disegni.js';
import { collega } from './collegamento.js';
import { dati, ambiente, luci, programmi, test } from './pagine.js';
import { impostazioni } from './impostazioni.js';
import { grafici, cambiaGiorno } from './grafici.js';

const VERSIONE = '0.2.0';   // uguale a quella di sw.js: si cambiano insieme
const $ = id => document.getElementById(id);

// ---------------------------------------------------------------- aggiornamento della pagina

let ultimo = null;

function intestazione() {
  if (!ultimo) return;
  const sit = D.situazione(ultimo);
  $('collegamento').textContent = sit.testo;
  document.body.classList.toggle('problema', sit.problema);
  document.body.classList.toggle('vecchi', sit.vecchi);
  $('aggiornato').textContent = !ultimo.stato ? 'Nessun dato ricevuto'
    : (sit.vecchi ? 'Ultimo dato: ' : 'Aggiornato alle ') + D.oraTesto(D.quando(ultimo.stato, ultimo.ricevuto));
}

function mostra(c) {
  ultimo = c;
  intestazione();
  const s = c.stato;
  disegna();
}

const PAGINE = { dati, ambiente, luci, programmi, impostazioni, grafici, test };
let pagina = 'dati', dove = '';   // dove = sezione di Impostazioni

// Si disegna solo la pagina aperta
function disegna() {
  const s = ultimo?.stato, letti = ultimo?.letti ?? {};
  if (pagina === 'impostazioni') trasforma($('sezione'), impostazioni(s, letti, dove));
  else trasforma($(pagina), s ? PAGINE[pagina](s, letti, ultimo) : []);
}

function vai() {
  const [p, sez = ''] = location.hash.slice(1).split('/');
  pagina = p in PAGINE ? p : 'dati';
  dove = sez;
  for (const nome in PAGINE) $(nome).hidden = nome !== pagina;
  $('web_app').hidden = dove !== 'app';
  $('sezione').replaceChildren();   // pagina nuova: si ridisegna da capo, senza animare quella di prima
  disegna();
  document.querySelectorAll('nav a').forEach(a => {
    if (a.hash === '#' + pagina) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  scrollTo(0, 0);
}
addEventListener('hashchange', vai);
vai();

document.addEventListener('click', e => {
  const b = e.target.closest('[data-giorno]');
  if (!b || !ultimo?.stato?.ora) return;
  cambiaGiorno(Number(b.dataset.giorno), ultimo.stato.ora.slice(0, 10));
  disegna();
});

const collegamento = collega(mostra);
setInterval(intestazione, 1000);   // l'età dei dati cresce anche se non arriva niente

$('demo').hidden = !collegamento.demo;
if (collegamento.demo) {
  $('caso').append(...collegamento.casi.map(c => new Option(c.nome, c.id)));
  $('caso').addEventListener('change', e => collegamento.scegli(e.target.value));
  $('server').textContent = 'Questa versione mostra solo dati finti. Le impostazioni del server arriveranno con il collegamento vero.';
}
$('versione').textContent = 'Versione della web app: ' + VERSIONE;
$('installata').hidden = !(matchMedia('(display-mode: standalone)').matches || navigator.standalone);

// ---------------------------------------------------------------- versione nuova dell'app

if ('serviceWorker' in navigator) {
  let voluto = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (voluto) location.reload(); });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(reg => {
    const pronta = () => { $('nuova').hidden = !(reg.waiting && navigator.serviceWorker.controller); };
    pronta();
    reg.addEventListener('updatefound', () => reg.installing?.addEventListener('statechange', pronta));
    $('aggiorna').addEventListener('click', () => { voluto = true; reg.waiting?.postMessage('aggiorna'); });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
  }).catch(() => {});   // senza service worker l'app funziona lo stesso, ma solo con Internet
}
