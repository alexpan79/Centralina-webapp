// Script del foglio "Registro allevamento". Si installa come spiegato in INSTALLAZIONE.md.
// Qui non ci sono segreti: la chiave la crea lo script e resta nelle sue Proprietà.

const FUSO = 'Europe/Rome';
const STATI = ['Presente', 'Ceduto', 'Morto', 'Fuggito'];
const TIPI = ['Ingresso', 'Spostamento', 'Cessione', 'Decesso', 'Fuga'];

// Schede e colonne: [intestazione, nome nei dati, tipo].
// codice = testo esatto (015 resta 015), testo = scritto liberamente, data, numero, sino = Sì/No
const SCHEDE = {
  Soggetti: { tabella: 'soggetti', id: /^U\d{4,}$/, colonne: [['ID', 'id', 'codice'], ['RNA', 'rna', 'codice'], ['Anno', 'anno', 'codice'],
    ['Numero', 'numero', 'codice'], ['Diametro', 'diametro', 'codice'], ['Specie', 'specie', 'testo'], ['Mutazione', 'mutazione', 'testo'],
    ['Sesso', 'sesso', 'codice'], ['Data nascita', 'nascita', 'data'], ['ID padre', 'padre', 'codice'], ['ID madre', 'madre', 'codice'],
    ['Genitori certi', 'certi', 'sino'], ['ID covata', 'covata', 'codice'], ['ID affido', 'affido', 'codice'], ['Posto', 'posto', 'codice'],
    ['Stato', 'stato', 'codice'], ['Provenienza', 'provenienza', 'testo'], ['Note', 'note', 'testo']] },
  Gabbie: { tabella: 'gabbie', id: /^[SD]\d\d$/, colonne: [['ID', 'id', 'codice'], ['Lato', 'lato', 'codice'], ['Fila', 'fila', 'numero'],
    ['Colonna', 'colonna', 'numero'], ['Larghezza cm', 'larghezza', 'numero'], ['Altezza cm', 'altezza', 'numero'], ['Divisa', 'divisa', 'sino'],
    ['Attiva', 'attiva', 'sino'], ['Note', 'note', 'testo']] },
  Coppie: { tabella: 'coppie', id: /^C\d{3,}$/, colonne: [['ID', 'id', 'codice'], ['Stagione', 'stagione', 'codice'], ['ID maschio', 'maschio', 'codice'],
    ['ID femmina', 'femmina', 'codice'], ['Posto', 'posto', 'codice'], ['Data inizio', 'inizio', 'data'], ['Data fine', 'fine', 'data'], ['Note', 'note', 'testo']] },
  Movimenti: { tabella: 'movimenti', id: /^M\d{4,}$/, colonne: [['ID', 'id', 'codice'], ['Data', 'data', 'data'], ['ID soggetto', 'soggetto', 'codice'],
    ['Tipo', 'tipo', 'codice'], ['Da', 'da', 'codice'], ['A', 'a', 'codice'], ['Note', 'note', 'testo']] },
};
const ELENCHI = [['Specie', 'testo'], ['Giorni speratura', 'numero'], ['Giorni cova', 'numero'], ['Giorni anellatura', 'numero'],
  ['Mutazioni', 'testo'], ['Diametri', 'codice'], ['Stati', 'codice'], ['Tipi di movimento', 'codice'], ['Mio RNA', 'codice']];
// Scheda tecnica: una riga per ogni salvataggio, scritta prima di toccare i dati
const OPERAZIONI = ['Quando', 'Codice', 'Operazione', 'Esito', 'Richiesta', 'Cambi', 'Risposta'];

const schedaDi = tabella => Object.keys(SCHEDE).find(n => SCHEDE[n].tabella === tabella);
const proprieta = () => PropertiesService.getScriptProperties();
const libro = () => SpreadsheetApp.getActiveSpreadsheet();
let fuso = '';   // quello del foglio: letto una volta sola, serve a ogni data
const fusoFoglio = () => fuso || (fuso = libro().getSpreadsheetTimeZone());

// ---------------------------------------------------------------- richieste della web app

function doGet() { return rispondi({ ok: false, msg: 'Qui non c\'è niente da vedere' }); }

function doPost(e) {
  let r = null;
  try { r = JSON.parse(e.postData.contents); } catch (errore) { /* resta null */ }
  // Prima di tutto la chiave: senza, il foglio non viene nemmeno aperto
  const chiave = proprieta().getProperty('CHIAVE');
  if (!r || typeof r !== 'object' || !chiave || typeof r.chiave !== 'string' || r.chiave !== chiave) return rispondi({ ok: false, msg: 'Chiave non valida', chiave: false });
  return rispondi(protetta(() => {
    if (r.azione === 'leggi') return leggiPerApp();
    if (r.azione === 'esegui') return esegui(r);
    throw new Error('Azione sconosciuta');
  }));
}

const rispondi = o => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);

