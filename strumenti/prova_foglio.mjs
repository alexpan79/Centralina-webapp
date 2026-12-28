// Prove del collegamento fra app e foglio (foglio.js), con lo script vero in un Google finto. Uso: node strumenti/prova_foglio.mjs
import assert from 'node:assert/strict';
import * as R from '../registro.js';
import { popolato, primo } from './google_finto.mjs';

const memoria = new Map();
let onLine = true;
globalThis.localStorage = { getItem: k => memoria.get(k) ?? null, setItem: (k, v) => { memoria.set(k, v); }, removeItem: k => { memoria.delete(k); } };
Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { get onLine() { return onLine; } } });

const INDIRIZZO = 'https://script.google.com/macros/s/PROVA/exec';
let M, guasto = '', mandate = [];
globalThis.fetch = async (url, o) => {
  assert.equal(url, INDIRIZZO);
  assert.equal(o.credentials, 'omit');
  if (guasto === 'andata') throw new TypeError('rete');
  mandate.push(JSON.parse(o.body));
  const testo = M.C.doPost({ postData: { contents: o.body } });
  if (guasto === 'ritorno') throw new TypeError('rete');       // scritto, ma la risposta si perde
  if (guasto === 'pagina') return { json: async () => JSON.parse('<html>') };
  return { json: async () => JSON.parse(testo) };
};
let n = 0;
const telefono = () => import('../foglio.js?t=' + ++n);   // ogni volta un'app appena aperta
async function pronta() {
  memoria.clear(); guasto = ''; onLine = true; mandate = []; M = popolato();
  const F = await telefono();
  assert.equal(await F.entra({ indirizzo: ` ${INDIRIZZO} `, chiave: M.prop.CHIAVE }, true), '');
  return F;
}
const prepara = (F, op, a) => F.richiesta(op, a, R.prepara(F.stato.dati, op, a));
const sposta = (posto, id = 'U0001') => ['sposta', { id, posto, data: R.oggi(), note: '' }];
const nelFoglio = () => M.leggi().dati;
let prove = 0;
const prova = async (nome, fai) => { try { await fai(await pronta()); prove++; } catch (e) { console.error('NON RIUSCITA: ' + nome); throw e; } };

