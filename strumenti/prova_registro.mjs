// Prove delle regole del registro. Uso: node strumenti/prova_registro.mjs
import assert from 'node:assert/strict';
import * as R from '../registro.js';
import { datiFinti } from '../allevamento-demo.js';

let quante = 0;
const D = datiFinti(), foto = JSON.stringify(D), G = '2026-10-01';
const ok = (d, op, a) => { quante++; const r = R.prepara(d, op, a); sano(r.dati); return r; };
const no = (d, op, a, frase) => { quante++; assert.throws(() => R.prepara(d, op, a), e => (assert.match(e.message, frase), true)); };
// Che cosa deve valere sempre
function sano(d) {
  const posti = R.tuttiPosti(d);
  for (const s of d.soggetti) {
    assert.equal(R.presente(s), s.posto !== '', s.id);
    if (s.posto) assert.ok(posti.includes(s.posto), `${s.id} in ${s.posto}`);
    assert.equal(d.movimenti.filter(m => m.soggetto === s.id).at(-1).a, s.posto, s.id + ': ultimo movimento');
  }
  for (const c of R.coppieAperte(d)) assert.ok(posti.includes(c.posto), c.id);
  const femmine = R.coppieAperte(d).map(c => c.femmina);
  assert.equal(new Set(femmine).size, femmine.length);
  for (const t of ['soggetti', 'gabbie', 'coppie', 'movimenti']) assert.equal(new Set(d[t].map(x => x.id)).size, d[t].length, t);
}
sano(D);
assert.equal(D.gabbie.length, 20);
assert.equal(R.tuttiPosti(D).length, 22);

