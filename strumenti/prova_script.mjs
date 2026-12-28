// Prove dello script del foglio con un Google finto, in memoria. Uso: node strumenti/prova_script.mjs
// Non prova Google vero: per quello ci sono "Prova il foglio" nel menu e strumenti/prova_collegamento.html
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import * as R from '../registro.js';

const codice = readFileSync(new URL('../apps-script/Codice.gs', import.meta.url), 'utf8');
let prove = 0;
const prova = (nome, fai) => { try { fai(); prove++; } catch (e) { console.error('NON RIUSCITA: ' + nome); throw e; } };

// ---------------------------------------------------------------- Google finto

function mondo() {
  const M = { schede: [], prop: {}, trigger: [], drive: {}, cestino: [], avvisi: [], letture: 0, bloccato: false, guastoFra: -1, giorno: null, uuid: 0, libero: true };
  const formatta = (d, tz, f) => {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d).map(x => [x.type, x.value]));
    return f.replace('yyyy', p.year).replace('MM', p.month).replace('dd', p.day).replace('HH', p.hour).replace('mm', p.minute);
  };
  const interpreta = (s, tz) => {   // mezzanotte di quel giorno in quel fuso
    const base = Date.parse(s + 'T00:00:00Z');
    for (let h = -14; h <= 14; h++) { const d = new C.Date(base + h * 3600000); if (formatta(d, tz, 'yyyy-MM-dd HH:mm') === s + ' 00:00') return d; }
    throw new Error('data ' + s);
  };
  // Quello che Google fa quando si scrive un valore in una casella
  const entra = (v, formato) => {
    if (typeof v !== 'string') return { v };
    if (v.startsWith('=')) return { v: '#ERRORE', formula: v };
    if (formato === '@') return { v };
    if (v.startsWith('\'')) return { v: v.slice(1) };
    if (/^[+-]?\d+(,\d+)?$/.test(v)) return { v: Number(v.replace(',', '.')) };
    if (/^\d+\/\d+$/.test(v)) return { v: new C.Date() };
    return { v };
  };
  class Scheda {
    constructor(nome) { this.nome = nome; this.c = []; this.f = []; this.max = 1000; this.maxCol = 26; this.prot = []; }
    getName() { return this.nome; } getMaxRows() { return this.max; } getMaxColumns() { return this.maxCol; }
    getLastRow() { let n = 0; this.c.forEach((r, i) => { if (r?.some(x => x && x.v !== '')) n = i + 1; }); return n; }
    getLastColumn() { let n = 0; this.c.forEach(r => r?.forEach((x, j) => { if (x && x.v !== '') n = Math.max(n, j + 1); })); return n; }
    insertRowsAfter(_, n) { this.max += n; } insertColumnAfter() { this.maxCol++; }
    setFrozenRows() {} hideSheet() { this.nascosta = true; } clearContents() { this.c = []; }
    getProtections() { return this.prot; } protect() { return protezione(this); }
    getRange(r, c, nr = 1, nc = 1) {
      assert.ok(r > 0 && c > 0 && nr > 0 && nc > 0 && r + nr - 1 <= this.max && c + nc - 1 <= this.maxCol, `zona fuori dalla scheda ${this.nome}: ${[r, c, nr, nc]}`);
      return new Zona(this, r, c, nr, nc);
    }
  }
  const protezione = (scheda) => {
    const p = { setDescription(d) { this.d = d; return this; }, getDescription() { return this.d; }, setWarningOnly() { return this; }, remove() { scheda.prot = scheda.prot.filter(x => x !== p); } };
    scheda.prot.push(p);
    return p;
  };
  class Zona {
    constructor(s, r, c, nr, nc) { Object.assign(this, { s, r, c, nr, nc }); }
    griglia(fai) { return C.Array.from({ length: this.nr }, (_, i) => C.Array.from({ length: this.nc }, (_, j) => fai(this.r - 1 + i, this.c - 1 + j))); }
    formato(i, j) { const f = this.s.f[j]; return this.s.prove?.[i]?.[j] ?? f ?? 'General'; }
    getValues() { M.letture++; return this.griglia((i, j) => this.s.c[i]?.[j]?.v ?? ''); }
    getFormulas() { return this.griglia((i, j) => this.s.c[i]?.[j]?.formula ?? ''); }
    getDisplayValues() { return this.griglia((i, j) => { const v = this.s.c[i]?.[j]?.v ?? ''; return Object.prototype.toString.call(v) === '[object Date]' ? formatta(v, M.tz, 'dd/MM/yyyy') : String(v); }); }
    setValues(v) {
      if (M.guastoFra === 0) { M.guastoFra = -1; const e = new C.Error('Service error'); e.name = 'Exception'; throw e; }
      if (M.guastoFra > 0) M.guastoFra--;
      assert.equal(v.length, this.nr); v.forEach(r => assert.equal(r.length, this.nc));
      this.griglia((i, j) => { (this.s.c[i] ??= [])[j] = entra(v[i - this.r + 1][j - this.c + 1], this.formato(i, j)); });
      return this;
    }
    setValue(v) { return this.setValues([[v]]); }
    setNumberFormat(f) { if (this.nr > 1) this.s.f[this.c - 1] = f; else ((this.s.prove ??= [])[this.r - 1] ??= [])[this.c - 1] = f; return this; }
    setFontWeight() { return this; } setDataValidation() { return this; }
    offset(r, c, nr, nc) { return new Zona(this.s, this.r + r, this.c + c, nr, nc); }
    protect() { return protezione(this.s); }
  }
  const libro = {
    getSheetByName: n => M.schede.find(s => s.nome === n) ?? null, getSheets: () => M.schede,
    insertSheet: n => { const s = new Scheda(n); M.schede.push(s); return s; }, deleteSheet: s => { M.schede = M.schede.filter(x => x !== s); },
    getSpreadsheetTimeZone: () => M.tz, setSpreadsheetTimeZone: t => { M.tz = t; }, setSpreadsheetLocale() {},
  };
  M.tz = 'America/New_York'; M.libro = libro;   // come un foglio nuovo con il fuso sbagliato
  const catena = new Proxy({}, { get: () => () => catena });
  const nonTrovato = () => { const e = new C.Error('File not found'); e.name = 'GoogleJsonResponseException'; throw e; };
  const C = vm.createContext({
    console: { error() {}, log() {} },
    SpreadsheetApp: { getActiveSpreadsheet: () => { M.aperto = true; return libro; }, flush() {}, newDataValidation: () => catena, ProtectionType: { RANGE: 1, SHEET: 2 },
      getUi: () => ({ alert: (t, m) => { M.avvisi.push([t, m]); return 'YES'; }, ButtonSet: {}, Button: { YES: 'YES' } }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => M.prop[k] ?? null, setProperty: (k, v) => { M.prop[k] = v; } }) },
    LockService: { getScriptLock: () => ({ tryLock: () => { if (M.bloccato) return false; assert.ok(M.libero, 'blocco preso due volte'); M.libero = false; return true; }, releaseLock: () => { M.libero = true; } }) },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: t => ({ setMimeType: () => t }) },
    ScriptApp: { WeekDay: {}, getProjectTriggers: () => M.trigger.map(n => ({ getHandlerFunction: () => n })),
      newTrigger: n => ({ timeBased: () => ({ onWeekDay: () => ({ atHour: () => ({ create: () => M.trigger.push(n) }) }) }) }) },
    Utilities: { getUuid: () => `${String(++M.uuid).padStart(8, '0')}-1111-4222-8333-abcdefabcdef`, parseDate: (s, tz) => interpreta(s, tz),
      formatDate: (d, tz, f) => formatta(d, tz, f) },
    Drive: { Files: {
      create: f => { const id = 'file' + (Object.keys(M.drive).length + 1); M.drive[id] = { ...f, schede: [] }; return { id }; },
      get: id => M.drive[id] ?? nonTrovato(),
      update: (f, id) => { if (!M.drive[id]) nonTrovato(); Object.assign(M.drive[id], f); if (f.trashed) M.cestino.push(id); } } },
    Sheets: { Spreadsheets: {
      get: () => ({ sheets: [{ properties: { sheetId: 0 } }] }),
      batchUpdate: ({ requests }, id) => { for (const q of requests) {
        if (q.addSheet) M.drive[id].schede.push({ ...q.addSheet.properties });
        if (q.updateCells) M.drive[id].schede.find(s => s.sheetId === q.updateCells.start.sheetId).righe = q.updateCells.rows; } },
      Values: { batchGet: (id, { ranges }) => ({ valueRanges: ranges.map(n => ({ values: M.drive[id].schede.find(s => s.title === n).righe
        .map(r => r.values.map(c => M.rovina ? 'x' : Object.values(c.userEnteredValue ?? { v: '' })[0])) })) }) } } },
  });
  vm.runInContext('globalThis.Date = Date; globalThis.Array = Array; globalThis.Error = Error;', C);
  vm.runInContext(codice, C);
  M.C = C;
  M.posta = corpo => JSON.parse(C.doPost({ postData: { contents: typeof corpo === 'string' ? corpo : JSON.stringify(corpo) } }));
  M.leggi = () => M.posta({ chiave: M.prop.CHIAVE, azione: 'leggi' });
  let n = 0;
  // Quello che farà l'app: legge, prepara con le stesse regole, manda riepilogo e righe viste
  M.richiesta = (operazione, argomenti, dati = M.leggi().dati) => {
    const e = R.prepara(dati, operazione, argomenti);
    return { chiave: M.prop.CHIAVE, azione: 'esegui', codice: 'codice-di-prova-' + ++n, operazione, argomenti, attesi: { cosa: e.cosa, avvisi: e.avvisi },
             visti: R.cambiate(dati, e.dati).filter(c => c.prima).map(c => ({ tabella: c.tabella, id: c.id, riga: c.prima })) };
  };
  M.fai = (op, a) => { const r = M.posta(M.richiesta(op, a)); assert.ok(r.ok, r.msg); return r; };
  M.scheda = nome => libro.getSheetByName(nome);
  M.colonna = (nome, t) => M.scheda(nome).c[0].findIndex(x => x.v === t);
  return M;
}
function pronto() {
  const M = mondo();
  M.C.prepara();
  assert.equal(M.avvisi.at(-1)[0], 'Prepara il foglio', M.avvisi.at(-1)[1]);
  const e = M.scheda('Elenchi');
  ['Cardellino', 'Verdone'].forEach((s, i) => { (e.c[i + 1] ??= [])[0] = { v: s }; });
  return M;
}
const G = '2026-10-01';
const primo = { rna: 'AB12', anno: '2024', numero: '015', diametro: '2,7', specie: 'Verdone', mutazione: 'Lutino', sesso: 'M', nascita: '2024-03-31', padre: '', madre: '', provenienza: '', note: '', posto: 'S11', data: '2024-10-27' };
const popolato = () => { const M = pronto(); M.fai('nuovoSoggetto', primo); M.fai('nuovoSoggetto', { ...primo, numero: '15', sesso: 'F' }); return M; };
const senzaScritture = (M, fai) => { const f = () => JSON.stringify(M.schede.filter(s => s.nome !== 'Operazioni').map(s => s.c)); const p = f(); fai(); assert.equal(f(), p, 'il foglio è cambiato'); };

