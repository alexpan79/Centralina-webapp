// Collegamento al foglio Google del registro (apps-script/Codice.gs). Non c'entra con MQTT e con la centralina.
// Si legge tutto all'apertura e con "Aggiorna": nessuna richiesta continua. Sul telefono resta l'ultima copia letta.
import * as R from './registro.js';

const ACCESSO = 'centralina-webapp-registro', COPIA = 'centralina-webapp-registro-copia';
const ATTESA_S = 60;   // lo script può aspettare 25 s che finisca un altro salvataggio
const TABELLE = ['gabbie', 'soggetti', 'coppie', 'movimenti'];

let accesso = null, ricorda = false;   // accesso = { indirizzo, chiave }
let lettura = null;                    // lettura in corso, una alla volta
let giro = 0;                          // cambia con "Dimentica": le risposte di prima non contano più

// dati: null finché non si è letto niente. fresco: letti dal foglio in questa sessione, quindi si può modificare
const vuoto = () => ({ dati: null, segnalazioni: [], letto: '', fresco: false, leggendo: false, problema: '' });
export let stato = vuoto();
export const collegato = () => !!accesso;
export const puoScrivere = () => stato.fresco && !stato.leggendo && navigator.onLine !== false;

// ---------------------------------------------------------------- memoria del telefono

const prendi = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const togli = k => { try { localStorage.removeItem(k); } catch { /* memoria non disponibile */ } };
function metti(k, v) {
  if (!ricorda) return;
  try { localStorage.setItem(k, JSON.stringify(v)); } catch { togli(k); }   // piena: meglio nessuna copia che una vecchia
}
const mettiCopia = () => metti(COPIA, { dati: stato.dati, segnalazioni: stato.segnalazioni, letto: stato.letto });
const datiBuoni = d => TABELLE.every(t => Array.isArray(d?.[t])) && Array.isArray(d.elenchi?.specie);

export function avvia() {
  const a = prendi(ACCESSO);
  if (!a || controlla(a).errore) return;
  accesso = controlla(a).accesso;
  ricorda = true;
  const c = prendi(COPIA);
  if (datiBuoni(c?.dati)) Object.assign(stato, { dati: c.dati, segnalazioni: c.segnalazioni ?? [], letto: String(c.letto ?? '') });
}
export function dimentica() {
  giro++;
  accesso = lettura = null;
  ricorda = false;
  stato = vuoto();
  togli(ACCESSO);
  togli(COPIA);
}

// Pulisce quello che si è scritto. Restituisce { accesso } oppure { errore }
export function controlla(a) {
  const indirizzo = String(a?.indirizzo ?? '').trim(), chiave = String(a?.chiave ?? '').trim();
  if (!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(indirizzo))
    return { errore: 'L\'indirizzo deve cominciare con https://script.google.com/macros/s/ e finire con /exec' };
  if (!/^[\w-]{20,100}$/.test(chiave)) return { errore: 'Chiave: copia solo la riga lunga, senza spazi' };
  return { accesso: { indirizzo, chiave } };
}

// ---------------------------------------------------------------- richieste

// Senza una risposta dello script restituisce { ok: false, rete: true }: non si sa che cosa è successo
async function manda(a, corpo) {
  const ferma = new AbortController(), scade = setTimeout(() => ferma.abort(), ATTESA_S * 1000);
  try {
    // text/plain: così il browser non manda la richiesta preliminare, che Apps Script non sa gestire
    const r = await fetch(a.indirizzo, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ chiave: a.chiave, ...corpo }),
      credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store', signal: ferma.signal });
    const j = await r.json();
    if (typeof j?.ok === 'boolean') return j;
  } catch { /* niente rete, tempo scaduto o pagina di errore di Google */ } finally { clearTimeout(scade); }
  return { ok: false, rete: true, msg: navigator.onLine === false ? 'Telefono senza Internet' : 'Il foglio non risponde' };
}
const frase = r => r.chiave === false ? 'La chiave non è valida: apri Foglio, tocca "Dimentica" e scrivi quella giusta' : r.msg || 'Risposta non valida';

function tieni(r) {
  if (r.ok && !datiBuoni(r.dati)) r = { ok: false, msg: 'Risposta del foglio non valida' };
  if (r.ok) Object.assign(stato, { dati: r.dati, segnalazioni: r.segnalazioni ?? [], letto: String(r.letto ?? ''), fresco: true, problema: '' });
  else Object.assign(stato, { fresco: false, problema: frase(r) });
  if (r.ok) mettiCopia();
  return r.ok;
}

