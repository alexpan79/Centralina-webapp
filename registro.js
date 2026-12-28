// Regole del registro dell'allevamento: gabbie, soggetti, coppie e movimenti. Qui non c'è niente di grafico.
// Nomi e colonne sono quelli del foglio. Ogni operazione lavora su una copia dei dati e la restituisce solo se è tutta
// valida: { dati, cosa, avvisi }. Se qualcosa non va solleva un errore con la frase da mostrare.
// Le stesse regole girano anche nello script del foglio: dopo ogni modifica, python strumenti/regole_script.py

// ---------------------------------------------------------------- date: sempre AAAA-MM-GG, ora italiana

export const oggi = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Rome' }).format(new Date());
export const dataIt = iso => iso ? iso.split('-').reverse().join('/') : '';
function dataVera(iso) {
  if (!/^\d{4}-\d\d-\d\d$/.test(iso)) return false;
  const [a, m, g] = iso.split('-').map(Number), d = new Date(Date.UTC(a, m - 1, g));
  return a >= 1990 && d.getUTCMonth() === m - 1 && d.getUTCDate() === g;
}
function data(iso, nome) {
  if (!dataVera(iso)) throw new Error(`${nome}: data mancante o sbagliata`);
  if (iso > oggi()) throw new Error(`${nome}: è una data futura`);
  return iso;
}

// ---------------------------------------------------------------- ricerche

export const soggetto = (d, id) => d.soggetti.find(s => s.id === id) ?? null;
export const gabbia = (d, id) => d.gabbie.find(g => g.id === id) ?? null;
export const coppia = (d, id) => d.coppie.find(c => c.id === id) ?? null;
export const anello = s => s ? `${s.rna} ${s.anno} ${s.numero}` : 'sconosciuto';
export const presente = s => s.stato === 'Presente';

// Posti di un gabbione: S11 intero, oppure S11-A (metà sinistra) e S11-B (metà destra)
export const posti = g => g.divisa ? [g.id + '-A', g.id + '-B'] : [g.id];
export const gabbiaDi = (d, posto) => gabbia(d, posto.replace(/-[AB]$/, ''));
export const tuttiPosti = d => d.gabbie.filter(g => g.attiva).flatMap(posti);
export const occupanti = (d, posto) => d.soggetti.filter(s => presente(s) && s.posto === posto);
export const coppieAperte = d => d.coppie.filter(c => !c.fine);
export const coppieIn = (d, posto) => coppieAperte(d).filter(c => c.posto === posto);
export const statoPosto = (d, posto) => coppieIn(d, posto).length ? 'coppia' : occupanti(d, posto).length ? 'singoli' : 'libera';

const stessoAnello = (a, b) => a.numero.toUpperCase() === b.numero.toUpperCase() && a.anno === b.anno && a.rna.toUpperCase() === b.rna.toUpperCase();
export const doppi = (d, s) => d.soggetti.filter(x => x.id !== s.id && stessoAnello(x, s));

export const figli = (d, id) => d.soggetti.filter(s => s.padre === id || s.madre === id);
export function fratelli(d, s) {   // [soggetto, 'fratello' o 'mezzo fratello']
  return d.soggetti.filter(x => x.id !== s.id).flatMap(x => {
    const p = !!s.padre && x.padre === s.padre, m = !!s.madre && x.madre === s.madre;
    return p || m ? [[x, p && m ? 'fratello' : 'mezzo fratello']] : [];
  });
}
export function parentela(d, a, b) {
  if ([a.padre, a.madre].includes(b.id) || [b.padre, b.madre].includes(a.id)) return 'genitore e figlio';
  const f = fratelli(d, a).find(([x]) => x.id === b.id);
  return f ? (f[1] === 'fratello' ? 'fratelli' : 'mezzi fratelli') : '';
}

// ---------------------------------------------------------------- operazioni

// d.ultimi: ultimi numeri già usati secondo il foglio, così un ID non torna mai anche se una riga sparisce
const nuovoId = (d, tabella, lettera, cifre) =>
  lettera + String(Math.max(d.ultimi?.[lettera] ?? 0, ...d[tabella].map(r => Number(r.id.slice(1)))) + 1).padStart(cifre, '0');

function muovi(d, s, tipo, giorno, a, note = '') {
  d.movimenti.push({ id: nuovoId(d, 'movimenti', 'M', 4), data: giorno, soggetto: s.id, tipo, da: s.posto, a, note });
  s.posto = a;
}
function postoValido(d, posto) {
  if (!tuttiPosti(d).includes(posto)) throw new Error(posto ? `Il posto ${posto} non c'è` : 'Scegli la gabbia');
  return posto;
}
function vivo(d, id, nome) {
  const s = soggetto(d, id);
  if (!s) throw new Error(`${nome}: da scegliere`);
  if (!presente(s)) throw new Error(`${nome}: ${anello(s)} non è più presente`);
  return s;
}

