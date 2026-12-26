// Dai campi di "stato" (PROTOCOLLO.md, §4.2) ai testi da mostrare.
// Regola: null = dato non disponibile. Mai un valore inventato, mai uno 0 al suo posto.

export const VECCHI_S = 35;   // oltre questa età i dati sono "vecchi"

export const manca = v => v === null || v === undefined;

export function numero(v, decimali = 0) {
  return v.toLocaleString('it-IT', { minimumFractionDigits: decimali, maximumFractionDigits: decimali });
}

// Un valore con l'unità, oppure "non disponibile" con il perché
export function valore(v, unita, decimali = 0, perche = '') {
  return manca(v) ? { testo: 'non disponibile' + (perche ? ': ' + perche : ''), na: true }
                  : { testo: numero(v, decimali) + ' ' + unita };
}

export const siNo = (v, si, no) => manca(v) ? { testo: 'non disponibile', na: true } : { testo: v ? si : no };
export const testo = v => manca(v) || v === '' ? { testo: 'non disponibile', na: true } : { testo: String(v) };

// Perché manca il valore di un sensore ("" = il sensore va, il perché non si sa)
export function percheSensore(s, nome) {
  const testi = nome === 'luce' ? { assente: 'sensore non collegato', guasto: 'sensore guasto' }
                                : { assente: 'sonda non collegata', guasto: 'sonda guasta' };
  return testi[s.sensori?.[nome]] ?? '';
}

export const STATI_SENSORE = { ok: 'funziona', assente: 'non collegata', guasto: 'guasta' };

export function percheAmbiente(s) {
  return manca(s.amb_da) ? 'nessuna sonda ambiente funziona' : '';
}

const GIUDIZI = [[50, 'ottima'], [100, 'buona'], [150, 'leggermente inquinata'], [200, 'moderatamente inquinata'],
                 [250, 'molto inquinata'], [350, 'gravemente inquinata'], [Infinity, 'estremamente inquinata']];

// Aria (IAQ, CO2 e COV stimati). Con precisione 0 il valore non è affidabile e non si mostra;
// con 1 si mostra con "in taratura".
export function aria(s, campo) {
  const v = s[campo];
  if (manca(v)) {
    return valore(null, '', 0, percheSensore(s, 'amb2') || 'in attesa del primo valore');
  }
  if (!(s.iaq_prec >= 1)) {
    return { testo: 'in taratura', na: true };
  }
  const t = campo === 'iaq' ? `${numero(v)}, ${GIUDIZI.find(g => v <= g[0])[1]}`
          : campo === 'voc_eq' ? numero(v, 2) + ' ppm' : numero(v) + ' ppm';
  return { testo: t + (s.iaq_prec < 2 ? ' (in taratura)' : '') };
}

export const MODI = { programma: 'Programma', manuale: 'Ispezione notturna', test: 'Test luci',
                      periodo: 'Test periodo', emergenza: 'Emergenza' };
export const MANUALE = ['Spenta', 'Alba veloce', 'Accesa', 'Tramonto veloce'];

export function programma(n) {
  if (n === undefined) return { testo: 'non disponibile', na: true };
  return { testo: n === null ? 'Personalizzato' : n === 5 ? 'Naturale (alba e tramonto reali)' : `Programma ${n + 1}` };
}

export function durata(secondi) {
  if (manca(secondi)) return { testo: 'non disponibile', na: true };
  const g = Math.floor(secondi / 86400), h = Math.floor(secondi % 86400 / 3600), m = Math.floor(secondi % 3600 / 60);
  return { testo: (g ? `${g} ${g === 1 ? 'giorno' : 'giorni'}, ` : '') + (g || h ? `${h} h ` : '') + `${m} min` };
}

const LIVELLI = ['allarme', 'avviso', 'info'];
// Prima i più gravi. Un codice o un livello sconosciuto si mostra comunque.
export function allarmi(s) {
  const posto = a => { const i = LIVELLI.indexOf(a.l); return i < 0 ? 2 : i; };
  return [...(s.allarmi ?? [])].sort((a, b) => posto(a) - posto(b));
}
export const haAllarme = (s, inizio) => (s.allarmi ?? []).some(a => String(a.c).startsWith(inizio));

// Quando sono stati misurati i dati (ms): "ts" della centralina o, se le manca l'ora, l'arrivo al telefono
export const quando = (s, ricevuto) => manca(s.ts) ? ricevuto : s.ts * 1000;
export function eta(s, ricevuto, adesso = Date.now()) {
  return Math.max(0, adesso - ricevuto, adesso - quando(s, ricevuto)) / 1000;
}

// Com'è messo il collegamento. c = { rete: 'collegato'|'assente', online: true|false|null, stato, ricevuto }
export function situazione(c, adesso = Date.now()) {
  if (c.rete !== 'collegato') return { problema: true, vecchi: true, testo: 'Telefono non collegato al server' };
  if (c.online === false) return { problema: true, vecchi: true, testo: 'Centralina non collegata' };
  if (!c.stato) return { problema: false, vecchi: true, testo: 'In attesa dei dati' };
  if (eta(c.stato, c.ricevuto, adesso) > VECCHI_S) return { problema: true, vecchi: true, testo: 'Dati vecchi' };
  return { problema: false, vecchi: false, testo: 'Centralina collegata' };
}

export function oraTesto(ms, adesso = Date.now()) {
  const d = new Date(ms), ora = d.toLocaleTimeString('it-IT', { hour12: false });
  return d.toDateString() === new Date(adesso).toDateString() ? ora : d.toLocaleDateString('it-IT') + ' ' + ora;
}