await prova('dati di accesso sbagliati: niente viene ricordato', async () => {
  memoria.clear();
  const F = await telefono();
  for (const [indirizzo, chiave] of [['http://script.google.com/macros/s/PROVA/exec', 'x'.repeat(40)], ['https://esempio.it/macros/s/PROVA/exec', 'x'.repeat(40)],
    ['https://script.google.com/macros/s/PROVA/dev', 'x'.repeat(40)], [INDIRIZZO, 'corta'], [INDIRIZZO, 'x'.repeat(40)]])
    assert.notEqual(await F.entra({ indirizzo, chiave }, true), '');
  guasto = 'andata';
  assert.match(await F.entra({ indirizzo: INDIRIZZO, chiave: M.prop.CHIAVE }, true), /non risponde/);
  assert.equal(F.collegato(), false);
  assert.equal(memoria.size, 0);
});
await prova('ricorda, copia senza rete, Dimentica', async F => {
  assert.equal(F.puoScrivere(), true);
  assert.equal(memoria.size, 2);
  guasto = 'andata';
  const G = await telefono();
  G.avvia();
  assert.equal(G.stato.dati.soggetti.length, 2);
  assert.equal(G.puoScrivere(), false);            // solo la copia: non si modifica
  assert.equal(await G.leggi(), false);
  assert.equal(G.puoScrivere(), false);
  assert.equal(G.stato.dati.soggetti.length, 2);
  guasto = '';
  assert.equal(await G.leggi(), true);
  assert.equal(G.puoScrivere(), true);
  onLine = false;
  assert.equal(G.puoScrivere(), false);
  G.dimentica();
  assert.equal(memoria.size, 0);
  assert.equal(G.stato.dati, null);
});
await prova('senza "Ricorda" non resta niente, nemmeno dopo un salvataggio', async () => {
  memoria.clear();
  const F = await telefono();
  assert.equal(await F.entra({ indirizzo: INDIRIZZO, chiave: M.prop.CHIAVE }, false), '');
  assert.ok((await F.salva(prepara(F, ...sposta('S12')))).ok);
  assert.equal(memoria.size, 0);
});
await prova('Dimentica durante una lettura: la risposta non rimette la copia', async F => {
  const l = F.leggi();
  F.dimentica();
  assert.equal(await l, false);
  assert.equal(memoria.size, 0);
  assert.equal(F.stato.dati, null);
});
await prova('due letture insieme sono una sola richiesta', async F => {
  mandate = [];
  await Promise.all([F.leggi(), F.leggi()]);
  assert.equal(mandate.length, 1);
});
await prova('salvataggio: dati e copia uguali al foglio', async F => {
  for (const q of [sposta('S12'), ['nuovoSoggetto', { ...primo, numero: '016' }], ['nuovaCoppia', { stagione: '2026', maschio: 'U0001', femmina: 'U0002', posto: 'D11', data: R.oggi(), note: '=1+1' }],
    ['dividi', { id: 'D11', data: R.oggi(), meta: { U0001: 'A', U0002: 'B' } }]]) {
    assert.deepEqual(await F.salva(prepara(F, ...q)), { ok: true });
    for (const t of ['gabbie', 'soggetti', 'coppie', 'movimenti']) assert.deepEqual(F.stato.dati[t], nelFoglio()[t]);
  }
  assert.deepEqual(JSON.parse(memoria.get('centralina-webapp-registro-copia')).dati, F.stato.dati);
});
await prova('rete caduta prima, durante e dopo: Riprova non scrive due volte', async F => {
  for (const [g, posto] of [['andata', 'S12'], ['ritorno', 'S21'], ['pagina', 'S22']]) {
    const q = prepara(F, ...sposta(posto)), prima = nelFoglio().movimenti.length;
    guasto = g;
    const r = await F.salva(q);
    assert.equal(r.ok, false);
    assert.match(r.msg, /Non so se/);
    assert.notEqual(F.stato.dati.soggetti[0].posto, posto);   // finché non c'è conferma non si mostra
    guasto = '';
    assert.deepEqual(await F.salva(q), { ok: true });
    assert.equal(nelFoglio().movimenti.length, prima + 1);
    assert.equal(F.stato.dati.soggetti[0].posto, posto);
  }
});
await prova('modifica a mano nel foglio con l\'app aperta', async F => {
  const q = prepara(F, ...sposta('S12'));
  M.scheda('Soggetti').c[1][M.colonna('Soggetti', 'Note')] = { v: 'scritta a mano' };
  const r = await F.salva(q);
  assert.deepEqual([r.ok, r.rileggi], [false, true]);
  assert.equal(nelFoglio().soggetti[0].posto, 'S11');
  assert.equal(await F.leggi(), true);
  assert.deepEqual(await F.salva(prepara(F, ...sposta('S12'))), { ok: true });
  assert.equal(nelFoglio().soggetti[0].note, 'scritta a mano');
});
await prova('due telefoni: stesso soggetto rifiutato, soggetti nuovi con ID diversi', async F => {
  const G = await telefono();
  G.avvia();
  await G.leggi();
  const a = prepara(F, ...sposta('S12')), b = prepara(G, ...sposta('S21'));
  assert.ok((await F.salva(a)).ok);
  assert.equal((await G.salva(b)).rileggi, true);
  await G.leggi();
  const x = prepara(F, 'nuovoSoggetto', { ...primo, numero: '100' }), y = prepara(G, 'nuovoSoggetto', { ...primo, numero: '101' });
  assert.ok((await F.salva(x)).ok);
  assert.ok((await G.salva(y)).ok);
  assert.equal(F.stato.dati.soggetti.at(-1).id, 'U0003');
  assert.equal(G.stato.dati.soggetti.at(-1).id, 'U0004');   // quello scritto dal foglio, non quello previsto dal telefono
  assert.equal((await G.salva(prepara(F, 'nuovoSoggetto', { ...primo, numero: '102' }))).ok, true);
  const stesso = { ...primo, numero: '103' }, u = prepara(F, 'nuovoSoggetto', stesso), v = prepara(G, 'nuovoSoggetto', stesso);
  assert.ok((await F.salva(u)).ok);
  assert.match((await G.salva(v)).msg, /c'è già/);
});
await prova('chiave cambiata: resta la copia, non si modifica', async F => {
  M.C.cambiaChiave();
  assert.equal(await F.leggi(), false);
  assert.match(F.stato.problema, /chiave non è valida/);
  assert.equal(F.puoScrivere(), false);
  assert.equal(F.stato.dati.soggetti.length, 2);
});
await prova('esportazione', async F => {
  const d = structuredClone(F.stato.dati);
  Object.assign(d.soggetti[0], { note: '=1+1', provenienza: 'da "Rossi"; Roma' });
  const [testa, riga] = F.csv(d, 'soggetti').split('\r\n');
  assert.equal(testa, '\ufeffID;RNA;Anno;Numero;Diametro;Specie;Mutazione;Sesso;Data nascita;ID padre;ID madre;Genitori certi;ID covata;ID affido;Posto;Stato;Provenienza;Note');
  assert.equal(riga, 'U0001;AB12;2024;015;2,7;Verdone;Lutino;M;31/03/2024;;;Sì;;;S11;Presente;"da ""Rossi""; Roma";\'=1+1');
  // Le stesse colonne del foglio, nello stesso ordine
  for (const t in F.COLONNE) assert.deepEqual(F.COLONNE[t].map(c => c[0]), M.scheda(t[0].toUpperCase() + t.slice(1)).c[0].map(x => x.v));
  assert.deepEqual(JSON.parse(F.json(F.stato)).dati, F.stato.dati);
  assert.ok(!F.json(F.stato).includes(M.prop.CHIAVE));
});
console.log(`Collegamento al foglio: ${prove} prove, tutte a posto (Google finto)`);
