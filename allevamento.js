// Pagina Allevamento: schermate di gabbie, soggetti e coppie. Le regole sono in registro.js.
// I dati arrivano dal foglio Google (foglio.js), oppure sono finti e restano solo in memoria.
import * as R from './registro.js';
import * as F from './foglio.js';
import { crea, icona, pillola } from './disegni.js';
import { datiFinti } from './allevamento-demo.js';

const $ = id => document.getElementById(id);
let dati = null;      // quelli mostrati: del foglio o finti
let demo = false;
const puoModificare = () => demo || F.puoScrivere();
let lato = 'SX', stagione = '';
const filtri = { testo: '', specie: '', sesso: '', anno: '', stato: 'Presente' };

// ---------------------------------------------------------------- pezzi

const scheda = (...dentro) => crea('div', 'c', ...dentro);
const riga = (nome, ...v) => crea('div', 'r', crea('span', '', nome), crea('span', '', ...(v.some(Boolean) ? v : ['da scrivere'])));
const link = (a, testo, classe = '') => { const l = crea('a', classe, testo); l.href = a; return l; };
const linkSoggetto = s => s ? link('#soggetti/' + s.id, R.anello(s)) : 'da scrivere';
const linkPosto = p => link('#gabbie/' + p, p);
const avviso = testo => crea('p', 'avviso_riga', testo);
const titolo = (indietro, testo, ...destra) => {
  const a = link(indietro, '', 'indietro');
  a.setAttribute('aria-label', 'Torna all\'elenco');
  a.append(icona('indietro'));
  return crea('div', 'titolo larga', a, crea('h2', '', testo), ...destra);
};
function pulsante(testo, fai, secondario = false) {
  const b = crea('button', 'azione' + (secondario ? ' secondaria' : ''), testo);
  b.type = 'button';
  b.addEventListener('click', fai);
  return b;
}
// Pulsante che cambia i dati: spento quando si vede solo una copia
function modifica(...a) {
  const b = pulsante(...a);
  b.dataset.modifica = '1';
  return b;
}
const SESSI = { M: 'Maschio', F: 'Femmina', '?': 'Da stabilire' };
const sesso = s => SESSI[s.sesso] ?? 'Sesso da correggere';
const STATI = { libera: ['Libera', 'grigio'], coppia: ['Coppia', 'viola'], singoli: ['Singoli', 'blu'] };
const pillolaStato = p => pillola(...STATI[R.statoPosto(dati, p)]);

// ---------------------------------------------------------------- finestra: campi, poi riepilogo, poi conferma

