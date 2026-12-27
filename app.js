// Avvio, cambio di pagina e aggiornamento dell'app. Le pagine sono in pagine.js, impostazioni.js e grafici.js.
import * as D from './dati.js';
import { trasforma } from './disegni.js';
import * as C from './collegamento.js';
import * as M from './modulo.js';
import { dati, ambiente, luci, programmi, test } from './pagine.js';
import { impostazioni } from './impostazioni.js';
import { grafici, cambiaGiorno } from './grafici.js';

const VERSIONE = '0.7.0';   // uguale a quella di sw.js: si cambiano insieme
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

// Pulsanti dei comandi: attivi solo se la centralina è collegata, i dati sono freschi e i comandi da remoto sono accesi
function pulsanti() {
  const perche = D.impedimento(ultimo), tutti = [...document.querySelectorAll('.pagina:not([hidden]) [data-comando], .pagina:not([hidden]) [data-modulo]')];
  tutti.forEach(b => { b.disabled = !!perche || !!b.dataset.fermo; });
  $('impedimento').textContent = perche;
  $('impedimento').hidden = !perche || !tutti.length;
}

function intestazione() {
  pulsanti();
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
  pulsanti();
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

// ---------------------------------------------------------------- comandi

// Prima si mostra che cosa cambia, poi si manda. Il valore nuovo nelle pagine arriva solo dalla centralina.
const finestra = $('conferma');
let daMandare = null, chiusura = 0;
function chiedi(comando) {
  clearTimeout(chiusura);
  daMandare = comando;
  scriviFinestra('Confermi?', comando.cosa, 'chiedi');
  finestra.showModal();
}
function scriviFinestra(titolo, testo, fase) {
  $('conferma_titolo').textContent = titolo;
  $('conferma_testo').textContent = testo;
  $('conferma_si').hidden = fase !== 'chiedi';
  $('conferma_no').hidden = fase === 'invio';
  $('conferma_no').textContent = fase === 'chiedi' ? 'Annulla' : 'Chiudi';
}
// Temperatura scritta nella casella, "" se non è valida
function temperatura() {
  const t = $('scelta_soglia').value.trim().replace(',', '.');
  return /^\d{1,2}(\.\d)?$/.test(t) && t >= 10 && t <= 20 ? Number(t) : '';
}
document.addEventListener('click', e => {
  const passo = e.target.closest('[data-passo]');
  if (!passo) return;
  const t = Number($('scelta_soglia').value.replace(',', '.')) || 10;
  $('scelta_soglia').value = Math.min(20, Math.max(10, t + Number(passo.dataset.passo))).toFixed(1).replace('.', ',');
});

document.addEventListener('click', e => {
  const b = e.target.closest('[data-comando]');
  if (!b || b.disabled || finestra.open) return;
  clearTimeout(chiusura);
  if (b.dataset.scelta) {
    const t = temperatura(), gradi = x => Number(x).toFixed(1).replace('.', ',') + ' °C', { adesso, ridotta } = b.dataset;
    if (t === '') {
      daMandare = null;
      scriviFinestra('Temperatura non valida', 'Scrivi un valore da 10,0 a 20,0, con un solo decimale.', 'fine');
      finestra.showModal();
      return;
    }
    b.dataset.arg = JSON.stringify({ soglia: t });
    b.dataset.cosa = `Riscaldamento, acceso sotto: da ${gradi(adesso)} a ${gradi(t)}`
      + (ridotta !== '' && t < ridotta ? `. Scende anche la temperatura ridotta, da ${gradi(ridotta)} a ${gradi(t)}` : '');
  }
  chiedi({ nome: b.dataset.comando, arg: JSON.parse(b.dataset.arg), cosa: b.dataset.cosa });
});

// Moduli: la conferma si apre sopra, e se la centralina rifiuta il modulo resta aperto con i valori scritti
document.addEventListener('click', e => {
  const b = e.target.closest('[data-modulo]');
  if (b && !b.disabled && !finestra.open) M.apri(JSON.parse(b.dataset.modulo));
});
$('modulo_form').addEventListener('submit', e => {
  e.preventDefault();
  const comando = M.leggi();
  if (comando) chiedi(comando);
});
$('modulo_no').addEventListener('click', M.chiudi);
$('conferma_si').addEventListener('click', async () => {
  if (!daMandare) return;
  const { nome, arg, cosa } = daMandare, perche = D.impedimento(ultimo);
  daMandare = null;
  if (perche) { scriviFinestra('Non mandato', perche, 'fine'); return; }
  scriviFinestra('Invio in corso', cosa, 'invio');
  const r = await C.comanda(nome, arg);
  if (r.ok) {
    M.chiudi();
    scriviFinestra('Fatto', cosa, 'fine');
    chiusura = setTimeout(() => finestra.close(), 2500);
  } else if (r.persa) scriviFinestra('Nessuna conferma', 'Controlla lo stato prima di riprovare: il comando può essere stato eseguito.', 'fine');
  else scriviFinestra('Non eseguito', r.msg || 'La centralina ha rifiutato il comando', 'fine');
});
$('conferma_no').addEventListener('click', () => finestra.close());
finestra.addEventListener('cancel', e => { if ($('conferma_no').hidden) e.preventDefault(); });   // non durante l'invio
finestra.addEventListener('close', () => clearTimeout(chiusura));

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