// Una richiesta alla volta. Gli errori diventano una risposta con la frase da mostrare
function protetta(fai, daMenu) {
  const blocco = LockService.getScriptLock();
  if (!blocco.tryLock(25000)) return { ok: false, msg: 'Il foglio è occupato: riprova fra poco' };
  try {
    return Object.assign({ ok: true }, fai());
  } catch (errore) {
    if (errore.name === 'Error') return Object.assign({ ok: false, msg: errore.message }, errore.altro);
    console.error(errore.stack);
    return { ok: false, msg: 'Errore dello script o di Google: riprova' + (daMenu ? `\n\n${errore.name}: ${errore.message}` : '') };
  } finally {
    SpreadsheetApp.flush();
    blocco.releaseLock();
  }
}
const errore = (msg, altro) => Object.assign(new Error(msg), { altro });

function leggiPerApp() {
  const s = leggiTutto();
  return { dati: s.dati, segnalazioni: s.segnalazioni, letto: Utilities.formatDate(new Date(), FUSO, 'yyyy-MM-dd HH:mm') };
}

// ---------------------------------------------------------------- scrittura

// r: { codice, operazione, argomenti, attesi: { cosa, avvisi }, visti: [{ tabella, id, riga }] }
// attesi è il riepilogo che l'utente ha confermato, visti sono le righe da cambiare com'erano quando l'app le ha lette
function esegui(r) {
  if (typeof r.codice !== 'string' || !/^[\w-]{16,64}$/.test(r.codice)) throw errore('Codice della richiesta non valido');
  const richiesta = JSON.stringify([r.operazione, r.argomenti]);
  let s = leggiTutto();
  const gia = trovaOperazione(r.codice);
  if (gia && gia.Richiesta !== richiesta) throw errore('Codice già usato per un\'altra richiesta');
  if (gia && gia.Esito === 'Fatto') return JSON.parse(gia.Risposta);   // stessa richiesta: stessa risposta, senza riscrivere
  s = completa(s);
  if (gia) {
    const ora = trovaOperazione(r.codice);
    if (ora.Esito === 'Fatto') return JSON.parse(ora.Risposta);
    throw errore('Questo salvataggio è rimasto a metà e nel frattempo i dati sono cambiati: guarda la scheda Operazioni del foglio', { rileggi: true });
  }

  const fatto = Regole.prepara(s.dati, r.operazione, r.argomenti);
  const cambi = Regole.cambiate(s.dati, fatto.dati);
  const visti = Array.isArray(r.visti) ? r.visti : [];
  const uguale = c => { const v = visti.find(x => x && x.tabella === c.tabella && x.id === c.id); return !!v && !!v.riga && stessaRiga(c.tabella, v.riga, c.prima); };
  const attesi = r.attesi || {};
  if (cambi.some(c => c.prima && !uguale(c)) || JSON.stringify([attesi.cosa, attesi.avvisi]) !== JSON.stringify([fatto.cosa, fatto.avvisi]))
    throw errore('Nel frattempo i dati del foglio sono cambiati: ricarica e ricontrolla', { rileggi: true });
  const doppia = cambi.find(c => s.doppi.includes(c.id));
  if (doppia) throw errore(`Nel foglio l'ID ${doppia.id} è scritto due volte: va sistemato a mano`);

  const risposta = { cosa: fatto.cosa, avvisi: fatto.avvisi, cambi: cambi.map(c => ({ tabella: c.tabella, riga: c.dopo })) };
  const testi = [richiesta, JSON.stringify(cambi), JSON.stringify(risposta)];
  if (testi.some(t => t.length > 45000)) throw errore('Operazione troppo grande');
  const f = scheda('Operazioni'), n = f.getLastRow() + 1;
  spazio(f, n);
  f.getRange(n, 1, 1, OPERAZIONI.length).setValues([[new Date(), r.codice, r.operazione, 'In corso', ...testi]]);
  SpreadsheetApp.flush();
  try {
    segnaUltimi(s.dati.ultimi, cambi);
    applica(cambi, s);
    segnaEsito(n, 'Fatto');
  } catch (guasto) {
    console.error(guasto.stack);
    throw errore('Il salvataggio si è interrotto a metà. Premi Riprova: lo script lo completa. La traccia è nella scheda Operazioni', { incompleto: true });
  }
  try { aggiornaRiepilogo(); } catch (guasto) { console.error(guasto.stack); }   // si può sempre rifare dal menu
  return risposta;
}

function trovaOperazione(codice) {
  const f = scheda('Operazioni'), n = f.getLastRow() - 1;
  if (n < 1) return null;
  const i = f.getRange(2, 2, n, 1).getValues().findIndex(v => String(v[0]) === codice);
  return i < 0 ? null : rigaOperazione(f, i + 2);
}
const rigaOperazione = (f, n) => Object.fromEntries(f.getRange(n, 1, 1, OPERAZIONI.length).getValues()[0].map((v, i) => [OPERAZIONI[i], v]));
const segnaEsito = (n, esito) => { scheda('Operazioni').getRange(n, 4).setValue(esito); SpreadsheetApp.flush(); };