// campi: { k, nome, tipo: 'testo' | 'data' | 'scelta', v, voci: [[valore, scritta]], max, consigli }
let aperta = null;   // { campi: [campo, casella], operazione, argomenti, dopo, esito, scritti, richiesta, salvando, incerta }
function campo(c) {
  let i;
  if (c.tipo === 'scelta') {
    i = crea('select', '', ...c.voci.map(([v, t]) => { const o = crea('option', '', t); o.value = v; return o; }));
    i.value = c.v ?? '';
  } else {
    i = crea('input');
    i.type = c.tipo === 'data' ? 'date' : 'text';
    if (c.tipo === 'data') i.max = R.oggi(); else { i.maxLength = c.max ?? 60; i.autocomplete = 'off'; }
    i.value = c.v ?? '';
  }
  const etichetta = crea('label', '', c.nome, i);
  if (c.consigli) {   // si può scrivere anche un valore che non è nell'elenco
    const e = crea('datalist', '', ...c.consigli.map(t => { const o = crea('option'); o.value = t; return o; }));
    e.id = 'consigli_' + c.k;
    i.setAttribute('list', e.id);
    etichetta.append(e);
  }
  return [c, i, etichetta];
}
function apri(nome, operazione, campi, argomenti = a => a, dopo = null) {
  const fatti = campi.map(campo);
  aperta = { campi: fatti, operazione, argomenti, esito: null, dopo };
  $('modulo_titolo').textContent = nome;
  $('modulo_campi').replaceChildren(...fatti.map(f => f[2]));
  fase('campi');
  $('modulo').showModal();
  $('modulo').scrollTop = 0;
}
// quale: 'campi', 'riepilogo', 'invio' (si aspetta il foglio), 'riprova' (nessuna conferma dal foglio)
function fase(quale, errore = '') {
  const invio = quale === 'invio';
  $('modulo_errore').textContent = errore;
  $('modulo_campi').hidden = quale !== 'campi';
  $('riepilogo').hidden = quale === 'campi';
  $('modulo_no').disabled = $('modulo_si').disabled = invio;
  $('modulo_no').textContent = { campi: 'Annulla', riprova: 'Chiudi' }[quale] ?? 'Indietro';
  $('modulo_si').textContent = { campi: 'Continua', riepilogo: 'Conferma', invio: 'Salvataggio in corso...', riprova: 'Riprova' }[quale];
}
function chiudi() {
  const x = aperta;
  aperta = null;
  if ($('modulo').open) $('modulo').close();
  if (x?.incerta && !x.salvando) aggiorna();   // non si sa se è salvato: si guarda nel foglio
}
function concludi(x, scritta) {
  if (aperta === x) {
    chiudi();
    const dove = x.dopo?.(dati);
    if (dove && location.hash !== dove) history.replaceState(null, '', dove);
    vai();
  } else disegna();
  $('esito').textContent = scritta + x.esito.cosa[0];
}
async function conferma(x) {
  if (demo) {
    dati = x.esito.dati;
    return concludi(x, 'Fatto: ');
  }
  x.richiesta ??= F.richiesta(x.operazione, x.scritti, x.esito);   // "Riprova" manda la stessa, con lo stesso codice
  x.salvando = true;
  fase('invio');
  const r = await F.salva(x.richiesta);
  dati = F.stato.dati;
  if (r.ok) {
    x.salvando = x.incerta = false;
    return concludi(x, 'Salvato nel foglio: ');
  }
  if (aperta !== x) {   // finestra chiusa nel frattempo
    await aggiorna();
    $('esito').textContent = 'Salvataggio non confermato: controlla i dati';
    return;
  }
  if (!r.rileggi) {
    x.salvando = false;
    x.incerta = true;
    return fase('riprova', r.msg);
  }
  // Il foglio è cambiato: si rilegge e si ricontrolla tutto
  const letto = await aggiorna(), perche = r.msg.replace(': ricarica e ricontrolla', '');
  x.salvando = x.incerta = false;
  if (letto && x.operazione !== 'modificaSoggetto') {
    x.esito = x.richiesta = null;
    return fase('campi', perche + '. L\'ho appena riletto: controlla i campi e premi Continua');
  }
  chiudi();   // la scheda aperta ha ancora i valori di prima: si ricomincia da quelli nuovi
  vai();
  $('esito').textContent = 'Non salvato. ' + perche + (letto ? '. L\'ho appena riletto: rifai la modifica' : '');
}
$('modulo_form').addEventListener('submit', e => {
  e.preventDefault();
  if (!aperta || aperta.salvando) return;
  if (aperta.esito) return conferma(aperta);
  const a = Object.fromEntries(aperta.campi.map(([c, i]) => [c.k, i.value]));
  try {
    aperta.scritti = aperta.argomenti(a);
    aperta.esito = R.prepara(dati, aperta.operazione, aperta.scritti);
  } catch (errore) {
    $('modulo_errore').textContent = errore.message;
    return;
  }
  fase('riepilogo');
  $('riepilogo').replaceChildren(...aperta.esito.cosa.map(t => crea('p', '', t)), ...aperta.esito.avvisi.map(t => avviso('Attenzione: ' + t)));
  $('modulo').scrollTop = 0;
});
$('modulo_no').addEventListener('click', () => {
  if (!aperta?.esito || aperta.incerta) return chiudi();
  aperta.esito = null;
  fase('campi');
});
$('modulo').addEventListener('cancel', e => { if (aperta?.salvando) e.preventDefault(); });
// L'avviso "close" del browser può arrivare tardi, quando è già aperta un'altra finestra: serve solo per il tasto Esc
$('modulo').addEventListener('close', () => { if (!$('modulo').open) chiudi(); });
addEventListener('beforeunload', e => { if (aperta?.salvando) e.preventDefault(); });

