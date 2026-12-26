// Schermate della web app. I testi ricevuti si inseriscono sempre come testo, mai come HTML.
import * as D from './dati.js';
import { collega } from './collegamento.js';

const VERSIONE = '0.1.0';   // uguale a quella di sw.js: si cambiano insieme
const $ = id => document.getElementById(id);

function crea(tag, classe, ...dentro) {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  e.append(...dentro);
  return e;
}
const scheda = (titolo, ...dentro) => crea('div', 'c dati', crea('h2', '', titolo), ...dentro.filter(Boolean));
function riga(nome, v, fuori = false) {
  return crea('div', 'r', crea('span', '', nome), crea('span', v.na ? 'na' : fuori ? 'fuori' : '', v.testo));
}

// ---------------------------------------------------------------- schermate

function grande(nome, v, unita, perche, classe) {
  const n = D.manca(v) ? crea('div', 'numero na', D.valore(null, '', 0, perche).testo)
                       : crea('div', 'numero ' + classe, D.numero(v, 1), crea('small', '', ' ' + unita));
  return crea('div', '', crea('div', 'nome', nome), n);
}

function avvisi(s) {
  const a = D.allarmi(s).map(x => {
    const nota = ['allarme', 'avviso'].includes(x.l) ? x.l : 'info';
    const nome = { allarme: 'Allarme', avviso: 'Avviso', info: 'Promemoria' }[x.l] ?? 'Avviso';
    return crea('div', 'a ' + nota, crea('small', '', nome), String(x.x ?? x.c));
  });
  return a.length ? crea('div', 'avvisi dati', ...a) : null;
}

function home(s) {
  const perche = D.percheAmbiente(s), l = s.luci ?? {}, c = s.clima ?? {};
  const led = [l.led1, l.led2, l.led3].map(v => D.manca(v) ? '--' : D.numero(v)).join(' / ');
  const accesi = [l.neon1 && '1', l.neon2 && '2'].filter(Boolean);
  const ambiente = scheda('Ambiente',
    crea('div', 'grandi',
      grande('Temperatura', s.t_amb, '°C', perche, D.haAllarme(s, 'T_') ? 'fuori' : ''),
      grande('Umidità', s.u_amb, '%', perche, D.haAllarme(s, 'U_') ? 'fuori' : 'umido')),
    s.amb_da === 'amb2' && crea('p', 'nota', 'sonda 2 (BME680): la sonda 1 non va'));
  return [avvisi(s), ambiente,
    scheda('Nido, luce e aria',
      riga('Temperatura nido', D.valore(s.t_nido, '°C', 1, D.percheSensore(s, 'nido')), D.haAllarme(s, 'NIDO_T_')),
      riga('Luce', D.valore(s.lux, 'lux', 0, D.percheSensore(s, 'luce'))),
      riga('CO2 stimata', D.aria(s, 'co2_eq')),
      riga("Qualità dell'aria", D.aria(s, 'iaq'))),
    scheda('In funzione',
      riga('LED 1 / 2 / 3', { testo: led + ' %' }),
      riga('Neon', { testo: accesi.length === 2 ? '1 e 2 accesi' : accesi.length ? `${accesi[0]} acceso` : 'spenti' }),
      riga('Riscaldamento', c.risc_attivo ? D.siNo(c.risc, 'valvola aperta', 'valvola chiusa')
                                          : D.siNo(c.risc_attivo, '', 'non attivo')),
      riga('Ventola', D.testo(c.vent_x)))].filter(Boolean);
}

function barraLed(nome, v) {
  const piena = crea('i');
  piena.style.width = (v ?? 0) + '%';
  return [riga(nome, D.valore(v, '%', 1)), crea('div', 'barra', piena)];
}

function luci(s) {
  const l = s.luci ?? {}, naturale = l.programma === 5;
  const senzaOra = D.manca(s.ora) ? "manca l'ora" : '';
  const orario = v => D.manca(v) ? D.valore(null, '', 0, senzaOra) : { testo: v };
  return [
    scheda('LED', ...barraLed('LED 1', l.led1), ...barraLed('LED 2', l.led2), ...barraLed('LED 3', l.led3)),
    scheda('Neon', riga('Neon 1', D.siNo(l.neon1, 'acceso', 'spento')), riga('Neon 2', D.siNo(l.neon2, 'acceso', 'spento'))),
    scheda('Giornata',
      riga('Programma in uso', D.programma(l.programma)),
      riga('Modo', D.testo(D.MODI[l.modo] ?? l.modo)),
      l.modo === 'manuale' && riga('Ispezione', D.testo(D.MANUALE[l.manuale])),
      l.modo === 'periodo' && riga('Ora simulata', D.testo(l.periodo_ora)),
      riga('Inizio alba', orario(l.alba)),
      riga('Fine tramonto', orario(l.tramonto)),
      l.ripresa && riga('Ripresa graduale', { testo: l.ripresa_fine ? 'fino alle ' + l.ripresa_fine : 'in corso' })),
    naturale && scheda('Sole di oggi',
      riga('Alba reale', orario(l.sole_alba)),
      riga('Tramonto reale', orario(l.sole_tramonto)),
      l.limitata > 0 && crea('p', 'nota', l.limitata === 1 ? 'Luce di oggi portata al minimo di ore impostato'
                                                         : 'Luce di oggi limitata al massimo di ore impostato')),
  ].filter(Boolean);
}