// Controlla e copia nel soggetto i campi scritti a mano
function compila(d, s, a, avvisi) {
  const t = k => String(a[k] ?? '').trim();
  if (!/^[\p{L}\d]{1,8}$/u.test(t('rna'))) throw new Error('RNA: da 1 a 8 lettere o cifre');
  if (!/^\d{4}$/.test(t('anno')) || t('anno') < '1990' || t('anno') > oggi().slice(0, 4)) throw new Error('Anno dell\'anello: 4 cifre, non futuro');
  if (!/^[\p{L}\d]{1,8}$/u.test(t('numero'))) throw new Error('Numero dell\'anello: da 1 a 8 lettere o cifre');
  if (!d.elenchi.specie.includes(t('specie'))) throw new Error('Specie: da scegliere');
  if (!/^(\d{1,2}([.,]\d{1,2})?)?$/.test(t('diametro'))) throw new Error('Diametro: scrivi un numero, per esempio 2,7');
  if (!['M', 'F', '?'].includes(t('sesso'))) throw new Error('Sesso: da scegliere');
  if (t('nascita')) data(t('nascita'), 'Nascita');
  Object.assign(s, Object.fromEntries(['rna', 'anno', 'numero', 'diametro', 'specie', 'mutazione', 'sesso', 'nascita', 'padre', 'madre', 'provenienza', 'note']
    .map(k => [k, t(k)])));
  const doppio = doppi(d, s)[0];
  if (doppio) throw new Error(`L'anello ${anello(s)} c'è già (${doppio.specie}, ${doppio.stato.toLowerCase()})`);
  for (const [k, nome, no] of [['padre', 'Padre', 'F'], ['madre', 'Madre', 'M']]) {
    if (!s[k]) continue;
    const g = soggetto(d, s[k]);
    if (!g || g.id === s.id) throw new Error(`${nome}: non valido`);
    if (g.sesso === no) throw new Error(`${nome}: ${anello(g)} è ${no === 'F' ? 'una femmina' : 'un maschio'}`);
    if (g.sesso === '?') avvisi.push(`Il sesso di ${anello(g)} non è ancora scritto`);
    if (s.nascita && g.nascita && g.nascita >= s.nascita) throw new Error(`${nome}: ${anello(g)} è nato dopo`);
    if (figli(d, s.id).some(f => f.id === g.id)) throw new Error(`${nome}: ${anello(g)} è un figlio di questo soggetto`);
  }
  if (s.padre && s.padre === s.madre) throw new Error('Padre e madre sono lo stesso soggetto');
}