// ---------------------------------------------------------------- voci delle tendine

const SCEGLI = ['', 'Scegli...'];
const vociPosti = () => [SCEGLI, ...R.tuttiPosti(dati).map(p => {
  const n = R.occupanti(dati, p).length;
  return [p, `${p} · ${n ? n + (n === 1 ? ' soggetto' : ' soggetti') : 'libera'}`];
})];
const perAnello = (a, b) => b.anno.localeCompare(a.anno) || a.numero.localeCompare(b.numero, 'it', { numeric: true }) || a.id.localeCompare(b.id);
const vociSoggetti = (filtro, prima) => [prima, ...dati.soggetti.filter(filtro).sort(perAnello)
  .map(s => [s.id, `${R.anello(s)} · ${s.specie}${s.posto ? ' · ' + s.posto : ''}`])];
const campoData = (nome = 'Data') => ({ k: 'data', nome, tipo: 'data', v: R.oggi() });
const campoNote = v => ({ k: 'note', nome: 'Note', v, max: 200 });

// ---------------------------------------------------------------- operazioni

function campiSoggetto(s) {
  const e = dati.elenchi, conAltro = (elenco, v) => elenco.includes(v) || !v ? elenco : [...elenco, v];
  return [
    { k: 'rna', nome: 'RNA', v: s.rna ?? e.mioRna, max: 8 },
    { k: 'anno', nome: 'Anno dell\'anello', v: s.anno ?? R.oggi().slice(0, 4), max: 4 },
    { k: 'numero', nome: 'Numero dell\'anello', v: s.numero, max: 8 },
    { k: 'diametro', nome: 'Diametro', tipo: 'scelta', v: s.diametro, voci: [['', 'Non scritto'], ...conAltro(e.diametri, s.diametro).map(x => [x, x + ' mm'])] },
    { k: 'specie', nome: 'Specie', tipo: 'scelta', v: s.specie, voci: [SCEGLI, ...e.specie.map(x => [x, x])] },
    { k: 'mutazione', nome: 'Mutazione', v: s.mutazione, consigli: e.mutazioni },
    { k: 'sesso', nome: 'Sesso', tipo: 'scelta', v: s.sesso ?? '?', voci: Object.entries(SESSI) },
    { k: 'nascita', nome: 'Data di nascita', tipo: 'data', v: s.nascita },
    { k: 'padre', nome: 'Padre', tipo: 'scelta', v: s.padre, voci: vociSoggetti(x => x.sesso !== 'F' && x.id !== s.id, ['', 'Sconosciuto']) },
    { k: 'madre', nome: 'Madre', tipo: 'scelta', v: s.madre, voci: vociSoggetti(x => x.sesso !== 'M' && x.id !== s.id, ['', 'Sconosciuta']) },
    { k: 'provenienza', nome: 'Provenienza', v: s.provenienza },
    campoNote(s.note),
  ];
}
const nuovoSoggetto = (posto = '') => apri('Nuovo soggetto', 'nuovoSoggetto',
  [...campiSoggetto({}), { k: 'posto', nome: 'Gabbia', tipo: 'scelta', v: posto, voci: vociPosti() }, campoData('Data di ingresso')],
  undefined, d => '#soggetti/' + d.soggetti.at(-1).id);