// Primo collegamento: si ricorda solo se la lettura riesce. Restituisce l'errore da mostrare, o ''
export async function entra(scritto, tenere) {
  const { accesso: a, errore } = controlla(scritto);
  if (errore) return errore;
  const mio = ++giro, r = await manda(a, { azione: 'leggi' });
  if (mio !== giro) return '';
  if (r.chiave === false) return 'Chiave non valida: controlla di averla copiata tutta';
  if (r.rete) return r.msg + ': controlla Internet e l\'indirizzo';
  if (!r.ok || !datiBuoni(r.dati)) return frase(r);
  accesso = a;
  ricorda = tenere;
  metti(ACCESSO, a);
  tieni(r);
  return '';
}

// Legge tutto il registro. true = dati nuovi
export function leggi() {
  if (!accesso) return Promise.resolve(false);
  if (lettura) return lettura;
  const mio = giro;
  stato.leggendo = true;
  const questa = manda(accesso, { azione: 'leggi' }).then(r => {
    if (mio !== giro) return false;
    lettura = null;
    stato.leggendo = false;
    return tieni(r);
  });
  return lettura = questa;
}

// Richiesta da mandare: quello che l'utente ha confermato e le righe come le vedeva. Il codice resta uguale a ogni "Riprova"
export function richiesta(operazione, argomenti, esito) {
  const codice = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
  return { codice, operazione, argomenti, attesi: { cosa: esito.cosa, avvisi: esito.avvisi },
    visti: R.cambiate(stato.dati, esito.dati).filter(c => c.prima).map(c => ({ tabella: c.tabella, id: c.id, riga: c.prima })) };
}

// Restituisce { ok: true } solo se il foglio ha confermato; altrimenti { msg, rileggi }
export async function salva(q) {
  const r = await manda(accesso, { azione: 'esegui', ...q });
  if (!r.ok) return { ok: false, rileggi: !!r.rileggi, msg: r.rete ? r.msg + '. Non so se il salvataggio è arrivato: premi Riprova, non verrà scritto due volte' : frase(r) };
  if (!Array.isArray(r.cambi)) return { ok: false, msg: 'Risposta del foglio non valida' };
  // Valgono le righe scritte dal foglio: se intanto ha salvato un altro telefono, gli ID nuovi possono essere diversi
  const d = structuredClone(stato.dati);
  for (const { tabella, riga } of r.cambi) {
    const i = d[tabella].findIndex(x => x.id === riga.id);
    if (i < 0) d[tabella].push(riga); else d[tabella][i] = riga;
  }
  stato.dati = d;
  mettiCopia();
  return { ok: true };
}

// ---------------------------------------------------------------- esportazione

// Stesse intestazioni del foglio
export const COLONNE = {
  soggetti: [['ID', 'id'], ['RNA', 'rna'], ['Anno', 'anno'], ['Numero', 'numero'], ['Diametro', 'diametro'], ['Specie', 'specie'], ['Mutazione', 'mutazione'],
    ['Sesso', 'sesso'], ['Data nascita', 'nascita'], ['ID padre', 'padre'], ['ID madre', 'madre'], ['Genitori certi', 'certi'], ['ID covata', 'covata'],
    ['ID affido', 'affido'], ['Posto', 'posto'], ['Stato', 'stato'], ['Provenienza', 'provenienza'], ['Note', 'note']],
  gabbie: [['ID', 'id'], ['Lato', 'lato'], ['Fila', 'fila'], ['Colonna', 'colonna'], ['Larghezza cm', 'larghezza'], ['Altezza cm', 'altezza'],
    ['Divisa', 'divisa'], ['Attiva', 'attiva'], ['Note', 'note']],
  coppie: [['ID', 'id'], ['Stagione', 'stagione'], ['ID maschio', 'maschio'], ['ID femmina', 'femmina'], ['Posto', 'posto'], ['Data inizio', 'inizio'],
    ['Data fine', 'fine'], ['Note', 'note']],
  movimenti: [['ID', 'id'], ['Data', 'data'], ['ID soggetto', 'soggetto'], ['Tipo', 'tipo'], ['Da', 'da'], ['A', 'a'], ['Note', 'note']],
};
const DATE = ['nascita', 'inizio', 'fine', 'data'];

// Punto e virgola e BOM: così Excel italiano lo apre bene. Un testo che comincia con = + - @ non deve diventare una formula
export function csv(dati, tabella) {
  const casella = (v, k) => {
    let t = typeof v === 'boolean' ? (v ? 'Sì' : 'No') : DATE.includes(k) ? R.dataIt(v) : String(v ?? '');
    if (/^[=+\-@\t]/.test(t)) t = '\'' + t;
    return /[";\r\n]/.test(t) ? `"${t.replaceAll('"', '""')}"` : t;
  };
  const c = COLONNE[tabella];
  return '\ufeff' + [c.map(x => x[0]).join(';'), ...dati[tabella].map(r => c.map(([, k]) => casella(r[k], k)).join(';'))].join('\r\n') + '\r\n';
}
export const json = s => JSON.stringify({ registro: 'allevamento', letto: s.letto, dati: s.dati }, null, 1);