const OPERAZIONI = {
  nuovoSoggetto(d, a, cosa, avvisi) {
    const s = { id: nuovoId(d, 'soggetti', 'U', 4), certi: true, covata: '', affido: '', posto: '', stato: 'Presente' };
    compila(d, s, a, avvisi);
    postoValido(d, a.posto);
    if (occupanti(d, a.posto).length) avvisi.push(`In ${a.posto} c'è già qualcuno`);
    d.soggetti.push(s);
    muovi(d, s, 'Ingresso', data(a.data, 'Data di ingresso'), a.posto);
    if (s.nascita && a.data < s.nascita) throw new Error('La data di ingresso viene prima della nascita');
    cosa.push(`Nuovo soggetto ${anello(s)}, ${s.specie}`, `Gabbia: ${a.posto}`);
  },

  modificaSoggetto(d, a, cosa, avvisi) {
    const s = soggetto(d, a.id), prima = { ...s };
    if (!s) throw new Error('Soggetto non trovato');
    compila(d, s, a, avvisi);
    for (const c of d.coppie)
      if ((c.maschio === s.id && s.sesso !== 'M') || (c.femmina === s.id && s.sesso !== 'F'))
        throw new Error(`Il sesso non si può cambiare: è nella coppia ${c.id}`);
    for (const f of figli(d, s.id)) {
      if ((f.padre === s.id && s.sesso === 'F') || (f.madre === s.id && s.sesso === 'M')) throw new Error(`Il sesso non va d'accordo con il figlio ${anello(f)}`);
      if (s.nascita && f.nascita && s.nascita >= f.nascita) throw new Error(`Il figlio ${anello(f)} è nato prima`);
    }
    if (s.nascita && d.movimenti.some(m => m.soggetto === s.id && m.data < s.nascita)) throw new Error('Nascita: ci sono movimenti più vecchi');
    const NOMI = { rna: 'RNA', anno: 'Anno', numero: 'Numero', diametro: 'Diametro', specie: 'Specie', mutazione: 'Mutazione', sesso: 'Sesso',
                   nascita: 'Nascita', padre: 'Padre', madre: 'Madre', provenienza: 'Provenienza', note: 'Note' };
    const scritto = (k, v) => !v ? 'vuoto' : k === 'nascita' ? dataIt(v) : k === 'padre' || k === 'madre' ? anello(soggetto(d, v)) : v;
    for (const k in NOMI) if (prima[k] !== s[k]) cosa.push(`${NOMI[k]}: da ${scritto(k, prima[k])} a ${scritto(k, s[k])}`);
    if (!cosa.length) throw new Error('Non hai cambiato niente');
  },

  sposta(d, a, cosa, avvisi) {
    const s = vivo(d, a.id, 'Soggetto'), da = s.posto;
    postoValido(d, a.posto);
    if (a.posto === da) throw new Error(`È già in ${da}`);
    dopo(d, s, data(a.data, 'Data'));
    if (occupanti(d, a.posto).length) avvisi.push(`In ${a.posto} c'è già qualcuno`);
    for (const c of coppieAperte(d).filter(c => [c.maschio, c.femmina].includes(s.id) && c.posto !== a.posto))
      avvisi.push(`La coppia ${c.id} resta aperta in ${c.posto}`);
    muovi(d, s, 'Spostamento', a.data, a.posto, a.note);
    cosa.push(`Sposta ${anello(s)}`, `Da ${da} a ${a.posto}`);
  },

  // Cessione, decesso o fuga: il soggetto resta nel registro ed esce dalla gabbia
  uscita(d, a, cosa, avvisi) {
    const s = vivo(d, a.id, 'Soggetto'), stato = { Cessione: 'Ceduto', Decesso: 'Morto', Fuga: 'Fuggito' }[a.tipo];
    if (!stato) throw new Error('Motivo: da scegliere');
    dopo(d, s, data(a.data, 'Data'));
    for (const c of coppieAperte(d).filter(c => [c.maschio, c.femmina].includes(s.id))) {
      if (a.data < c.inizio) throw new Error(`La coppia ${c.id} è cominciata dopo questa data`);
      c.fine = a.data;
      avvisi.push(`Si chiude la coppia ${c.id}`);
    }
    cosa.push(`${a.tipo} di ${anello(s)}`, `Libera il posto ${s.posto}`);
    muovi(d, s, a.tipo, a.data, '', a.note);
    s.stato = stato;
  },

  dividi(d, a, cosa, avvisi) {   // a.meta: { ID soggetto o coppia: 'A' o 'B' }
    const g = gabbia(d, a.id);
    if (!g || g.divisa) throw new Error('Gabbione già diviso');
    const dentro = occupanti(d, g.id), coppie = coppieIn(d, g.id);
    data(a.data, 'Data');
    const meta = id => { const m = a.meta?.[id]; if (m !== 'A' && m !== 'B') throw new Error('Scegli la metà per tutti'); return `${g.id}-${m}`; };
    cosa.push(`Dividi ${g.id} in ${g.id}-A e ${g.id}-B`);
    for (const s of dentro) { dopo(d, s, a.data); muovi(d, s, 'Spostamento', a.data, meta(s.id), 'Gabbione diviso'); cosa.push(`${anello(s)} in ${s.posto}`); }
    for (const c of coppie) {   // la coppia sta dove sta la femmina, o il maschio se lei è altrove
      const chi = dentro.find(s => s.id === c.femmina) ?? dentro.find(s => s.id === c.maschio);
      c.posto = chi ? chi.posto : meta(c.id);
      cosa.push(`Coppia ${c.id} in ${c.posto}`);
      if (dentro.some(s => s.id === c.maschio && s.posto !== c.posto)) avvisi.push(`Maschio e femmina della coppia ${c.id} vanno in metà diverse`);
    }
    g.divisa = true;
  },

  unisci(d, a, cosa, avvisi) {
    const g = gabbia(d, a.id);
    if (!g || !g.divisa) throw new Error('Gabbione già intero');
    data(a.data, 'Data');
    const meta = posti(g);
    if (meta.every(p => statoPosto(d, p) !== 'libera')) avvisi.push('Sono occupate tutte e due le metà: si troveranno insieme');
    cosa.push(`Unisci ${meta.join(' e ')} in ${g.id}`);
    for (const p of meta) {
      for (const s of occupanti(d, p)) { dopo(d, s, a.data); muovi(d, s, 'Spostamento', a.data, g.id, 'Gabbione unito'); cosa.push(`${anello(s)} in ${g.id}`); }
      for (const c of coppieIn(d, p)) { c.posto = g.id; cosa.push(`Coppia ${c.id} in ${g.id}`); }
    }
    g.divisa = false;
  },

  nuovaCoppia(d, a, cosa, avvisi) {
    const m = vivo(d, a.maschio, 'Maschio'), f = vivo(d, a.femmina, 'Femmina');
    if (m.sesso !== 'M') throw new Error(`Maschio: ${anello(m)} non è segnato come maschio`);
    if (f.sesso !== 'F') throw new Error(`Femmina: ${anello(f)} non è segnata come femmina`);
    if (!/^20\d\d$/.test(a.stagione)) throw new Error('Stagione: scrivi l\'anno, per esempio 2027');
    postoValido(d, a.posto);
    data(a.data, 'Data di inizio');
    const sua = coppieAperte(d).find(c => c.femmina === f.id);
    if (sua) throw new Error(`La femmina ${anello(f)} è già nella coppia ${sua.id}, in ${sua.posto}`);
    for (const c of coppieAperte(d).filter(c => c.maschio === m.id)) avvisi.push(`Il maschio è già nella coppia ${c.id}, in ${c.posto}`);
    const p = parentela(d, m, f);
    if (p) avvisi.push(`Sono parenti: ${p}`);
    if (m.specie !== f.specie) avvisi.push(`Specie diverse: i nati saranno ibridi ${m.specie} × ${f.specie}`);
    for (const c of coppieIn(d, a.posto)) avvisi.push(`In ${a.posto} c'è già la coppia ${c.id}`);
    const altri = occupanti(d, a.posto).filter(s => s !== m && s !== f);
    if (altri.length) avvisi.push(`In ${a.posto} c'è anche ${altri.map(anello).join(', ')}`);
    const c = { id: nuovoId(d, 'coppie', 'C', 3), stagione: a.stagione, maschio: m.id, femmina: f.id, posto: a.posto, inizio: a.data, fine: '', note: (a.note ?? '').trim() };
    d.coppie.push(c);
    cosa.push(`Nuova coppia ${c.id}, stagione ${c.stagione}`, `Maschio ${anello(m)}`, `Femmina ${anello(f)}`, `Gabbia ${c.posto}`);
    for (const s of [m, f]) {
      dopo(d, s, a.data);
      if (s.posto === a.posto) continue;
      cosa.push(`${anello(s)} si sposta da ${s.posto}`);
      muovi(d, s, 'Spostamento', a.data, a.posto, `Coppia ${c.id}`);
    }
  },

  chiudiCoppia(d, a, cosa) {
    const c = coppia(d, a.id);
    if (!c || c.fine) throw new Error('Coppia già chiusa');
    if (data(a.data, 'Data di fine') < c.inizio) throw new Error('La fine viene prima dell\'inizio');
    c.fine = a.data;
    cosa.push(`Chiudi la coppia ${c.id}`, `Fine: ${dataIt(c.fine)}`, 'Maschio e femmina restano dove sono');
  },
};