const modificaSoggetto = s => apri('Modifica soggetto', 'modificaSoggetto', campiSoggetto(s), a => ({ ...a, id: s.id }));
const sposta = s => apri('Sposta ' + R.anello(s), 'sposta',
  [{ k: 'posto', nome: 'Nuova gabbia', tipo: 'scelta', voci: vociPosti().filter(v => v[0] !== s.posto) }, campoData(), campoNote()], a => ({ ...a, id: s.id }));
const uscita = s => apri('Uscita di ' + R.anello(s), 'uscita',
  [{ k: 'tipo', nome: 'Motivo', tipo: 'scelta', voci: [SCEGLI, ['Cessione', 'Ceduto'], ['Decesso', 'Morto'], ['Fuga', 'Fuggito']] }, campoData(), campoNote()],
  a => ({ ...a, id: s.id }));

function nuovaCoppia(posto = '') {
  const libera = s => !R.coppieAperte(dati).some(c => c.femmina === s.id);
  apri('Nuova coppia', 'nuovaCoppia', [
    { k: 'stagione', nome: 'Stagione', v: R.oggi().slice(0, 4), max: 4 },
    { k: 'maschio', nome: 'Maschio', tipo: 'scelta', voci: vociSoggetti(s => R.presente(s) && s.sesso === 'M', SCEGLI) },
    { k: 'femmina', nome: 'Femmina (solo quelle non accoppiate)', tipo: 'scelta', voci: vociSoggetti(s => R.presente(s) && s.sesso === 'F' && libera(s), SCEGLI) },
    { k: 'posto', nome: 'Gabbia', tipo: 'scelta', v: posto, voci: vociPosti() }, campoData('Data di inizio'), campoNote(),
  ], undefined, d => { stagione = d.coppie.at(-1).stagione; return '#coppie'; });
}
const chiudiCoppia = c => apri('Chiudi la coppia ' + c.id, 'chiudiCoppia', [campoData('Data di fine')], a => ({ ...a, id: c.id }));

function dividi(g) {
  const dentro = R.occupanti(dati, g.id), meta = [SCEGLI, ['A', `${g.id}-A, metà sinistra`], ['B', `${g.id}-B, metà destra`]];
  // Una coppia senza nessuno dei due in gabbia va messa a mano
  const sole = R.coppieIn(dati, g.id).filter(c => !dentro.some(s => s.id === c.maschio || s.id === c.femmina));
  apri('Dividi ' + g.id, 'dividi', [
    ...dentro.map(s => ({ k: s.id, nome: `${R.anello(s)} · ${sesso(s)}`, tipo: 'scelta', voci: meta })),
    ...sole.map(c => ({ k: c.id, nome: 'Coppia ' + c.id, tipo: 'scelta', voci: meta })), campoData(),
  ], a => ({ id: g.id, data: a.data, meta: a }), () => `#gabbie/${g.id}-A`);
}
const unisci = g => apri('Unisci ' + g.id, 'unisci', [campoData()], a => ({ ...a, id: g.id }), () => '#gabbie/' + g.id);

// ---------------------------------------------------------------- Gabbie