// Finisce i salvataggi rimasti a metà. Se intanto le righe sono cambiate non le tocca e lo segna
function completa(s) {
  const f = scheda('Operazioni'), n = f.getLastRow() - 1;
  if (n < 1) return s;
  f.getRange(2, 4, n, 1).getValues().forEach((v, i) => {
    if (v[0] !== 'In corso') return;
    try {
      applica(JSON.parse(rigaOperazione(f, i + 2).Cambi), s);
      segnaEsito(i + 2, 'Fatto');
    } catch (guasto) {
      if (!guasto.altro || !guasto.altro.conflitto) throw guasto;
      segnaEsito(i + 2, 'Da controllare');
    }
    s = leggiTutto();
  });
  return s;
}

const stessaRiga = (tabella, a, b) => SCHEDE[schedaDi(tabella)].colonne.every(([, k]) => testo(a[k]) === testo(b[k]));
const testo = v => v === null || v === undefined ? '' : String(v);

// Controlla tutte le righe, poi scrive, poi rilegge. Una riga già scritta non si riscrive
function applica(cambi, s) {
  const trova = (st, c) => st.dati[c.tabella].find(r => r.id === c.id) || null;
  const daFare = cambi.filter(c => {
    const ora = trova(s, c);
    if (ora && stessaRiga(c.tabella, ora, c.dopo)) return false;
    if (ora ? c.prima && stessaRiga(c.tabella, ora, c.prima) : !c.prima) return true;
    throw errore(`${c.id} è cambiato`, { conflitto: true });
  });
  for (const c of daFare) {
    const nome = schedaDi(c.tabella), f = scheda(nome), pos = s.colonne[nome];
    if (c.prima) {   // solo le caselle cambiate
      for (const [t, k, tipo] of SCHEDE[nome].colonne)
        if (testo(c.prima[k]) !== testo(c.dopo[k])) f.getRange(s.righe[c.id], pos[t]).setValue(perFoglio(c.dopo[k], tipo));
    } else {
      const n = f.getLastRow() + 1;
      spazio(f, n);
      const larga = f.getLastColumn(), riga = Array(larga).fill('');
      for (const [t, k, tipo] of SCHEDE[nome].colonne) riga[pos[t] - 1] = perFoglio(c.dopo[k], tipo);
      f.getRange(n, 1, 1, larga).setValues([riga]);
    }
  }
  SpreadsheetApp.flush();
  const dopo = leggiTutto();
  for (const c of cambi) {
    const ora = trova(dopo, c);
    if (!ora || !stessaRiga(c.tabella, ora, c.dopo)) throw errore(`${c.id}: riletto diverso da quello scritto`);
  }
}

function segnaUltimi(ultimi, cambi) {
  const u = Object.assign({}, ultimi);
  for (const c of cambi) if (!c.prima && c.id[0] in u) u[c.id[0]] = Math.max(u[c.id[0]], Number(c.id.slice(1)));
  proprieta().setProperty('ULTIMI', JSON.stringify(u));
}

// ---------------------------------------------------------------- lettura del foglio

function scheda(nome) {
  const f = libro().getSheetByName(nome);
  if (!f) throw errore(`Nel foglio manca la scheda ${nome}: usa il menu Registro, Prepara il foglio`);
  return f;
}
const spazio = (f, n) => { const max = f.getMaxRows(); if (n > max) f.insertRowsAfter(max, 200); };

// Colonne cercate per intestazione: l'utente può spostarle o aggiungerne altre
function colonneDi(f, nomi) {
  const larga = f.getLastColumn(), scritte = larga ? f.getRange(1, 1, 1, larga).getDisplayValues()[0].map(t => t.trim()) : [];
  const pos = {};
  for (const t of nomi) {
    const i = scritte.indexOf(t);
    if (i < 0) throw errore(`Nella scheda ${f.getName()} manca la colonna "${t}"`);
    if (scritte.lastIndexOf(t) !== i) throw errore(`Nella scheda ${f.getName()} la colonna "${t}" c'è due volte`);
    pos[t] = i + 1;
  }
  return pos;
}

// Da dato a casella e viceversa. L'apostrofo dice a Google "è testo": =1+1 non diventa mai una formula
function perFoglio(v, tipo) {
  if (tipo === 'data') return v ? Utilities.parseDate(v, fusoFoglio(), 'yyyy-MM-dd') : '';
  if (tipo === 'sino') return v ? 'Sì' : 'No';
  if (tipo === 'numero') return v;
  return tipo === 'testo' && testo(v) ? '\'' + v : testo(v);
}
function daFoglio(valore, scritto, tipo) {   // undefined = non valido
  if (tipo === 'data') return valore === '' ? '' : valore instanceof Date ? Utilities.formatDate(valore, fusoFoglio(), 'yyyy-MM-dd') : undefined;
  if (tipo === 'numero') return typeof valore === 'number' ? valore : undefined;
  const t = scritto.replace(/\s+/g, ' ').trim();
  if (tipo === 'sino') return { 'sì': true, 'si': true, 'no': false, '': '' }[t.toLowerCase()];
  return t;
}