// Soggetti
const nuovo = { rna: 'AB12', anno: '2026', numero: '0150', specie: 'Verdone', sesso: '?', nascita: '2026-06-01', padre: 'U0003', madre: 'U0004', posto: 'S21', data: G };
let r = ok(D, 'nuovoSoggetto', nuovo);
assert.equal(r.dati.soggetti.at(-1).numero, '0150');
assert.equal(r.dati.soggetti.at(-1).id, 'U0018');
no(D, 'nuovoSoggetto', { ...nuovo, anno: '2024', numero: '015' }, /c'è già/);
no(D, 'nuovoSoggetto', { ...nuovo, anno: '2024', numero: '015', rna: 'ab12' }, /c'è già/);
ok(D, 'nuovoSoggetto', { ...nuovo, anno: '2024', numero: '15' });          // 15 e 015 sono anelli diversi
ok(D, 'nuovoSoggetto', { ...nuovo, anno: '2024', numero: '015', rna: 'ZZ9' });
no(D, 'nuovoSoggetto', { ...nuovo, posto: 'S12' }, /S12 non c'è/);         // diviso
no(D, 'nuovoSoggetto', { ...nuovo, posto: 'S11-A' }, /S11-A non c'è/);     // intero
no(D, 'nuovoSoggetto', { ...nuovo, posto: '' }, /Scegli la gabbia/);
no(D, 'nuovoSoggetto', { ...nuovo, padre: 'U0004' }, /femmina/);
no(D, 'nuovoSoggetto', { ...nuovo, madre: 'U0003' }, /maschio/);
no(D, 'nuovoSoggetto', { ...nuovo, nascita: '2024-01-01' }, /nato dopo/);
no(D, 'nuovoSoggetto', { ...nuovo, nascita: '2026-02-30' }, /sbagliata/);
no(D, 'nuovoSoggetto', { ...nuovo, nascita: '2090-01-01' }, /futura/);
no(D, 'nuovoSoggetto', { ...nuovo, data: '2026-05-01' }, /prima della nascita/);
no(D, 'nuovoSoggetto', { ...nuovo, numero: '=1+1' }, /Numero/);
no(D, 'nuovoSoggetto', { ...nuovo, specie: '' }, /Specie/);
const scheda = R.soggetto(D, 'U0008');
r = ok({ ...D, soggetti: D.soggetti.slice(0, 16), movimenti: D.movimenti.filter(m => m.soggetto !== 'U0017') }, 'modificaSoggetto', { ...scheda, sesso: 'F' });
assert.deepEqual(r.cosa, ['Sesso: da ? a F']);
no(D, 'modificaSoggetto', { ...R.soggetto(D, 'U0001') }, /cambiato niente/);
no(D, 'modificaSoggetto', { ...R.soggetto(D, 'U0001'), sesso: 'F' }, /coppia C001/);
no(D, 'modificaSoggetto', { ...R.soggetto(D, 'U0001'), nascita: '2025-06-01' }, /nato prima/);
no(D, 'modificaSoggetto', { ...R.soggetto(D, 'U0001'), padre: 'U0006' }, /nato dopo/);
no(D, 'modificaSoggetto', { ...R.soggetto(D, 'U0001'), nascita: '', padre: 'U0006' }, /è un figlio/);

// Spostamenti e uscite
r = ok(D, 'sposta', { id: 'U0006', posto: 'S22', data: G });
assert.equal(r.dati.movimenti.at(-1).da, 'D11');
assert.match(ok(D, 'sposta', { id: 'U0001', posto: 'S22', data: G }).avvisi.join(), /C002 resta aperta in S11/);
no(D, 'sposta', { id: 'U0006', posto: 'D11', data: G }, /già in/);
no(D, 'sposta', { id: 'U0015', posto: 'S22', data: G }, /non è più presente/);
no(D, 'sposta', { id: 'U0006', posto: 'S22', data: '2025-01-01' }, /ha già un movimento/);
r = ok(D, 'uscita', { id: 'U0003', tipo: 'Decesso', data: G });
assert.equal(R.coppia(r.dati, 'C003').fine, G);
assert.equal(R.coppia(r.dati, 'C004').fine, G);
assert.equal(R.soggetto(r.dati, 'U0003').stato, 'Morto');
assert.equal(R.figli(r.dati, 'U0003').length, 4);
no(D, 'uscita', { id: 'U0003', tipo: 'Boh', data: G }, /Motivo/);

// Dividere e unire
r = ok(D, 'dividi', { id: 'S11', data: G, meta: { U0001: 'A', U0002: 'A' } });
assert.equal(R.coppia(r.dati, 'C002').posto, 'S11-A');
assert.equal(R.coppia(r.dati, 'C001').posto, 'S11');                        // coppia chiusa: resta com'era
assert.equal(R.statoPosto(r.dati, 'S11-B'), 'libera');
assert.match(ok(D, 'dividi', { id: 'S11', data: G, meta: { U0001: 'A', U0002: 'B' } }).avvisi.join(), /metà diverse/);
no(D, 'dividi', { id: 'S11', data: G, meta: { U0001: 'A' } }, /Scegli la metà/);
no(D, 'dividi', { id: 'S12', data: G }, /già diviso/);
let v = ok(ok(D, 'sposta', { id: 'U0001', posto: 'S22', data: G }).dati, 'sposta', { id: 'U0002', posto: 'S22', data: G }).dati;
no(v, 'dividi', { id: 'S11', data: G, meta: {} }, /Scegli la metà/);        // coppia rimasta senza i suoi soggetti
assert.equal(R.coppia(ok(v, 'dividi', { id: 'S11', data: G, meta: { C002: 'B' } }).dati, 'C002').posto, 'S11-B');
r = ok(r.dati, 'unisci', { id: 'S11', data: G });
assert.equal(R.soggetto(r.dati, 'U0001').posto, 'S11');
assert.deepEqual(r.avvisi, []);
r = ok(D, 'unisci', { id: 'S12', data: G });
assert.match(r.avvisi.join(), /tutte e due/);
assert.equal(R.coppieIn(r.dati, 'S12').length, 2);

// Coppie
const c = { stagione: '2026', maschio: 'U0006', femmina: 'U0007', posto: 'D42', data: G };
r = ok(D, 'nuovaCoppia', c);
assert.match(r.avvisi.join(), /fratelli/);
assert.equal(R.soggetto(r.dati, 'U0006').posto, 'D42');
no(r.dati, 'nuovaCoppia', { ...c, maschio: 'U0010' }, /già nella coppia/);
no(D, 'nuovaCoppia', { ...c, femmina: 'U0002' }, /già nella coppia C002/);
no(D, 'nuovaCoppia', { ...c, femmina: 'U0008' }, /non è segnata come femmina/);
no(D, 'nuovaCoppia', { ...c, maschio: 'U0016' }, /non è più presente/);
no(D, 'nuovaCoppia', { ...c, maschio: '' }, /da scegliere/);
assert.match(ok(D, 'nuovaCoppia', { ...c, maschio: 'U0001' }).avvisi.join(), /già nella coppia C002.*genitore e figlio/);
assert.match(ok(D, 'nuovaCoppia', { ...c, maschio: 'U0011' }).avvisi.join(), /ibridi Verdone × Cardellino/);
const senza = ok(D, 'chiudiCoppia', { id: 'C002', data: G });
ok(senza.dati, 'nuovaCoppia', { ...c, femmina: 'U0002' });
no(senza.dati, 'chiudiCoppia', { id: 'C002', data: G }, /già chiusa/);
no(D, 'chiudiCoppia', { id: 'C002', data: '2026-01-01' }, /prima dell'inizio/);
assert.equal(R.parentela(D, R.soggetto(D, 'U0011'), R.soggetto(D, 'U0013')), 'mezzi fratelli');
assert.equal(R.doppi(D, R.soggetto(D, 'U0008')).length, 1);

assert.equal(JSON.stringify(D), foto, 'i dati di partenza non cambiano mai');
console.log(`Registro: ${quante} operazioni provate, tutte a posto`);
