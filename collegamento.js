// Da dove arrivano i dati: dal server MQTT (PROTOCOLLO.md, §11), oppure dalla demo.
// ascolta(c) riceve { rete, online, stato, ricevuto, letti, ... }: vedi "situazione" in dati.js.
// Per ora si legge soltanto: l'app non manda niente alla centralina.
import { avviaDemo, elencoCasi } from './demo.js';

const RICORDO = 'centralina-webapp-accesso', DEMO = 'centralina-webapp-demo';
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

function casuale() {
  return [...crypto.getRandomValues(new Uint8Array(8))].map(b => b.toString(16).padStart(2, '0')).join('');
}

function avviaServer(a, ascolta) {
  // letti.assenti: impostazioni ed elenchi non si possono ancora chiedere alla centralina
  const c = { rete: 'attesa', online: null, stato: null, ricevuto: null, collegatoDa: null, vietato: false, riprendo: false,
              letti: { assenti: true } };
  const radice = `centralina/${a.codice}/`, nome = 'webapp-' + casuale();   // un nome diverso per ogni telefono
  let client = null, giro = 0, timer = 0, attesa = ATTESA_MIN, nascostaDa = 0;
  const manda = () => ascolta(c);

  function chiudi() {
    clearTimeout(timer);
    giro++;               // gli avvisi del collegamento di prima non contano più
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
  apri();
  return () => {
    chiudi();
    document.removeEventListener('visibilitychange', visibile);
    removeEventListener('online', riparti);
  };
}

// ---------------------------------------------------------------- scelta

let ascolta = null, ferma = null, demo = null;
let inDemo = false;   // deciso prima che arrivi il primo dato: la scritta DATI FINTI deve esserci subito

// 'demo', 'server' oppure 'nessuno' (ancora da collegare)
export function modo() {
  return inDemo ? 'demo' : accesso ? 'server' : 'nessuno';
}
export const nomeServer = () => accesso?.server ?? '';

function avvia() {
  ferma?.();
  ferma = demo = null;
  inDemo = !!sessionStorage.getItem(DEMO);
  if (inDemo) {
    demo = avviaDemo(c => ascolta(c));
    ferma = demo.ferma;
  } else if (accesso) {
    ferma = avviaServer(accesso, c => ascolta(c));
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
export const scegliCaso = id => demo?.scegli(id);