// { dati, righe: { ID: riga }, colonne, doppi, segnalazioni }. Le righe sbagliate si segnalano, non si correggono
function leggiTutto() {
  const s = { dati: { ultimi: Object.assign({ U: 0, C: 0, M: 0 }, JSON.parse(proprieta().getProperty('ULTIMI') || '{}')) }, righe: {}, colonne: {}, doppi: [], segnalazioni: [] };
  for (const nome in SCHEDE) {
    const { tabella, id, colonne } = SCHEDE[nome], f = scheda(nome), pos = s.colonne[nome] = colonneDi(f, colonne.map(c => c[0]));
    const n = f.getLastRow() - 1, tutte = s.dati[tabella] = [];
    if (n < 1) continue;
    const zona = f.getRange(2, 1, n, f.getLastColumn()), valori = zona.getValues(), scritti = zona.getDisplayValues();
    for (let i = 0; i < n; i++) {
      if (colonne.every(([t]) => scritti[i][pos[t] - 1].trim() === '')) continue;
      const riga = {}, dove = `${nome}, riga ${i + 2}`, sbagliate = [];
      for (const [t, k, tipo] of colonne) {
        riga[k] = daFoglio(valori[i][pos[t] - 1], scritti[i][pos[t] - 1], tipo);
        if (riga[k] === undefined) sbagliate.push(t);
        if (riga[k] === undefined || (tipo === 'sino' && riga[k] === '')) riga[k] = tipo === 'sino' ? k !== 'divisa' : tipo === 'numero' ? 0 : '';
      }
      if (!id.test(riga.id)) { s.segnalazioni.push(`${dove}: ID ${riga.id ? 'sbagliato' : 'mancante'}, riga non letta`); continue; }
      if (sbagliate.length) s.segnalazioni.push(`${dove} (${riga.id}): da controllare ${sbagliate.join(', ')}`);
      if (s.righe[riga.id]) { s.segnalazioni.push(`${dove}: ID ${riga.id} doppio, riga non letta`); s.doppi.push(riga.id); continue; }
      if (riga.id[0] in s.dati.ultimi && tabella !== 'gabbie') s.dati.ultimi[riga.id[0]] = Math.max(s.dati.ultimi[riga.id[0]], Number(riga.id.slice(1)));
      s.righe[riga.id] = i + 2;
      tutte.push(riga);
    }
  }
  s.dati.elenchi = leggiElenchi();
  controlla(s);
  return s;
}

function leggiElenchi() {
  const f = scheda('Elenchi'), pos = colonneDi(f, ELENCHI.map(c => c[0])), n = f.getLastRow() - 1;
  const righe = n < 1 ? [] : f.getRange(2, 1, n, f.getLastColumn()).getDisplayValues();
  const elenco = t => righe.map(r => r[pos[t] - 1].replace(/\s+/g, ' ').trim()).filter(Boolean);
  return { specie: elenco('Specie'), mutazioni: elenco('Mutazioni'), diametri: elenco('Diametri'), mioRna: elenco('Mio RNA')[0] || '' };
}

// Errori lasciati da modifiche a mano
function controlla(s) {
  const d = s.dati, posti = Regole.tuttiPosti(d), esiste = {}, anelli = {}, dillo = t => s.segnalazioni.push(t);
  d.soggetti.forEach(x => { esiste[x.id] = true; });
  for (const x of d.soggetti) {
    if (!STATI.includes(x.stato)) dillo(`${x.id}: stato "${x.stato}" sconosciuto`);
    if (!['M', 'F', '?'].includes(x.sesso)) dillo(`${x.id}: sesso da correggere (M, F o ?)`);
    if (Regole.presente(x) ? !posti.includes(x.posto) : x.posto) dillo(`${x.id}: il posto "${x.posto}" non va bene`);
    for (const k of ['padre', 'madre']) if (x[k] && !esiste[x[k]]) dillo(`${x.id}: ${k} ${x[k]} non trovato`);
    const a = Regole.anello(x).toUpperCase();
    if (anelli[a]) dillo(`Anello ${a} doppio: ${anelli[a]} e ${x.id}`); else anelli[a] = x.id;
  }
  for (const c of d.coppie) {
    if (!esiste[c.maschio] || !esiste[c.femmina]) dillo(`Coppia ${c.id}: maschio o femmina non trovato`);
    if (!c.fine && !posti.includes(c.posto)) dillo(`Coppia ${c.id}: il posto "${c.posto}" non va bene`);
  }
  if (s.segnalazioni.length > 100) s.segnalazioni = s.segnalazioni.slice(0, 100).concat('... e altre');
}