function riquadro(p) {
  const [stato, colore] = STATI[R.statoPosto(dati, p)], dentro = R.occupanti(dati, p), max = dentro.length > 3 ? 2 : 3;
  const a = crea('a', 'posto ' + colore, crea('strong', '', p),
    ...dentro.slice(0, max).map(s => crea('span', '', `${s.sesso} ${s.numero}`)),
    dentro.length > max && crea('span', '', `+ altri ${dentro.length - max}`), crea('small', '', stato));
  a.href = '#gabbie/' + p;
  a.setAttribute('aria-label', `${p}, ${stato}${dentro.length ? ': ' + dentro.map(s => `${sesso(s)} ${s.numero}`).join(', ') : ''}`);
  return a;
}
function mappa() {
  const parti = [['SX', 'Lato sinistro'], ['DX', 'Lato destro']].map(([l, nome]) => {
    const sue = dati.gabbie.filter(g => g.lato === l && g.attiva).sort((a, b) => a.fila - b.fila || a.colonna - b.colonna);
    const colonne = Math.max(...sue.map(g => g.colonna));
    return crea('section', 'lato' + (l === lato ? ' scelto' : ''), crea('h2', '', nome),
      crea('div', 'file ' + (colonne === 2 ? 'due_col' : 'tre_col'), ...sue.map(g => crea('div', 'gabbione', ...R.posti(g).map(riquadro)))));
  });
  const scelta = crea('div', 'lati', ...['SX', 'DX'].map(l => {
    const b = crea('button', '', l === 'SX' ? 'SX · sinistra' : 'DX · destra');
    b.type = 'button';
    b.setAttribute('aria-pressed', l === lato);
    b.addEventListener('click', () => { lato = l; disegna(); document.querySelector('.lati [aria-pressed=true]').focus(); });
    return b;
  }));
  const conta = { libera: 0, coppia: 0, singoli: 0 };
  R.tuttiPosti(dati).forEach(p => { conta[R.statoPosto(dati, p)]++; });
  return [scelta, crea('div', 'mappa', ...parti),
    crea('div', 'legenda_g', ...Object.entries(conta).map(([s, n]) => pillola(`${STATI[s][0]}: ${n}`, STATI[s][1])))];
}
function paginaPosto(p) {
  const g = R.gabbiaDi(dati, p), dentro = R.occupanti(dati, p), coppie = R.coppieIn(dati, p);
  lato = g.lato;
  const altra = R.posti(g).find(x => x !== p);
  return [titolo('#gabbie', p, pillolaStato(p)),
    scheda(crea('h2', '', 'Chi c\'è'),
      ...(dentro.length ? dentro.map(s => riga(`${sesso(s)}, ${s.specie}`, linkSoggetto(s))) : [crea('p', 'nota', 'Nessuno')]),
      ...coppie.map(c => riga('Coppia', link('#coppie', `${c.id}, dal ${R.dataIt(c.inizio)}`)))),
    scheda(crea('h2', '', 'Gabbione'),
      riga('Posizione', `lato ${g.lato === 'SX' ? 'sinistro' : 'destro'}, fila ${g.fila}, colonna ${g.colonna}`),
      riga('Misure', `${g.divisa ? g.larghezza / 2 : g.larghezza} × ${g.altezza} cm`),
      riga('Diviso', ...(altra ? ['sì, altra metà ', linkPosto(altra)] : ['no']))),
    crea('div', 'azioni riga_azioni', modifica('Nuovo soggetto', () => nuovoSoggetto(p)), modifica('Nuova coppia', () => nuovaCoppia(p)),
      g.divisa ? modifica('Unisci le metà', () => unisci(g), true) : modifica('Dividi in due', () => dividi(g), true))];
}

// ---------------------------------------------------------------- Soggetti