// ---------------------------------------------------------------- prove

prova('preparazione, e rilancio che non tocca i dati', () => {
  const M = popolato(), chiave = M.prop.CHIAVE;
  assert.ok(chiave.length >= 32);
  assert.equal(M.leggi().dati.gabbie.length, 20);
  assert.deepEqual(M.leggi().segnalazioni, []);
  const prot = M.schede.map(s => s.prot.length), nomi = M.schede.map(s => s.nome);
  senzaScritture(M, () => M.C.prepara());
  assert.match(M.avvisi.at(-1)[1], /Gabbie aggiunte: 0\. Colonne aggiunte: 0/);
  assert.equal(M.prop.CHIAVE, chiave);
  assert.equal(M.trigger.length, 1);
  assert.deepEqual([M.schede.map(s => s.prot.length), M.schede.map(s => s.nome)], [prot, nomi]);
  assert.ok(!M.avvisi.some(a => a[1].includes(chiave)));
});
prova('chiave giusta, sbagliata, assente; il foglio non si apre senza chiave', () => {
  const M = popolato();
  M.aperto = false;
  for (const c of [{ azione: 'leggi' }, { chiave: 'x', azione: 'leggi' }, { chiave: null }, { chiave: [M.prop.CHIAVE], azione: 'leggi' }, 'non è json', 'null', '']) {
    const r = M.posta(c);
    assert.equal(r.ok, false); assert.match(r.msg, /Chiave non valida/); assert.ok(!r.dati);
  }
  assert.equal(M.aperto, false);
  assert.ok(!JSON.parse(M.C.doGet({})).dati);
  assert.equal(M.aperto, false);
  assert.equal(M.leggi().ok, true);
  assert.match(M.posta({ chiave: M.prop.CHIAVE, azione: 'cancella' }).msg, /sconosciuta/);
  const vecchia = M.prop.CHIAVE;
  M.C.cambiaChiave();
  assert.equal(M.posta({ chiave: vecchia, azione: 'leggi' }).ok, false);
  assert.equal(M.leggi().ok, true);
  const N = mondo();   // prima della preparazione non esiste una chiave
  assert.equal(N.posta({ azione: 'leggi' }).ok, false);
  assert.equal(N.posta({ chiave: '', azione: 'leggi' }).ok, false);
});
prova('015 resta 015, date giuste e ultime', () => {
  const M = popolato(), s = M.leggi().dati.soggetti;
  assert.deepEqual(s.map(x => [x.id, x.numero, x.nascita]), [['U0001', '015', '2024-03-31'], ['U0002', '15', '2024-03-31']]);
  assert.equal(M.leggi().dati.movimenti[0].data, '2024-10-27');
  for (const tz of ['Europe/Rome', 'America/New_York', 'Asia/Tokyo'])
    for (const g of ['2026-03-28', '2026-03-29', '2026-03-30', '2026-10-24', '2026-10-25', '2026-10-26', '2025-12-31', '2026-01-01']) {
      const N = pronto(); N.tz = tz;
      N.fai('nuovoSoggetto', { ...primo, nascita: g < G ? g : '2025-10-25', data: '2026-11-01' });
      assert.equal(N.leggi().dati.soggetti[0].nascita, g < G ? g : '2025-10-25');
    }
});
prova('anello doppio e altri controlli rifatti nello script', () => {
  const M = popolato(), dati = M.leggi().dati;
  senzaScritture(M, () => {
    const cruda = (operazione, argomenti) => M.posta({ ...M.richiesta('sposta', { id: 'U0001', posto: 'S12', data: G }, dati), operazione, argomenti });
    assert.match(cruda('nuovoSoggetto', primo).msg, /c'è già/);
    assert.match(cruda('nuovoSoggetto', { ...primo, numero: '99', posto: 'S11-A' }).msg, /non c'è/);
    assert.match(cruda('nuovoSoggetto', { ...primo, numero: '99', nascita: '2026-02-30' }).msg, /sbagliata/);
    assert.match(cruda('nuovoSoggetto', { ...primo, numero: '99', diametro: '=1+1' }).msg, /Diametro/);
    assert.match(cruda('nuovoSoggetto', { ...primo, numero: { a: 1 } }).msg, /non valido/);
    assert.match(cruda('sposta', { id: 'U0099', posto: 'S12', data: G }).msg, /da scegliere/);
    assert.match(cruda('modificaSoggetto', { ...primo, id: 'U0099' }).msg, /non trovato/);
    for (const o of ['constructor', 'toString', '', null, 'cancella']) assert.match(cruda(o, {}).msg, /sconosciuta/);
    assert.match(cruda('sposta', null).msg, /non valida/);
  });
  assert.equal(M.scheda('Operazioni').getLastRow(), 3, 'i rifiuti non lasciano traccia');
});
prova('richiesta ripetuta', () => {
  const M = popolato(), r = M.richiesta('nuovoSoggetto', { ...primo, numero: '20' });
  const a = M.posta(r);
  assert.ok(a.ok);
  senzaScritture(M, () => assert.deepEqual(M.posta(r), a));
  assert.equal(M.leggi().dati.soggetti.length, 3);
  assert.match(M.posta({ ...r, argomenti: { ...primo, numero: '21' } }).msg, /già usato/);
  assert.match(M.posta({ ...r, codice: 'corto' }).msg, /Codice/);
});
prova('due scritture insieme, con la stessa lettura', () => {
  const M = popolato(), dati = M.leggi().dati;
  const a = M.richiesta('sposta', { id: 'U0001', posto: 'S12', data: G }, dati), b = M.richiesta('sposta', { id: 'U0001', posto: 'S21', data: G }, dati);
  assert.ok(M.posta(a).ok);
  senzaScritture(M, () => { const r = M.posta(b); assert.equal(r.ok, false); assert.equal(r.rileggi, true); });
  const c = M.richiesta('nuovoSoggetto', { ...primo, numero: '30', posto: 'D11' }), d = M.richiesta('nuovoSoggetto', { ...primo, numero: '31', posto: 'D12' });
  assert.deepEqual([M.posta(c), M.posta(d)].map(r => r.cambi.find(x => x.tabella === 'soggetti').riga.id), ['U0003', 'U0004']);
  const senza = M.richiesta('sposta', { id: 'U0002', posto: 'S31', data: G });
  assert.equal(M.posta({ ...senza, visti: [] }).rileggi, true);
  assert.equal(M.posta({ ...senza, attesi: undefined }).rileggi, true);
  M.bloccato = true;
  assert.match(M.posta(senza).msg, /occupato/);
});
prova('modifica a mano fra lettura e salvataggio', () => {
  const M = popolato(), r = M.richiesta('modificaSoggetto', { ...M.leggi().dati.soggetti[0], mutazione: 'Bruno' });
  const col = M.colonna('Soggetti', 'Note');
  M.scheda('Soggetti').c[1][col] = { v: 'scritto a mano' };
  assert.equal(M.posta(r).rileggi, true);
  assert.equal(M.leggi().dati.soggetti[0].note, 'scritto a mano');
});
prova('testi che sembrano formule, numeri o date', () => {
  const M = popolato();
  for (const note of ['=1+1', '+39', '-5', '@x', '12/3', '007', '\'apice', '=IMPORTXML("http://x")']) {
    const s = M.leggi().dati.soggetti[0];
    M.fai('modificaSoggetto', { ...s, note });
    assert.equal(M.leggi().dati.soggetti[0].note, note);
  }
  assert.ok(!M.schede.some(s => s.c.some(r => r?.some(x => x?.formula))));
  M.fai('sposta', { id: 'U0001', posto: 'S12', data: G, note: '=2+2' });
  assert.equal(M.leggi().dati.movimenti.at(-1).note, '=2+2');
});
prova('colonne spostate o aggiunte a mano', () => {
  const M = popolato(), f = M.scheda('Soggetti');
  f.c = f.c.map(r => [{ v: '' }, ...r].reverse()); f.f = Array.from({ length: f.c[0].length }, (_, i) => f.f[f.c[0].length - 2 - i]);
  f.c[0] = f.c[0].map(x => x.v === '' ? { v: 'Mia colonna' } : x);
  f.c[1][f.c[0].length - 1] = { v: 'mio appunto' };
  M.fai('nuovoSoggetto', { ...primo, numero: '40' });
  M.fai('sposta', { id: 'U0001', posto: 'S12', data: G });
  assert.deepEqual(M.leggi().dati.soggetti.map(s => s.numero), ['015', '15', '40']);
  assert.equal(f.c[1][f.c[0].length - 1].v, 'mio appunto');
  f.c[0][M.colonna('Soggetti', 'Posto')] = { v: 'Gabbia' };
  assert.match(M.leggi().msg, /manca la colonna "Posto"/);
});
prova('ID mancanti o doppi: segnalati, mai corretti, mai riusati', () => {
  const M = popolato(), f = M.scheda('Soggetti'), id = M.colonna('Soggetti', 'ID');
  f.c.push(f.c[1].map(x => ({ ...x })));           // riga copiata: ID U0001 doppio
  f.c.push(f.c[2].map((x, i) => i === id ? { v: '' } : { ...x }));
  const l = M.leggi();
  assert.equal(l.dati.soggetti.length, 2);
  assert.match(l.segnalazioni.join('\n'), /riga 4: ID U0001 doppio[^]*riga 5: ID mancante/);
  senzaScritture(M, () => assert.match(M.posta(M.richiesta('sposta', { id: 'U0001', posto: 'S12', data: G })).msg, /due volte/));
  f.c.length = 2;                                     // U0002 cancellato a mano: il suo ID non torna
  M.fai('nuovoSoggetto', { ...primo, numero: '50' });
  assert.equal(M.leggi().dati.soggetti.at(-1).id, 'U0003');
  f.c[1][M.colonna('Soggetti', 'Data nascita')] = { v: 'maggio' };
  f.c[1][M.colonna('Soggetti', 'Posto')] = { v: 'S99' };
  assert.match(M.leggi().segnalazioni.join('\n'), /Data nascita[^]*S99/);
});
prova('scrittura interrotta in ogni punto, poi Riprova', () => {
  let rotte = 0;
  for (let k = 0; k < 12; k++) {
    const M = popolato();
    M.fai('nuovaCoppia', { stagione: '2026', maschio: 'U0001', femmina: 'U0002', posto: 'S12', data: '2026-03-01' });
    const r = M.richiesta('dividi', { id: 'S12', data: G, meta: { U0001: 'A', U0002: 'B' } });
    const atteso = R.prepara(M.leggi().dati, r.operazione, r.argomenti).dati;
    M.guastoFra = k;
    const a = M.posta(r);
    if (M.guastoFra >= 0) M.guastoFra = -1; else if (!a.ok) {
      rotte++;
      assert.ok(k === 0 || a.incompleto, a.msg);   // k = 0: guasto prima della traccia, niente è stato toccato
      assert.ok(k === 0 || M.scheda('Operazioni').c.at(-1)[3].v === 'In corso');
    }
    assert.ok(M.posta(r).ok);
    const d = M.leggi().dati;
    for (const t of ['soggetti', 'gabbie', 'coppie', 'movimenti']) assert.deepEqual(d[t], atteso[t]);
    assert.equal(M.scheda('Operazioni').c.at(-1)[3].v, 'Fatto');
  }
  assert.ok(rotte >= 7, 'guasti provati: ' + rotte);
});
prova('interrotta e finita da un altro telefono, oppure cambiata a mano', () => {
  const M = popolato(), r = M.richiesta('sposta', { id: 'U0001', posto: 'S12', data: G }), altra = M.richiesta('nuovoSoggetto', { ...primo, numero: '60', posto: 'D11' });
  M.guastoFra = 2;
  assert.ok(M.posta(r).incompleto);
  assert.ok(M.posta(altra).ok);
  assert.equal(M.leggi().dati.soggetti[0].posto, 'S12');
  const q = M.richiesta('sposta', { id: 'U0002', posto: 'S21', data: G });
  M.guastoFra = 2;
  assert.ok(M.posta(q).incompleto);
  M.scheda('Soggetti').c[2][M.colonna('Soggetti', 'Posto')] = { v: 'S31' };
  assert.match(M.posta(q).msg, /rimasto a metà/);
  assert.equal(M.leggi().dati.soggetti[1].posto, 'S31', 'la modifica a mano resta');
  assert.equal(M.scheda('Operazioni').c.at(-1)[3].v, 'Da controllare');
  M.fai('sposta', { id: 'U0001', posto: 'S41', data: G });
});
prova('riepilogo', () => {
  const M = popolato();
  M.fai('uscita', { id: 'U0002', tipo: 'Cessione', data: G });
  const f = M.scheda('Riepilogo');
  assert.equal(f.getLastRow(), 3);
  assert.deepEqual(f.c[2].slice(0, 6).map(x => x.v), ['S11', 'AB12 2024 015', 'Verdone', 'Lutino', 'M', '31/03/2024']);
});
prova('copie: ne restano 12, si toccano solo le proprie', () => {
  const M = popolato();
  M.drive.estraneo = { name: 'Registro allevamento 2020-01-01', schede: [] };
  for (let i = 0; i < 15; i++) M.C.copiaSettimanale();
  const vive = Object.values(M.drive).filter(f => f.name.startsWith('Registro') && !f.trashed);
  assert.equal(vive.length, 13);   // 12 copie e il file estraneo
  assert.ok(!M.drive.estraneo.trashed);
  assert.equal(M.cestino.length, 3);
  const s = vive.at(-2).schede.length ? vive.at(-2) : vive.at(-1), sog = s.schede.find(x => x.title === 'Soggetti').righe[1].values;
  assert.equal(sog[M.colonna('Soggetti', 'Numero')].userEnteredValue.stringValue, '015');
  assert.equal(sog[M.colonna('Soggetti', 'Data nascita')].userEnteredValue.numberValue, 45382);   // 31/03/2024
  const copie = JSON.parse(M.prop.COPIE);
  delete M.drive[copie[0]];        // tolta a mano dall'utente
  M.C.copiaSettimanale();
  M.rovina = true;
  assert.throws(() => M.C.copiaSettimanale(), /Copia diversa/);
  assert.equal(JSON.parse(M.prop.COPIE).length, 12);
});
prova('voci del menu', () => {
  const M = popolato();
  for (const f of ['provaFoglio', 'controllaDati', 'riepilogoDalMenu', 'copiaDalMenu']) {
    senzaScritture({ schede: M.schede.filter(s => s.nome !== 'Riepilogo') }, () => M.C[f]());
    assert.doesNotMatch(M.avvisi.at(-1)[0], /NON riuscito/, M.avvisi.at(-1).join(': '));
  }
  assert.ok(!M.schede.some(s => s.nome.startsWith('Prova')));
});

console.log(`Script del foglio: ${prove} prove, tutte a posto (Google finto)`);