// ---------------------------------------------------------------- menu del foglio

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Registro')
    .addItem('Prepara il foglio', 'prepara')
    .addItem('Prova il foglio', 'provaFoglio')
    .addSeparator()
    .addItem('Controlla i dati', 'controllaDati')
    .addItem('Aggiorna il riepilogo', 'riepilogoDalMenu')
    .addItem('Fai una copia adesso', 'copiaDalMenu')
    .addSeparator()
    .addItem('Mostra la chiave', 'mostraChiave')
    .addItem('Cambia la chiave', 'cambiaChiave')
    .addToUi();
}
const mostra = (titolo, t) => { const ui = SpreadsheetApp.getUi(); ui.alert(titolo, t, ui.ButtonSet.OK); };
function dalMenu(titolo, fai) {
  const r = protetta(() => ({ msg: fai() }), true);   // la finestra si apre dopo, a foglio libero
  mostra(r.ok ? titolo : titolo + ': NON riuscito', r.msg);
}

function controllaDati() {
  dalMenu('Controllo dei dati', () => leggiTutto().segnalazioni.join('\n') || 'Tutto a posto');
}
function riepilogoDalMenu() { dalMenu('Riepilogo', () => { aggiornaRiepilogo(); return 'Riepilogo aggiornato'; }); }
function copiaDalMenu() { dalMenu('Copia', () => `Fatta e ricontrollata: "${copia()}", nella cartella "${CARTELLA}" di Drive`); }

const creaChiave = () => proprieta().setProperty('CHIAVE', (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '').slice(0, 40));
function mostraChiave() {
  const c = proprieta().getProperty('CHIAVE');
  mostra('Chiave della web app', c ? c + '\n\nChi ha questa chiave e l\'indirizzo può leggere e cambiare il registro: non mandarla a nessuno.' : 'Non c\'è ancora: usa prima "Prepara il foglio"');
}
function cambiaChiave() {
  const ui = SpreadsheetApp.getUi();
  if (ui.alert('Cambiare la chiave?', 'Tutti i telefoni restano fuori finché non scrivi la chiave nuova.', ui.ButtonSet.YES_NO) !== ui.Button.YES) return;
  creaChiave();
  mostraChiave();
}

// ---------------------------------------------------------------- preparazione: si può rilanciare, non cancella dati

function prepara() { dalMenu('Prepara il foglio', preparaFoglio); }

function preparaFoglio() {
  const ss = libro(), mancanti = [];
  ss.setSpreadsheetTimeZone(FUSO);
  fuso = '';
  ss.setSpreadsheetLocale('it_IT');
  const schedaPronta = (nome, colonne) => {
    const f = ss.getSheetByName(nome) || ss.insertSheet(nome, ss.getSheets().length);
    const scritte = f.getLastColumn() ? f.getRange(1, 1, 1, f.getLastColumn()).getDisplayValues()[0].map(t => t.trim()) : [];
    colonne.filter(([t]) => !scritte.includes(t)).forEach(([t]) => {   // colonne nuove in fondo, quelle che ci sono non si spostano
      const c = f.getLastColumn() + 1;
      if (c > f.getMaxColumns()) f.insertColumnAfter(f.getMaxColumns());
      f.getRange(1, c).setNumberFormat('@').setValue(t);
      mancanti.push(`${nome}: ${t}`);
    });
    const pos = colonneDi(f, colonne.map(c => c[0]));
    const zona = t => f.getRange(2, pos[t], f.getMaxRows() - 1, 1);
    for (const [t, tipo] of colonne) zona(t).setNumberFormat({ data: 'dd/mm/yyyy', quando: 'dd/mm/yyyy hh:mm', numero: '0', testo: 'General' }[tipo] || '@');
    f.getRange(1, 1, 1, f.getLastColumn()).setFontWeight('bold');
    f.setFrozenRows(1);
    return { f, zona };
  };
  const regola = () => SpreadsheetApp.newDataValidation();
  const tendina = (zona, voci) => zona.setDataValidation(regola().requireValueInList(voci, true).setAllowInvalid(false).build());

  const elenchi = schedaPronta('Elenchi', ELENCHI);
  for (const [t, voci] of [['Stati', STATI], ['Tipi di movimento', TIPI]]) {
    const z = elenchi.zona(t);
    if (z.getValues().every(v => v[0] === '')) z.offset(0, 0, voci.length, 1).setValues(voci.map(v => [v]));
  }
  const pronte = {};
  for (const nome in SCHEDE) {
    const colonne = SCHEDE[nome].colonne.map(([t, , tipo]) => [t, tipo]);
    const { f, zona } = pronte[nome] = schedaPronta(nome, colonne);
    for (const [t, tipo] of colonne) {
      if (tipo === 'data') zona(t).setDataValidation(regola().requireDate().setAllowInvalid(false).build());
      if (tipo === 'sino') tendina(zona(t), ['Sì', 'No']);
    }
    proteggi(f, [f.getRange(1, 1, 1, f.getMaxColumns()), zona('ID')]);
  }
  const daElenco = (zona, t, libero) => zona.setDataValidation(regola().requireValueInRange(elenchi.zona(t), true).setAllowInvalid(libero).build());
  daElenco(pronte.Soggetti.zona('Specie'), 'Specie', false);
  daElenco(pronte.Soggetti.zona('Mutazione'), 'Mutazioni', true);
  daElenco(pronte.Soggetti.zona('Diametro'), 'Diametri', true);
  tendina(pronte.Soggetti.zona('Sesso'), ['M', 'F', '?']);
  tendina(pronte.Soggetti.zona('Stato'), STATI);
  tendina(pronte.Gabbie.zona('Lato'), ['SX', 'DX']);
  tendina(pronte.Movimenti.zona('Tipo'), TIPI);
  proteggi(elenchi.f, [elenchi.f.getRange(1, 1, 1, elenchi.f.getMaxColumns())]);

  const operazioni = schedaPronta('Operazioni', OPERAZIONI.map(t => [t, t === 'Quando' ? 'quando' : 'codice'])).f;
  proteggi(operazioni, null);
  operazioni.hideSheet();
  if (!ss.getSheetByName('Riepilogo')) ss.insertSheet('Riepilogo', ss.getSheets().length);
  proteggi(ss.getSheetByName('Riepilogo'), null);
  SpreadsheetApp.flush();

  const gabbie = aggiungiGabbie();
  aggiornaRiepilogo();
  if (!proprieta().getProperty('CHIAVE')) creaChiave();
  if (!ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'copiaSettimanale'))
    ScriptApp.newTrigger('copiaSettimanale').timeBased().onWeekDay(ScriptApp.WeekDay.SUNDAY).atHour(3).create();
  return `Foglio pronto. Gabbie aggiunte: ${gabbie}. Colonne aggiunte: ${mancanti.length}. Copia automatica: ogni domenica notte.`;
}