function elencoSoggetti() {
  const cerca = filtri.testo.trim().toLowerCase();
  const trovati = dati.soggetti.filter(s => (!cerca || R.anello(s).toLowerCase().includes(cerca)) &&
    ['specie', 'sesso', 'anno', 'stato'].every(k => !filtri[k] || s[k] === filtri[k])).sort(perAnello);
  return [crea('p', 'nota', trovati.length === 1 ? '1 soggetto' : `${trovati.length} soggetti`), ...trovati.map(s => {
    const a = crea('a', 'voce_lista', crea('span', '', crea('strong', '', R.anello(s)),
      crea('small', '', [s.specie, s.mutazione, sesso(s)].filter(Boolean).join(' · '))),
      R.doppi(dati, s).length > 0 && pillola('Anello doppio', 'ambra'), pillola(s.posto || s.stato, s.posto ? 'blu' : 'grigio'));
    a.href = '#soggetti/' + s.id;
    return a;
  })];
}
function paginaSoggetti() {
  const lista = crea('div', 'lista', ...elencoSoggetti());
  const aggiorna = () => lista.replaceChildren(...elencoSoggetti());
  const cerca = crea('input');
  Object.assign(cerca, { type: 'search', value: filtri.testo, placeholder: 'es. 015', autocomplete: 'off' });
  cerca.addEventListener('input', () => { filtri.testo = cerca.value; aggiorna(); });
  const valori = k => [...new Set(dati.soggetti.map(s => s[k]))].sort();
  const tendina = (k, nome, voci) => {
    const [, i, e] = campo({ k, nome, tipo: 'scelta', v: filtri[k], voci });
    i.addEventListener('change', () => { filtri[k] = i.value; aggiorna(); });
    return e;
  };
  return [crea('div', 'azioni riga_azioni', modifica('Nuovo soggetto', () => nuovoSoggetto())),
    crea('div', 'modulo filtri', crea('label', 'cerca', 'Cerca per anello', cerca),
      tendina('specie', 'Specie', [['', 'Tutte'], ...valori('specie').map(x => [x, x])]),
      tendina('sesso', 'Sesso', [['', 'Tutti'], ...Object.entries(SESSI)]),
      tendina('anno', 'Anno', [['', 'Tutti'], ...valori('anno').reverse().map(x => [x, x])]),
      tendina('stato', 'Stato', [['', 'Tutti'], ...['Presente', 'Ceduto', 'Morto', 'Fuggito'].map(x => [x, x])])),
    lista];
}
function paginaSoggetto(s) {
  const gruppo = (nome, righe) => scheda(crea('h2', '', nome), ...(righe.length ? righe : [crea('p', 'nota', 'Nessuno')]));
  const doppi = R.doppi(dati, s), movimenti = dati.movimenti.filter(m => m.soggetto === s.id).reverse();
  return [titolo('#soggetti', R.anello(s), pillola(s.stato, R.presente(s) ? 'verde' : 'grigio')),
    ...(doppi.length ? [crea('div', 'c larga', avviso('Anello doppio: lo stesso anello è scritto anche per '), ...doppi.map(x => link('#soggetti/' + x.id, `${x.specie}, ${x.posto || x.stato}`)))] : []),
    scheda(crea('h2', '', 'Scheda'), riga('Specie', s.specie), riga('Mutazione', s.mutazione), riga('Sesso', sesso(s)),
      riga('Nascita', R.dataIt(s.nascita)), riga('Diametro', s.diametro && s.diametro + ' mm'),
      riga('Gabbia', s.posto ? linkPosto(s.posto) : 'nessuna'), riga('Provenienza', s.provenienza), s.note ? riga('Note', s.note) : null),
    gruppo('Famiglia', [riga('Padre', linkSoggetto(R.soggetto(dati, s.padre))), riga('Madre', linkSoggetto(R.soggetto(dati, s.madre))),
      ...R.fratelli(dati, s).map(([x, tipo]) => riga(tipo === 'fratello' ? 'Fratello' : 'Mezzo fratello', linkSoggetto(x))),
      ...R.figli(dati, s.id).map(x => riga('Figlio', linkSoggetto(x)))]),
    gruppo('Movimenti', movimenti.map(m => riga(R.dataIt(m.data), [m.tipo, [m.da, m.a].filter(Boolean).join(' → '), m.note].filter(Boolean).join(', ')))),
    crea('div', 'azioni riga_azioni', R.presente(s) && modifica('Sposta', () => sposta(s)), modifica('Modifica', () => modificaSoggetto(s), true),
      R.presente(s) && modifica('Uscita', () => uscita(s), true))];
}

// ---------------------------------------------------------------- Coppie

