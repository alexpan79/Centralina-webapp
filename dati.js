// Dai campi di "stato" (PROTOCOLLO.md, §4.2) ai testi da mostrare.
// Regola: null = dato non disponibile. Mai un valore inventato, mai uno 0 al suo posto.

export const VECCHI_S = 35;   // oltre questa età i dati sono "vecchi"
const NIENTE_S = 15;           // collegati da tanto senza ricevere niente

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

export const STATI_LUCE = { ok: 'funziona', assente: 'non collegato', guasto: 'guasto' };
export const STATI_SENSORE = { ok: 'funziona', assente: 'non collegata', guasto: 'guasta' };

export function percheAmbiente(s) {
  return manca(s.amb_da) ? 'nessuna sonda ambiente funziona' : '';
}

// Giudizio e colore come sul display
const GIUDIZI = [[50, 'ottima', 'verde'], [100, 'buona', 'verde'], [150, 'leggermente inquinata', 'ambra'],
                 [200, 'moderatamente inquinata', 'arancio'], [250, 'molto inquinata', 'rosso'],
                 [350, 'gravemente inquinata', 'rosso'], [Infinity, 'estremamente inquinata', 'rosso']];
export function giudizio(iaq) {
  if (manca(iaq)) return null;
  const [, nome, colore] = GIUDIZI.find(g => iaq <= g[0]);
  return { nome, colore };
}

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
  const t = campo === 'voc_eq' ? numero(v, 2) + ' ppm' : numero(v) + ' ppm';
  return { testo: t + (s.iaq_prec < 2 ? ' (in taratura)' : '') };
}

export const MODI = { programma: 'Programma', manuale: 'Ispezione notturna', test: 'Test luci',
                      periodo: 'Test periodo', emergenza: 'Emergenza' };
export const MANUALE = ['Spenta', 'Alba veloce', 'Accesa', 'Tramonto veloce'];

// Nome del programma in uso; l = "luci" di stato, e = risposta di prog_elenco
export function programma(l, e) {
  if (l?.programma_nome && l.programma !== 5) return { testo: String(l.programma_nome) };
  const n = l?.programma;
  if (n === undefined) return { testo: 'non disponibile', na: true };
  return { testo: n === null ? 'Personalizzato (modificato a mano)' : n === 5 ? 'Naturale (alba e tramonto reali)'
                  : e?.programmi?.[n]?.nome ?? `Programma ${n + 1}` };
}

// Chi comanda le luci, se non è il programma (null = il programma)
export function comandaAltro(l) {
  if (l.modo === 'manuale') return l.manuale === 2 ? 'Ispezione' : MANUALE[l.manuale] ?? 'Ispezione';
  if (l.modo && l.modo !== 'programma') return MODI[l.modo] ?? l.modo;
  return l.ripresa ? 'Ripresa' : null;
}

export const minuti = t => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
// Fase del giorno e parte già passata (0..1) fra inizio alba e fine tramonto; null = manca l'ora o gli orari.
// "regime" è vero proprio dalla fine dell'alba all'inizio del tramonto.
export function giornata(s) {
  const l = s.luci ?? {};
  if (manca(s.ora) || manca(l.alba) || manca(l.tramonto)) return { fase: null, parte: null };
  const da = minuti(l.alba), a = minuti(l.tramonto), m = minuti(s.ora.slice(11));
  if (m < da || m >= a) return { fase: 'notte', parte: null };
  const parte = (m - da) / (a - da);
  return { fase: l.regime ? 'giorno' : parte < .5 ? 'alba' : 'tramonto', parte };
}

export const hhmm = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');

// Le ore di oggi, calcolate come fa il display: i = risposta di luci_leggi. null = non si sanno.
// Senza luci_leggi si sanno solo inizio, fine e ore di luce: il resto è null.
export function orari(s, i) {
  const l = s.luci ?? {};
  if (manca(l.alba) || manca(l.tramonto)) return null;
  const alba = minuti(l.alba), notte = minuti(l.tramonto);
  if (manca(i?.rampa) || manca(i?.sovrapp)) {
    return { alba, notte, luce: notte - alba, giorno: null, tramonto: null, neonSu: null, neonGiu: null };
  }
  const giorno = alba + i.rampa, tramonto = notte - i.rampa;
  return { alba, giorno, tramonto, notte, neonSu: giorno - i.sovrapp, neonGiu: tramonto + i.sovrapp, luce: notte - alba };
}