// I 20 gabbioni, tutti interi: si aggiungono solo quelli che mancano
function aggiungiGabbie() {
  const s = leggiTutto(), cambi = [];
  for (const [lato, colonne] of [['SX', 2], ['DX', 3]])
    for (let fila = 1; fila <= 4; fila++)
      for (let colonna = 1; colonna <= colonne; colonna++) {
        const id = lato[0] + fila + colonna;
        if (!s.righe[id]) cambi.push({ tabella: 'gabbie', id, prima: null, dopo: { id, lato, fila, colonna, larghezza: 120, altezza: 40, divisa: false, attiva: true, note: '' } });
      }
  applica(cambi, s);
  return cambi.length;
}

// Il proprietario del foglio può sempre scrivere: la protezione gli mostra un avviso prima
function proteggi(f, zone) {
  const NOME = 'Registro: di solito non si scrive qui';
  for (const tipo of [SpreadsheetApp.ProtectionType.RANGE, SpreadsheetApp.ProtectionType.SHEET])
    f.getProtections(tipo).filter(p => p.getDescription() === NOME).forEach(p => p.remove());
  (zone || [f]).forEach(z => z.protect().setDescription(NOME).setWarningOnly(true));
}

function aggiornaRiepilogo() {
  const { dati: d } = leggiTutto(), f = scheda('Riepilogo');
  const genitore = id => id ? Regole.anello(Regole.soggetto(d, id)) : '';
  const righe = d.soggetti.filter(Regole.presente).sort((a, b) => a.posto < b.posto ? -1 : a.posto > b.posto ? 1 : a.id < b.id ? -1 : 1)
    .map(x => [x.posto, Regole.anello(x), x.specie, x.mutazione, x.sesso, Regole.dataIt(x.nascita), genitore(x.padre), genitore(x.madre)]);
  const quando = Utilities.formatDate(new Date(), FUSO, 'dd/MM/yyyy HH:mm'), vuote = Array(6).fill('');
  const tutte = [[`Soggetti presenti: ${righe.length}`, `Aggiornato il ${quando}`, ...vuote], ['Posto', 'Anello', 'Specie', 'Mutazione', 'Sesso', 'Nascita', 'Padre', 'Madre'], ...righe];
  f.clearContents();
  spazio(f, tutte.length);
  f.getRange(1, 1, tutte.length, 8).setValues(tutte.map(r => r.map(v => perFoglio(v, 'testo'))));
  f.getRange(1, 1, 2, 8).setFontWeight('bold');
  f.setFrozenRows(2);
}

// ---------------------------------------------------------------- copia settimanale

// Il permesso chiesto a Google (drive.file) vale solo per i file creati da questo script: gli altri non li può toccare
const CARTELLA = 'Copie registro allevamento', TENUTE = 12;

function copiaSettimanale() {
  const r = protetta(() => ({ nome: copia() }));
  if (!r.ok) throw new Error(r.msg);   // così Google manda l'email di errore
}