function clima(s) {
  const c = s.clima ?? {}, x = s.sensori ?? {};
  const statoSonda = nome => D.testo(D.STATI_SENSORE[x[nome]] ?? x[nome]);
  const p = nome => D.percheSensore(s, nome);
  return [
    scheda('Riscaldamento',
      riga('Funzione', D.siNo(c.risc_attivo, 'attiva', 'non attiva')),
      riga('Valvola', D.siNo(c.risc, 'aperta', 'chiusa')),
      riga('Si accende sotto', D.valore(c.soglia_ora, '°C', 1)),
      riga('Margine', D.valore(c.margine, '°C', 1))),
    scheda('Ventola',
      riga('Funzione', D.siNo(c.vent_attiva, 'attiva', 'non attiva')),
      riga('Adesso', D.testo(c.vent_x)),
      riga('CO2 per la ventola', D.siNo(c.co2_ok, 'disponibile', 'non disponibile'))),
    scheda('Sonda 1 ambiente (SHT41)',
      riga('Stato', statoSonda('amb1')),
      riga('Temperatura', D.valore(s.t_amb1, '°C', 1, p('amb1'))),
      riga('Umidità', D.valore(s.u_amb1, '%', 1, p('amb1')))),
    scheda('Sonda 2 ambiente (BME680)',
      riga('Stato', statoSonda('amb2')),
      riga('Temperatura', D.valore(s.t_amb2, '°C', 1, p('amb2'))),
      riga('Umidità', D.valore(s.u_amb2, '%', 1, p('amb2'))),
      riga('Gas', D.valore(s.gas, 'kΩ', 1, p('amb2'))),
      riga('COV stimati', D.aria(s, 'voc_eq'))),
    scheda('Sonda temperatura nido (DS18B20)',
      riga('Stato', statoSonda('nido')),
      riga('Temperatura', D.valore(s.t_nido, '°C', 1, p('nido')), D.haAllarme(s, 'NIDO_T_'))),
    scheda('Sensore di luce (BH1750)',
      riga('Stato', D.testo({ ok: 'funziona', assente: 'non collegato', guasto: 'guasto' }[x.luce] ?? x.luce)),
      riga('Luce', D.valore(s.lux, 'lux', 0, p('luce')))),
  ];
}

function altro(s) {
  const n = v => D.manca(v) ? D.valore(null) : { testo: v === 0 ? 'nessuno' : String(v) };
  const h = s.chip ?? {};
  const caldo = v => !D.manca(v) && v >= h.max;
  return [
    scheda('Da fare',
      riga('Antiparassitari', n(s.prom?.antipar)),
      riga('Medicinali', n(s.prom?.medicin)),
      riga('Errori aperti', n(s.errori?.aperti))),
    scheda('Centralina',
      riga('Ora', D.manca(s.ora) ? D.valore(null) : { testo: s.ora.slice(11) }),
      riga('Accesa da', D.durata(s.acceso)),
      riga('Chip della centralina', D.valore(h.centralina, '°C', 1), caldo(h.centralina)),
      riga('Chip del display', D.valore(h.display, '°C', 1), caldo(h.display)),
      riga('Versione', D.testo(s.fw))),
  ];
}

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
  $('home').replaceChildren(...(s ? home(s) : []));
  $('luci').replaceChildren(...(s ? luci(s) : []));
  $('clima').replaceChildren(...(s ? clima(s) : []));
  $('altro_dati').replaceChildren(...(s ? altro(s) : []));
}

const PAGINE = ['home', 'luci', 'clima', 'altro'];
function vai() {
  const scelta = PAGINE.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'home';
  PAGINE.forEach(p => { $(p).hidden = p !== scelta; });
  document.querySelectorAll('nav a').forEach(a => {
    if (a.hash === '#' + scelta) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  scrollTo(0, 0);
}
addEventListener('hashchange', vai);
vai();

const collegamento = collega(mostra);
setInterval(intestazione, 1000);   // l'età dei dati cresce anche se non arriva niente

$('demo').hidden = !collegamento.demo;
if (collegamento.demo) {
  $('caso').append(...collegamento.casi.map(c => new Option(c.nome, c.id)));
  $('caso').addEventListener('change', e => collegamento.scegli(e.target.value));
  $('impostazioni').textContent = 'Questa versione mostra solo dati finti. Le impostazioni del server arriveranno con il collegamento vero.';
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