export function prossimoEvento(s, i) {
  const o = orari(s, i);
  if (!o || manca(s.ora)) return null;
  const m = minuti(s.ora.slice(11));
  const eventi = [['Inizio alba', o.alba], ['Neon accesi', o.neonSu], ['Fine alba', o.giorno], ['Inizio tramonto', o.tramonto],
                  ['Neon spenti', o.neonGiu], ['Notte', o.notte]].filter(e => e[1] !== null && e[1] > m).sort((a, b) => a[1] - b[1]);
  const [nome, ora] = eventi[0] ?? ['Alba di domani', o.alba + 1440], fra = ora - m;
  return { nome, ora: hhmm(ora % 1440 || (ora === 1440 ? 1440 : 0)), fra: fra >= 60 ? `tra ${Math.floor(fra / 60)} h ${fra % 60} min` : `tra ${fra} min` };
}

const giornoIt = t => Date.UTC(t.slice(6), t.slice(3, 5) - 1, t.slice(0, 2)) / 86400000;
const giornoIso = t => Date.UTC(t.slice(0, 4), t.slice(5, 7) - 1, t.slice(8, 10)) / 86400000;
const daGiorno = g => new Date(g * 86400000).toISOString().slice(0, 10);
export const aggiungiGiorni = (iso, n) => daGiorno(giornoIso(iso) + n);
export const dataBreve = iso => iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4);

// "Giorno 12 di 60", "A regime"... con la parte già fatta (0..1); null = non si sa
export function giornoProgramma(s, i) {
  if (s.luci?.programma === 5) return { testo: 'Alba e tramonto reali', parte: null };
  if (manca(s.ora) || !i?.inizio || !i?.fine) return null;
  const g = giornoIso(s.ora) - giornoIt(i.inizio), tot = giornoIt(i.fine) - giornoIt(i.inizio);
  return g < 0 ? { testo: `Inizia tra ${-g} giorni`, parte: 0 } : g >= tot ? { testo: 'A regime', parte: 1 }
                : { testo: `Giorno ${g + 1} di ${tot}`, parte: g / tot };
}

export const CANALI = ['LED 1', 'LED 2', 'LED 3', 'Neon 1', 'Neon 2'];
export const TEST = ['', 'Neon 1', 'Neon 2', 'LED 1', 'LED 2', 'LED 3'];

// "AAAA-MM-GG hh:mm:ss" -> "sabato 26 dicembre"
export const dataTesto = ora => new Date(ora.slice(0, 10) + 'T12:00:00')
  .toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });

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

// Quando sono stati misurati i dati (ms): "ts" della centralina o, se le manca l'ora, l'arrivo al telefono (null = non si sa)
export const quando = (s, ricevuto) => manca(s.ts) ? ricevuto : s.ts * 1000;
export function eta(s, ricevuto, adesso = Date.now()) {
  if (quando(s, ricevuto) === null) return Infinity;
  return Math.max(0, adesso - ricevuto, adesso - quando(s, ricevuto)) / 1000;
}

// Perché adesso non si può comandare ("" = si può)
export function impedimento(c, adesso = Date.now()) {
  if (!c?.stato) return 'Telefono non collegato';
  const sit = situazione(c, adesso);
  if (sit.vecchi) return sit.testo;
  if (c.letti?.assenti) return c.letti.assenti;
  return c.stato.comandi ? '' : 'Comandi da remoto spenti: si accendono dal display o dal sito, in Impostazioni, Web app';
}

// Com'è messo il collegamento. c = { rete: 'collegato'|'assente'|'attesa'|'rifiutato', online: true|false|null, stato, ricevuto,
// e solo con il server: collegatoDa (ms), vietato (il server non fa leggere), riprendo (app tornata in primo piano) }
export function situazione(c, adesso = Date.now()) {
  if (c.rete === 'rifiutato') return { problema: true, vecchi: true, testo: 'Utente o password rifiutati' };
  if (c.rete === 'assente') {
    return { problema: true, vecchi: true, testo: navigator.onLine === false ? 'Telefono senza Internet' : 'Telefono non collegato al server' };
  }
  if (c.rete === 'attesa') return { problema: false, vecchi: true, testo: 'Collegamento in corso' };
  if (c.vietato) return { problema: true, vecchi: true, testo: 'Lettura non permessa' };
  if (c.online === false) return { problema: true, vecchi: true, testo: 'Centralina non collegata' };
  if (!c.stato) {
    return adesso - c.collegatoDa > NIENTE_S * 1000 ? { problema: true, vecchi: true, testo: 'Nessun dato' }
                                                   : { problema: false, vecchi: true, testo: 'In attesa dei dati' };
  }
  if (c.riprendo) return { problema: false, vecchi: true, testo: 'Aggiornamento in corso' };
  if (eta(c.stato, c.ricevuto, adesso) > VECCHI_S) return { problema: true, vecchi: true, testo: 'Dati vecchi' };
  return { problema: false, vecchi: false, testo: 'Centralina collegata' };
}

export function oraTesto(ms, adesso = Date.now()) {
  const d = new Date(ms), ora = d.toLocaleTimeString('it-IT', { hour12: false });
  return d.toDateString() === new Date(adesso).toDateString() ? ora : d.toLocaleDateString('it-IT') + ' ' + ora;
}
