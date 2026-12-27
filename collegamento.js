// Da dove arrivano i dati: dal server MQTT (PROTOCOLLO.md, §11), oppure dalla demo.
// ascolta(c) riceve { rete, online, stato, ricevuto, letti, ... }: vedi "situazione" in dati.js.
// I comandi permessi li decide la centralina: qui si mandano e si aspetta la sua risposta.
import { avviaDemo, elencoCasi } from './demo.js';
import { creaStorico } from './storico.js';

const RICORDO = 'centralina-webapp-accesso', DEMO = 'centralina-webapp-demo';
const RISPOSTA_S = 10;                   // senza risposta dopo questo tempo il comando è "senza conferma"
const RILEGGI_S = 30;                    // letture non riuscite: ogni quanto riprovare
const ATTESA_MIN = 2, ATTESA_MAX = 60;   // secondi fra un tentativo e l'altro, raddoppiando

export { elencoCasi };

// ---------------------------------------------------------------- dati per l'accesso

let accesso = null;   // { server, porta, utente, password, codice }

function leggiRicordo() {
  try { return controlla(JSON.parse(localStorage.getItem(RICORDO))).accesso ?? null; } catch { return null; }
}

// Pulisce quello che si è scritto. Restituisce { accesso } oppure { errore }
export function controlla(a) {
  const server = String(a?.server ?? '').trim().toLowerCase().replace(/^[a-z]+:\/\//, '').replace(/[:/].*$/, '');
  const porta = Number(a?.porta), codice = String(a?.codice ?? '').trim().toLowerCase();
  const utente = String(a?.utente ?? '').trim(), password = String(a?.password ?? '');
  if (!/^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$/.test(server)) return { errore: 'Server: scrivi solo il nome, senza spazi' };
  if (!Number.isInteger(porta) || porta < 1 || porta > 65535) return { errore: 'Porta: da 1 a 65535 (di solito 8084)' };
  if (!utente || !password) return { errore: 'Scrivi utente e password' };
  if (!/^[a-z0-9]{12}$/.test(codice)) return { errore: 'Codice: 12 lettere e numeri, come sul display' };
  return { accesso: { server, porta, utente, password, codice } };
}

// ---------------------------------------------------------------- server MQTT

// Comandi che leggono, e la parte di "stato" con il contatore "ver" che dice quando rileggere
const LETTURE = { luci_leggi: 'luci', prog_elenco: 'luci', clima_leggi: 'clima', antipar_elenco: 'prom', medic_elenco: 'prom',
                  errori_elenco: 'errori', corr_leggi: 'corr', telegram_stato: null };   // null = senza contatore
const SENZA_CONTATORE_S = 300;          // ogni quanto si rilegge allora
const SENZA_PERMESSO = "Il server non lascia leggere questi dati: controlla i permessi dell'utente del telefono (risposta e comando).";
const FIRMWARE_VECCHIO = 'La centralina ha una versione che non risponde alla web app: questi dati si vedono sul display o sul sito.';

function casuale() {
  return [...crypto.getRandomValues(new Uint8Array(8))].map(b => b.toString(16).padStart(2, '0')).join('');
}

function avviaServer(a, ascolta) {
  // letti: risposte dei comandi che leggono; letti.assenti = perché non si possono chiedere
  const c = { rete: 'attesa', online: null, stato: null, ricevuto: null, collegatoDa: null, vietato: false, riprendo: false,
              letti: {} };
  const radice = `centralina/${a.codice}/`, nome = 'webapp-' + casuale();   // un nome diverso per ogni telefono
  let client = null, giro = 0, timer = 0, attesa = ATTESA_MIN, nascostaDa = 0;
  let numero = 0, risposte = false;   // risposte = il server fa ricevere le risposte della centralina
  const inAttesa = new Map();         // comandi mandati: id -> funzione che riceve la risposta
  const manda = () => ascolta(c);

  function chiudi() {
    clearTimeout(timer);
    giro++;               // gli avvisi del collegamento di prima non contano più
    risposte = false;
    client?.end(true);
    client = null;
  }

  function riprova(mio) {
    if (mio !== giro) return;
    chiudi();
    c.rete = 'assente';
    timer = setTimeout(apri, attesa * 1000);
    attesa = Math.min(attesa * 2, ATTESA_MAX);
    manda();
  }

  async function apri() {
    chiudi();
    const mio = giro;
    c.online = null;
    c.vietato = false;
    manda();
    try {
      const { default: mqtt } = await import('./mqtt.esm.js');
      if (mio !== giro) return;
      // Sempre cifrato; le attese fra i tentativi le decide questo file
      client = mqtt.connect(`wss://${a.server}:${a.porta}/mqtt`, { username: a.utente, password: a.password, clientId: nome,
        clean: true, protocolVersion: 4, keepalive: 30, connectTimeout: 10000, reconnectPeriod: 0, timerVariant: 'native' });
    } catch {
      riprova(mio);
      return;
    }
    client.on('connect', () => {
      if (mio !== giro) return;
      c.rete = 'collegato';
      c.collegatoDa = Date.now();
      attesa = ATTESA_MIN;
      manda();
      client.subscribe({ [radice + 'online']: { qos: 1 }, [radice + 'stato']: { qos: 0 } }, (errore, dati) => {
        if (mio !== giro || !(errore || dati?.some(d => d.qos > 2))) return;
        c.vietato = true;
        manda();
      });
      client.subscribe(radice + 'risposta', { qos: 1 }, (errore, dati) => {
        if (mio !== giro) return;
        risposte = !errore && !dati?.some(d => d.qos > 2);
        c.letti.assenti = risposte ? '' : SENZA_PERMESSO;
        chiesti = {};       // collegamento nuovo: si rilegge tutto
        leggi(mio);
        manda();
      });
    });
    client.on('message', (argomento, dati, pacchetto) => {
      if (mio !== giro) return;
      if (argomento === radice + 'online') c.online = dati.toString() === '1';
      if (argomento === radice + 'stato') {
        let s;
        try { s = JSON.parse(dati.toString()); } catch { return; }
        if (s?.t !== 'stato' || s.v !== 1) return;
        c.stato = s;
        // Un messaggio conservato senza "ts" può avere qualsiasi età: null = non si sa
        c.ricevuto = pacchetto.retain && typeof s.ts !== 'number' ? null : Date.now();
        c.riprendo = false;
      }
      if (argomento === radice + 'risposta') {
        let r;
        try { r = JSON.parse(dati.toString()); } catch { return; }
        if (r?.t === 'risposta' && r.da === nome) inAttesa.get(r.id)?.(r);
        return;
      }
      leggi(mio);
      manda();
    });
    client.on('error', e => {
      if (mio !== giro || ![4, 5].includes(e?.code)) return;   // gli altri errori finiscono in "close"
      chiudi();               // utente o password sbagliati: riprovare non serve
      c.rete = 'rifiutato';
      manda();
    });
    client.on('close', () => riprova(mio));
  }

  // Manda un comando e aspetta la risposta. "persa" = nessuna conferma: può essere stato eseguito oppure no.
  // Non si rimanda mai da solo.
  function comando(quale, arg) {
    return new Promise(fatto => {
      if (!client || c.rete !== 'collegato' || !risposte) {
        fatto({ ok: false, nonMandato: true, msg: risposte ? 'Telefono non collegato al server: comando non mandato' : c.letti.assenti || 'Telefono non collegato' });
        return;
      }
      const id = ++numero;
      const fine = r => { clearTimeout(scade); inAttesa.delete(id); if (quale === 'telegram_avvisi') salvati++; fatto(r); };
      const scade = setTimeout(() => fine({ ok: false, persa: true }), RISPOSTA_S * 1000);
      inAttesa.set(id, fine);
      client.publish(radice + 'comando', JSON.stringify({ v: 1, t: 'comando', da: nome, id, ts: Math.floor(Date.now() / 1000),
        nome: quale, arg }), { qos: 1, retain: false });
    });
  }

  // Rilegge impostazioni ed elenchi quando cambiano i contatori "ver" di stato, come fa il display. Una lettura alla volta.
  let chiesti = {}, occupato = 0, acceso = 0, avvii = 0, salvati = 0;   // salvati = avvisi di Telegram cambiati: si rileggono
  async function leggi(mio) {
    const s = c.stato;
    if (!s || !risposte || c.online !== true || occupato === mio) return;
    c.letti.assenti = s.comandi === undefined ? FIRMWARE_VECCHIO : '';
    if (c.letti.assenti) return;
    if (s.acceso < acceso) avvii++;     // la centralina è ripartita: i contatori ricominciano da 0
    acceso = s.acceso ?? 0;
    occupato = mio;
    for (const [quale, parte] of Object.entries(LETTURE)) {
      const segno = !parte ? `${avvii} ${salvati} ${Math.floor(Date.now() / SENZA_CONTATORE_S / 1000)}` : `${avvii} ${c.stato[parte]?.ver} ${parte === 'prom' ? c.stato.ora?.slice(0, 10) : ''}`, prima = chiesti[quale];
      if (prima?.segno === segno && (prima.ok || Date.now() - prima.quando < RILEGGI_S * 1000)) continue;
      const r = await comando(quale, {});
      if (mio !== giro) return;
      chiesti[quale] = { segno, ok: r.ok, quando: Date.now() };
      if (r.ok) c.letti[quale] = r.dati;
      c.letti.problema = r.ok ? '' : r.msg ?? 'La centralina non risponde alle richieste. Riprovo da sola.';
      manda();
    }
    occupato = 0;
  }

  // Tornando in primo piano il collegamento può essere morto senza avvisare (soprattutto su iPhone): si rifà
  function visibile() {
    if (document.hidden) { nascostaDa = Date.now(); return; }
    if (c.rete === 'rifiutato' || !nascostaDa || Date.now() - nascostaDa < 3000) return;
    nascostaDa = 0;
    riparti();
  }
  function riparti() {
    if (c.rete === 'rifiutato') return;
    c.riprendo = true;        // fino ai dati nuovi, quelli mostrati sono vecchi
    c.rete = 'attesa';
    attesa = ATTESA_MIN;
    apri();
  }
  document.addEventListener('visibilitychange', visibile);
  addEventListener('online', riparti);
  const storico = creaStorico(comando, manda);
  c.storico = storico.chiedi;
  apri();
  return { comando, ferma() {
    storico.ferma();
    chiudi();
    document.removeEventListener('visibilitychange', visibile);
    removeEventListener('online', riparti);
  } };
}

// ---------------------------------------------------------------- scelta

let ascolta = null, attivo = null, demo = null;   // attivo = server o demo: { ferma, comando }
let inDemo = false;   // deciso prima che arrivi il primo dato: la scritta DATI FINTI deve esserci subito

// 'demo', 'server' oppure 'nessuno' (ancora da collegare)
export function modo() {
  return inDemo ? 'demo' : accesso ? 'server' : 'nessuno';
}
export const nomeServer = () => accesso?.server ?? '';

function avvia() {
  attivo?.ferma();
  attivo = demo = null;
  inDemo = !!sessionStorage.getItem(DEMO);
  if (inDemo) {
    attivo = demo = avviaDemo(c => ascolta(c));
  } else if (accesso) {
    attivo = avviaServer(accesso, c => ascolta(c));
  } else {
    ascolta(null);
  }
}

export function collega(funzione) {
  ascolta = funzione;
  accesso = leggiRicordo();
  avvia();
}

export function entra(a, ricorda) {
  const { accesso: nuovo, errore } = controlla(a);
  if (errore) return errore;
  accesso = nuovo;
  try {
    if (ricorda) localStorage.setItem(RICORDO, JSON.stringify(nuovo)); else localStorage.removeItem(RICORDO);
  } catch { /* memoria del browser bloccata: vale fino alla chiusura */ }
  avvia();
  return '';
}

export function dimentica() {
  accesso = null;
  localStorage.removeItem(RICORDO);
  avvia();
}

export function mostraDemo(si) {
  if (si) sessionStorage.setItem(DEMO, '1'); else sessionStorage.removeItem(DEMO);
  avvia();
}
export const comanda = (nome, arg) => attivo?.comando(nome, arg) ?? Promise.resolve({ ok: false, msg: 'Telefono non collegato' });
export const scegliCaso = id => demo?.scegli(id);