function schedaCoppia(c) {
  const m = R.soggetto(dati, c.maschio), f = R.soggetto(dati, c.femmina), parenti = m && f && R.parentela(dati, m, f);
  const ibridi = m && f && m.specie !== f.specie;
  const altre = c.fine ? [] : R.coppieAperte(dati).filter(x => x.maschio === c.maschio && x.id !== c.id);
  return scheda(crea('div', 'testata', crea('h2', '', 'Coppia ' + c.id), pillola(c.fine ? 'Chiusa' : 'Aperta', c.fine ? 'grigio' : 'verde')),
    riga('Maschio', linkSoggetto(m)), riga('Femmina', linkSoggetto(f)),
    riga('Specie', ibridi ? `${m.specie} × ${f.specie}` : (m ?? f)?.specie),
    riga('Gabbia', c.fine ? c.posto : linkPosto(c.posto)), riga('Inizio', R.dataIt(c.inizio)), c.fine ? riga('Fine', R.dataIt(c.fine)) : null,
    c.note ? riga('Note', c.note) : null,
    ibridi && avviso('Specie diverse: i nati sono ibridi'), parenti && avviso('Sono parenti: ' + parenti),
    altre.length > 0 && avviso('Il maschio è anche in ' + altre.map(x => x.id).join(', ')),
    !c.fine && [m, f].some(s => s && s.posto !== c.posto) && avviso('Non sono tutti e due in ' + c.posto),
    !c.fine && crea('div', 'azioni', modifica('Chiudi la coppia', () => chiudiCoppia(c), true)));
}
function paginaCoppie() {
  const stagioni = [...new Set(dati.coppie.map(c => c.stagione))].sort().reverse();
  if (!stagioni.includes(stagione)) stagione = stagioni[0] ?? '';
  const [, i, e] = campo({ k: 'stagione', nome: 'Stagione', tipo: 'scelta', v: stagione, voci: stagioni.map(x => [x, x]) });
  i.addEventListener('change', () => { stagione = i.value; disegna(); });
  return [crea('div', 'azioni riga_azioni', modifica('Nuova coppia', () => nuovaCoppia())), crea('div', 'modulo larga', e),
    ...dati.coppie.filter(c => c.stagione === stagione).map(schedaCoppia)];
}

// ---------------------------------------------------------------- Foglio