function copia() {
  const p = proprieta(), cartella = cartellaCopie();
  const schede = [...Object.keys(SCHEDE), 'Elenchi'].map((nome, i) => {
    const f = scheda(nome);
    return { nome, id: i + 1001, righe: f.getRange(1, 1, f.getLastRow(), f.getLastColumn()).getValues() };
  });
  const nome = 'Registro allevamento ' + Utilities.formatDate(new Date(), FUSO, 'yyyy-MM-dd HH.mm');
  const file = Drive.Files.create({ name: nome, mimeType: 'application/vnd.google-apps.spreadsheet', parents: [cartella] }).id;
  try {
    const iniziale = Sheets.Spreadsheets.get(file, { fields: 'sheets.properties.sheetId' }).sheets[0].properties.sheetId;
    Sheets.Spreadsheets.batchUpdate({ requests: [
      { updateSpreadsheetProperties: { properties: { timeZone: FUSO, locale: 'it_IT' }, fields: 'timeZone,locale' } },
      ...schede.flatMap(s => [
        { addSheet: { properties: { sheetId: s.id, title: s.nome, gridProperties: { rowCount: s.righe.length + 1, columnCount: s.righe[0].length } } } },
        { updateCells: { start: { sheetId: s.id, rowIndex: 0, columnIndex: 0 }, fields: 'userEnteredValue,userEnteredFormat.numberFormat',
                         rows: s.righe.map(r => ({ values: r.map(casella) })) } },
      ]),
      { deleteSheet: { sheetId: iniziale } },
    ] }, file);
    // Una copia vale solo se riletta è uguale
    const rilette = Sheets.Spreadsheets.Values.batchGet(file, { ranges: schede.map(s => s.nome), valueRenderOption: 'UNFORMATTED_VALUE', dateTimeRenderOption: 'SERIAL_NUMBER' }).valueRanges;
    schede.forEach((s, i) => {
      const r = rilette[i].values || [];
      if (s.righe.some((x, n) => x.some((v, c) => String(grezzo(v)) !== testo((r[n] || [])[c])))) throw errore(`Copia diversa dal foglio nella scheda ${s.nome}`);
    });
  } catch (guasto) {
    Drive.Files.update({ trashed: true }, file);   // la copia non riuscita, appena creata qui
    throw guasto;
  }
  const copie = [...JSON.parse(p.getProperty('COPIE') || '[]'), file];
  p.setProperty('COPIE', JSON.stringify(copie));
  while (copie.length > TENUTE) {
    try { Drive.Files.update({ trashed: true }, copie[0]); } catch (guasto) { if (!sparito(guasto)) throw guasto; }   // già tolta a mano
    copie.shift();
    p.setProperty('COPIE', JSON.stringify(copie));
  }
  return nome;
}
const sparito = guasto => /not found|404/i.test(guasto.message);
function cartellaCopie() {
  const p = proprieta(), id = p.getProperty('CARTELLA');
  if (id) {
    try { if (!Drive.Files.get(id, { fields: 'trashed' }).trashed) return id; } catch (guasto) { if (!sparito(guasto)) throw guasto; }
  }
  const nuova = Drive.Files.create({ name: CARTELLA, mimeType: 'application/vnd.google-apps.folder' }).id;
  p.setProperty('CARTELLA', nuova);
  return nuova;
}
// Le date nei fogli Google sono i giorni passati dal 30/12/1899
function grezzo(v) {
  if (!(v instanceof Date)) return v;
  const [a, m, g] = Utilities.formatDate(v, fusoFoglio(), 'yyyy-MM-dd').split('-').map(Number);
  return Math.round((Date.UTC(a, m - 1, g) - Date.UTC(1899, 11, 30)) / 86400000);
}
function casella(v) {
  if (v === '') return {};
  if (v instanceof Date) return { userEnteredValue: { numberValue: grezzo(v) }, userEnteredFormat: { numberFormat: { type: 'DATE', pattern: 'dd/mm/yyyy' } } };
  if (typeof v === 'number') return { userEnteredValue: { numberValue: v } };
  if (typeof v === 'boolean') return { userEnteredValue: { boolValue: v } };
  return { userEnteredValue: { stringValue: String(v) } };
}

// ---------------------------------------------------------------- prova dentro Google, su una scheda provvisoria

function provaFoglio() {
  dalMenu('Prova del foglio', () => {
    const casi = [
      ...['015', '0150', '2026', '2,7', 'S12-A'].map(v => [v, 'codice', '@']),
      ...['=1+1', '+39 1', '-5', '@prova', '12/3', '2,4', '\'apice', '007'].map(v => [v, 'testo', 'General']),
      ...['2026-03-28', '2026-03-29', '2026-03-30', '2026-10-24', '2026-10-25', '2026-10-26'].map(v => [v, 'data', 'dd/mm/yyyy']),
      ...[true, false].map(v => [v, 'sino', '@']),
    ];
    const f = libro().insertSheet('Prova ' + Utilities.getUuid().slice(0, 8), libro().getSheets().length);
    try {
      casi.forEach(([v, tipo, formato], i) => f.getRange(i + 1, 1).setNumberFormat(formato).setValue(perFoglio(v, tipo)));
      SpreadsheetApp.flush();
      const zona = f.getRange(1, 1, casi.length, 1), valori = zona.getValues(), scritti = zona.getDisplayValues(), formule = zona.getFormulas();
      const male = casi.filter(([v, tipo], i) => formule[i][0] || daFoglio(valori[i][0], scritti[i][0], tipo) !== v)
        .map(([v, tipo]) => `${tipo} ${v}`);
      if (male.length) throw errore('Riletti diversi: ' + male.join('; '));
      return `Tutto a posto: ${casi.length} valori scritti e riletti uguali (015, testi con =, date del cambio dell'ora)`;
    } finally {
      libro().deleteSheet(f);   // solo la scheda creata qui sopra
    }
  });
}

