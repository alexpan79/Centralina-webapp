// Avvio, cambio di pagina e aggiornamento dell'app. Le pagine sono in pagine.js, impostazioni.js e grafici.js.
import * as D from './dati.js';
import { trasforma } from './disegni.js';
import * as C from './collegamento.js';
import { dati, ambiente, luci, programmi, test } from './pagine.js';
import { impostazioni } from './impostazioni.js';
import { grafici, cambiaGiorno } from './grafici.js';

const VERSIONE = '0.3.0';   // uguale a quella di sw.js: si cambiano insieme
const $ = id => document.getElementById(id);

// ---------------------------------------------------------------- aggiornamento della pagina

let ultimo = null;

// Che cosa fare, sotto lo stato del collegamento
const CONSIGLI = {
  'Utente o password rifiutati': 'Tocca "Dimentica" e riscrivi i dati.',
  'Telefono non collegato al server': "Controlla Internet, nome del server e porta. L'app riprova da sola.",
  'Lettura non permessa': "Controlla il codice e i permessi dell'utente sul server.",
  'Nessun dato': "Controlla il codice e che sulla centralina sia acceso l'invio alla web app.",
};

function intestazione() {
  if (!ultimo) {
    $('collegamento').textContent = 'Da collegare';
    $('aggiornato').textContent = 'Nessun dato';
    $('accesso_stato').textContent = '';
    document.body.classList.remove('problema');
    document.body.classList.add('vecchi');
    return;
  }
  const sit = D.situazione(ultimo);
  $('collegamento').textContent = sit.testo;
  document.body.classList.toggle('problema', sit.problema);
  document.body.classList.toggle('vecchi', sit.vecchi);
  $('accesso_stato').textContent = sit.testo + (CONSIGLI[sit.testo] ? '. ' + CONSIGLI[sit.testo] : '');
  const quando = ultimo.stato && D.quando(ultimo.stato, ultimo.ricevuto);
  $('aggiornato').textContent = !ultimo.stato ? 'Nessun dato ricevuto' : quando === null ? 'Ultimo dato: ora sconosciuta'
    : (sit.vecchi ? 'Ultimo dato: ' : 'Aggiornato alle ') + D.oraTesto(quando);
}

function mostra(c) {
  ultimo = c;
  pannelli();
  intestazione();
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

// Che cosa si vede in Web app e in alto: dipende da dove arrivano i dati
function pannelli() {
  const modo = C.modo();
  $('demo').hidden = modo !== 'demo';
  $('accesso').hidden = modo !== 'nessuno';
  $('collegata').hidden = modo !== 'server';
  $('vedi_demo').hidden = modo === 'demo';
  $('in_demo').hidden = modo !== 'demo';
  $('server').textContent = C.nomeServer();
}

$('caso').append(...C.elencoCasi.map(c => new Option(c.nome, c.id)));
$('caso').addEventListener('change', e => C.scegliCaso(e.target.value));
$('accesso').addEventListener('submit', e => {
  e.preventDefault();
  const f = e.target.elements;
  const errore = C.entra({ server: f.server.value, porta: f.porta.value, utente: f.utente.value, password: f.password.value,
                           codice: f.codice.value }, f.ricorda.checked);
  $('accesso_errore').textContent = errore;
  if (!errore) { e.target.reset(); location.hash = '#dati'; }
});
$('dimentica').addEventListener('click', () => {
  if (confirm('Cancellare da questo telefono server, utente, password e codice?')) C.dimentica();
});
$('vedi_demo').addEventListener('click', () => { $('caso').value = 'bene'; C.mostraDemo(true); location.hash = '#dati'; });
for (const id of ['in_demo', 'esci_demo']) {
  $(id).addEventListener('click', () => { C.mostraDemo(false); if (C.modo() === 'nessuno') location.hash = '#impostazioni/app'; });
}

C.collega(mostra);
if (C.modo() === 'nessuno') location.replace('#impostazioni/app');
setInterval(intestazione, 1000);   // l'età dei dati cresce anche se non arriva niente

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
