// Un Google finto, in memoria, dove gira il vero apps-script/Codice.gs. Lo usano le prove.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import * as R from '../registro.js';

const codice = readFileSync(new URL('../apps-script/Codice.gs', import.meta.url), 'utf8');

export function mondo() {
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
export function pronto() {
  const M = mondo();
  M.C.prepara();
  assert.equal(M.avvisi.at(-1)[0], 'Prepara il foglio', M.avvisi.at(-1)[1]);
  const e = M.scheda('Elenchi');
  ['Cardellino', 'Verdone'].forEach((s, i) => { (e.c[i + 1] ??= [])[0] = { v: s }; });
  return M;
}
export const primo = { rna: 'AB12', anno: '2024', numero: '015', diametro: '2,7', specie: 'Verdone', mutazione: 'Lutino', sesso: 'M', nascita: '2024-03-31', padre: '', madre: '', provenienza: '', note: '', posto: 'S11', data: '2024-10-27' };
export const popolato = () => { const M = pronto(); M.fai('nuovoSoggetto', primo); M.fai('nuovoSoggetto', { ...primo, numero: '15', sesso: 'F' }); return M; };