// Sui telefoni si apre "Condividi", che funziona anche con l'app installata; sul PC si scarica
async function esporta(nome, testo, tipo) {
  const file = new File([testo], `${nome} ${F.stato.letto.slice(0, 10)}.${tipo === 'text/csv' ? 'csv' : 'json'}`, { type: tipo });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { return await navigator.share({ files: [file] }); } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = link(URL.createObjectURL(file), '');
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
function paginaFoglio() {
  if (demo) return [scheda(crea('h2', '', 'Dati finti'), crea('p', 'nota', 'Premi "Esci" in alto per collegare il foglio vero.'))];
  const { segnalazioni } = F.stato, tabelle = { soggetti: 'Soggetti', gabbie: 'Gabbie', coppie: 'Coppie', movimenti: 'Movimenti' };
  return [
    scheda(crea('h2', '', 'Da controllare nel foglio'),
      ...(segnalazioni.length ? segnalazioni.map(avviso) : [crea('p', 'nota', 'Niente: nell\'ultima lettura era tutto a posto')])),
    scheda(crea('h2', '', 'Esporta'), crea('p', 'nota', `Dati letti il ${quando()}. CSV si apre con Excel, JSON contiene tutto.`),
      crea('div', 'azioni', ...Object.entries(tabelle).map(([k, nome]) => pulsante(nome + ' CSV', () => esporta('Registro ' + k, F.csv(dati, k), 'text/csv'), true)),
        pulsante('Tutto JSON', () => esporta('Registro allevamento', F.json({ ...F.stato, dati }), 'application/json'), true))),
    scheda(crea('h2', '', 'Questo telefono'),
      crea('p', 'nota', '"Dimentica" toglie dal telefono indirizzo, chiave e copia del registro. Il foglio non cambia.'),
      crea('div', 'azioni', pulsante('Dimentica', () => {
        if (!confirm('Togliere da questo telefono indirizzo, chiave e copia del registro?')) return;
        F.dimentica();
        dati = null;
        vai();
      }, true))),
  ];
}

// ---------------------------------------------------------------- da dove arrivano i dati

function quando() {
  const [giorno, ora] = F.stato.letto.split(' ');
  return ora ? `${giorno.split('-').reverse().slice(0, 2).join('/')} alle ${ora}` : '';
}
function fonte() {
  const { leggendo, problema, segnalazioni, fresco } = F.stato, vecchi = !F.puoScrivere();
  $('demo').hidden = !demo;
  $('fonte').hidden = demo || !F.collegato();
  $('primo_avvio').hidden = demo || F.collegato();
  $('menu').hidden = !demo && !F.collegato();
  $('fonte').classList.toggle('vecchi', vecchi);
  $('fonte_testo').textContent = leggendo ? (dati ? `Copia del ${quando()}. ` : '') + 'Lettura dal foglio in corso...'
    : !vecchi ? `Letto dal foglio il ${quando()}` + (segnalazioni.length ? `. Da controllare: ${segnalazioni.length}, vedi Foglio` : '')
    : `${dati ? `Copia del ${quando()}, modifiche disattivate` : 'Nessun dato'}. ${fresco ? 'Telefono senza Internet' : problema}`;
  $('aggiorna').disabled = leggendo;
  document.querySelectorAll('[data-modifica]').forEach(b => { b.disabled = !puoModificare(); });
}
async function aggiorna() {
  const prima = JSON.stringify(dati), lettura = F.leggi();
  fonte();
  const letto = await lettura;
  if (demo || !F.collegato()) return false;
  dati = F.stato.dati;
  if (JSON.stringify(dati) !== prima || location.hash === '#foglio') disegna(); else fonte();
  return letto;
}
$('aggiorna').addEventListener('click', () => { $('esito').textContent = ''; aggiorna(); });
addEventListener('online', fonte);
addEventListener('offline', fonte);

$('accesso').addEventListener('submit', async e => {
  e.preventDefault();
  const f = e.target.elements;
  if ($('collega').disabled) return;
  $('collega').disabled = $('vedi_demo').disabled = true;
  $('collega').textContent = 'Collegamento in corso...';
  $('accesso_errore').textContent = '';
  const errore = await F.entra({ indirizzo: f.indirizzo.value, chiave: f.chiave.value }, f.ricorda.checked);
  $('collega').disabled = $('vedi_demo').disabled = false;
  $('collega').textContent = 'Collega';
  $('accesso_errore').textContent = errore;
  if (errore) return;
  e.target.reset();
  dati = F.stato.dati;
  vai();
});
$('vedi_demo').addEventListener('click', () => { demo = true; dati = datiFinti(); vai(); });
$('esci_demo').addEventListener('click', () => { demo = false; dati = F.stato.dati; vai(); });

// ---------------------------------------------------------------- cambio di pagina

function disegna() {
  const [pagina, id] = location.hash.slice(1).split('/');
  fonte();
  if (!dati) return $('vista').replaceChildren();
  const s = pagina === 'soggetti' && R.soggetto(dati, id);
  $('vista').replaceChildren(...(s ? paginaSoggetto(s) : pagina === 'soggetti' ? paginaSoggetti() : pagina === 'coppie' ? paginaCoppie() : pagina === 'foglio' ? paginaFoglio()
    : R.tuttiPosti(dati).includes(id) ? paginaPosto(id) : mappa()));
  const voce = ['soggetti', 'coppie', 'foglio'].includes(pagina) ? pagina : 'gabbie';
  document.querySelectorAll('nav a').forEach(a => {
    if (a.hash === '#' + voce) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
}
function vai() {
  if ($('modulo').open && !aperta?.salvando) chiudi();
  $('esito').textContent = '';
  disegna();
  scrollTo(0, 0);
}
addEventListener('hashchange', vai);
F.avvia();
dati = F.stato.dati;
vai();
if (F.collegato()) aggiorna();