// ================ REGOLE copiate da registro.js: non modificarle qui ================

const Regole = (() => {
// Regole del registro dell'allevamento: gabbie, soggetti, coppie e movimenti. Qui non c'è niente di grafico.
// Nomi e colonne sono quelli del foglio. Ogni operazione lavora su una copia dei dati e la restituisce solo se è tutta
// valida: { dati, cosa, avvisi }. Se qualcosa non va solleva un errore con la frase da mostrare.
// Le stesse regole girano anche nello script del foglio: dopo ogni modifica, python strumenti/regole_script.py

// ---------------------------------------------------------------- date: sempre AAAA-MM-GG, ora italiana

const oggi = () => Utilities.formatDate(new Date(), 'Europe/Rome', 'yyyy-MM-dd');
const dataIt = iso => iso ? iso.split('-').reverse().join('/') : '';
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

const soggetto = (d, id) => d.soggetti.find(s => s.id === id) ?? null;
const gabbia = (d, id) => d.gabbie.find(g => g.id === id) ?? null;
const coppia = (d, id) => d.coppie.find(c => c.id === id) ?? null;
const anello = s => s ? `${s.rna} ${s.anno} ${s.numero}` : 'sconosciuto';
const presente = s => s.stato === 'Presente';

// Posti di un gabbione: S11 intero, oppure S11-A (metà sinistra) e S11-B (metà destra)
const posti = g => g.divisa ? [g.id + '-A', g.id + '-B'] : [g.id];
const gabbiaDi = (d, posto) => gabbia(d, posto.replace(/-[AB]$/, ''));
const tuttiPosti = d => d.gabbie.filter(g => g.attiva).flatMap(posti);
const occupanti = (d, posto) => d.soggetti.filter(s => presente(s) && s.posto === posto);
const coppieAperte = d => d.coppie.filter(c => !c.fine);
const coppieIn = (d, posto) => coppieAperte(d).filter(c => c.posto === posto);
const statoPosto = (d, posto) => coppieIn(d, posto).length ? 'coppia' : occupanti(d, posto).length ? 'singoli' : 'libera';

const stessoAnello = (a, b) => a.numero.toUpperCase() === b.numero.toUpperCase() && a.anno === b.anno && a.rna.toUpperCase() === b.rna.toUpperCase();
const doppi = (d, s) => d.soggetti.filter(x => x.id !== s.id && stessoAnello(x, s));

const figli = (d, id) => d.soggetti.filter(s => s.padre === id || s.madre === id);
function fratelli(d, s) {   // [soggetto, 'fratello' o 'mezzo fratello']
  return d.soggetti.filter(x => x.id !== s.id).flatMap(x => {
    const p = !!s.padre && x.padre === s.padre, m = !!s.madre && x.madre === s.madre;
    return p || m ? [[x, p && m ? 'fratello' : 'mezzo fratello']] : [];
  });
}
function parentela(d, a, b) {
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

function prepara(dati, operazione, argomenti) {
  if (!Object.keys(OPERAZIONI).includes(operazione)) throw new Error('Operazione sconosciuta');
  const d = JSON.parse(JSON.stringify(dati)), cosa = [], avvisi = [];
  OPERAZIONI[operazione](d, pulisci(argomenti), cosa, avvisi);
  return { dati: d, cosa, avvisi };
}

// Righe nuove o cambiate fra due copie dei dati: [{ tabella, id, prima (null se nuova), dopo }]
const cambiate = (vecchi, nuovi) => ['gabbie', 'soggetti', 'coppie', 'movimenti'].flatMap(tabella => {
  const c = new Map(vecchi[tabella].map(r => [r.id, r]));
  return nuovi[tabella].filter(r => JSON.stringify(c.get(r.id)) !== JSON.stringify(r))
    .map(dopo => ({ tabella, id: dopo.id, prima: c.get(dopo.id) ?? null, dopo }));
});

return { oggi, dataIt, soggetto, gabbia, coppia, anello, presente, posti, gabbiaDi, tuttiPosti, occupanti, coppieAperte, coppieIn, statoPosto, doppi, figli, fratelli, parentela, prepara, cambiate };
})();