// Un movimento non può venire prima dell'ultimo dello stesso soggetto
function dopo(d, s, giorno) {
  const ultimo = d.movimenti.filter(m => m.soggetto === s.id).map(m => m.data).sort().pop();
  if (ultimo && giorno < ultimo) throw new Error(`${anello(s)} ha già un movimento del ${dataIt(ultimo)}`);
}

// Solo testi, con gli spazi in ordine; 'meta' (di dividi) contiene altri testi
function pulisci(a) {
  if (!a || typeof a !== 'object' || Array.isArray(a)) throw new Error('Richiesta non valida');
  return Object.fromEntries(Object.entries(a).filter(([, v]) => v !== undefined).map(([k, v]) => {
    if (k === 'meta') return [k, pulisci(v)];
    if (typeof v === 'boolean') return [k, v];
    if (typeof v !== 'string' || v.length > 1000) throw new Error(`${k}: testo non valido`);
    return [k, v.replace(/\s+/g, ' ').trim()];
  }));
}

export function prepara(dati, operazione, argomenti) {
  if (!Object.keys(OPERAZIONI).includes(operazione)) throw new Error('Operazione sconosciuta');
  const d = JSON.parse(JSON.stringify(dati)), cosa = [], avvisi = [];
  OPERAZIONI[operazione](d, pulisci(argomenti), cosa, avvisi);
  return { dati: d, cosa, avvisi };
}

// Righe nuove o cambiate fra due copie dei dati: [{ tabella, id, prima (null se nuova), dopo }]
export const cambiate = (vecchi, nuovi) => ['gabbie', 'soggetti', 'coppie', 'movimenti'].flatMap(tabella => {
  const c = new Map(vecchi[tabella].map(r => [r.id, r]));
  return nuovi[tabella].filter(r => JSON.stringify(c.get(r.id)) !== JSON.stringify(r))
    .map(dopo => ({ tabella, id: dopo.id, prima: c.get(dopo.id) ?? null, dopo }));
});
