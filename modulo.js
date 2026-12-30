// Moduli per cambiare le impostazioni: finestra con i valori di adesso, si mandano solo quelli cambiati.
// I controlli veri li fa la centralina: qui si evitano solo gli errori più comuni.
import * as D from './dati.js';
import { crea } from './disegni.js';

// ---------------------------------------------------------------- pulsante che apre un modulo

// campi: { k: nome nel protocollo, nome, tipo, v: valore di adesso, ... }. Tipi: sino, numero (min, max, dec, unita), ora, durata,
// data (iso = formato del protocollo, vuota = si può togliere), testo (max), scelta (voci), bit (voci), fasce.
export function modifica(s, titolo, comando, campi, { scritta = 'Modifica', fissi = {}, avviso = '', nuovo = false } = {}) {
  if (D.manca(s?.comandi)) return null;
  const b = crea('button', 'azione', scritta);
  b.type = 'button';
  b.disabled = true;
  b.dataset.modulo = JSON.stringify({ titolo, comando, campi, fissi, avviso, nuovo });
  return crea('div', 'azioni', b);
}

// ---------------------------------------------------------------- campi

const VUOTO = { da: '', a: '' }, QUANTE_FASCE = 4;
const etichetta = (nome, dentro) => crea('label', '', nome, dentro);
function casella(tipo, valore, attributi = {}) {
  const i = crea('input');
  i.type = tipo;
  if (tipo === 'checkbox') i.checked = valore; else i.value = valore;
  for (const [n, v] of Object.entries(attributi)) i.setAttribute(n, v);
  return i;
}
function spunta(nome, valore) {
  const i = casella('checkbox', valore);
  return [crea('label', 'spunta', i, nome), () => i.checked];
}
function tendina(voci, valore) {   // voci: [valore, scritta]
  const s = crea('select');
  for (const [v, x] of voci) {
    const o = crea('option', '', x);
    o.value = v;
    s.append(o);
  }
  s.value = valore;
  return s;
}
const giornoIso = t => { const [g, m, a] = t.split('/'); return `${a}-${m}-${g}`; };
const giornoIt = t => t.split('-').reverse().join('/');
const due = n => String(n).padStart(2, '0');

// Ogni tipo restituisce [elemento, funzione che legge il valore]; la lettura solleva un errore con la frase da mostrare
const TIPI = {
  sino: c => spunta(c.nome, c.v),
  numero(c) {
    const dec = c.dec ?? 0, prima = c.v.toFixed(dec).replace('.', ',');
    const i = casella('text', prima, { inputmode: dec ? 'decimal' : 'numeric', maxlength: 6, autocomplete: 'off' });
    let dentro = i;
    if (c.min < 0) {         // la tastiera dei numeri dei telefoni non ha il meno: lo mette un pulsante
      const segno = crea('button', 'azione secondaria', '+ / −');
      segno.type = 'button';
      segno.setAttribute('aria-label', `${c.nome}: cambia segno`);
      segno.addEventListener('click', () => { i.value = /^\s*[-−]/.test(i.value) ? i.value.replace(/^\s*[-−]\s*/, '') : '-' + i.value.trim(); });
      dentro = crea('div', 'segno', i, segno);
      i.setAttribute('aria-label', c.nome);
    }
    const limiti = `da ${D.numero(c.min, dec)} a ${D.numero(c.max, dec)}${c.unita ? ' ' + c.unita : ''}`;
    return [c.min < 0 ? crea('div', 'campo', crea('span', '', `${c.nome} (${limiti})`), dentro) : etichetta(`${c.nome} (${limiti})`, i), () => {
      if (i.value === prima) return c.v;   // non toccato: vale quello della centralina
      const t = i.value.trim().replace(',', '.').replace('−', '-'), n = Number(t);
      if (!(dec ? /^-?\d+(\.\d)?$/ : /^-?\d+$/).test(t) || n < c.min || n > c.max) throw new Error(`${c.nome}: ${limiti}`);
      return n;
    }];
  },
  ora(c) {
    const i = casella('time', c.v);
    return [etichetta(c.nome, i), () => { if (!/^\d\d:\d\d$/.test(i.value)) throw new Error(`${c.nome}: manca l'ora`); return i.value; }];
  },
  durata(c) {   // ore e minuti: può arrivare a 24:00, che le caselle dell'ora non accettano
    const [ore, min] = c.v.split(':').map(Number), passi = new Set([min, ...Array.from({ length: 12 }, (_, n) => n * 5)]);
    const a = tendina(Array.from({ length: 25 }, (_, n) => [n, `${n} h`]), ore);
    const b = tendina([...passi].sort((x, y) => x - y).map(n => [n, `${due(n)} min`]), min);
    a.setAttribute('aria-label', c.nome + ', ore');
    b.setAttribute('aria-label', c.nome + ', minuti');
    return [crea('div', 'campo', crea('span', '', c.nome), crea('div', 'coppia', a, b)), () => {
      const m = a.value * 60 + Number(b.value);
      if (m < 1 || m > 1440) throw new Error(`${c.nome}: fino a 24 ore`);
      return `${due(a.value)}:${due(b.value)}`;
    }];
  },
  data(c) {
    const i = casella('date', c.iso ? c.v : giornoIso(c.v));
    return [etichetta(c.nome, i), () => {
      if (c.vuota && !i.value && !i.validity?.badInput) return '';
      if (!/^\d{4}-\d\d-\d\d$/.test(i.value)) throw new Error(`${c.nome}: manca la data`);
      return c.iso ? i.value : giornoIt(i.value);
    }];
  },
  testo(c) {
    const i = casella('text', c.v, { maxlength: c.max, autocomplete: 'off' });
    return [etichetta(c.nome, i), () => {
      const t = i.value.trim();
      if (!t) throw new Error(`${c.nome}: da scrivere`);
      if (new TextEncoder().encode(t).length > c.max) throw new Error(`${c.nome}: troppo lungo (le lettere accentate valgono doppio)`);
      return t;
    }];
  },
  bit(c) {   // somma di 1, 2, 4...
    const voci = c.voci.map((nome, n) => spunta(nome, !!(c.v & 1 << n)));
    return [crea('div', 'campo', crea('span', '', c.nome), ...voci.map(v => v[0])), () => voci.reduce((t, v, n) => t | (v[1]() ? 1 << n : 0), 0)];
  },
  fasce(c) {
    const righe = Array.from({ length: QUANTE_FASCE }, (_, n) => {
      const f = c.v[n] ?? VUOTO, uso = casella('checkbox', !!c.v[n]), da = casella('time', f.da), a = casella('time', f.a);
      da.setAttribute('aria-label', `Fascia ${n + 1}, dalle`);
      a.setAttribute('aria-label', `Fascia ${n + 1}, alle`);
      for (const i of [da, a]) i.addEventListener('input', () => { uso.checked = true; });
      return { uso, da, a, riga: crea('div', 'fascia', crea('label', 'spunta', uso, String(n + 1)), da, a) };
    });
    return [crea('div', 'campo', crea('span', '', `${c.nome} (dalle - alle)`), ...righe.map(r => r.riga)), () => righe.flatMap((r, n) => {
      if (!r.uso.checked) return [];
      if (!r.da.value || !r.a.value) throw new Error(`Fascia ${n + 1}: mancano gli orari`);
      if (r.da.value === r.a.value) throw new Error(`Fascia ${n + 1}: inizio e fine sono uguali`);
      return [{ da: r.da.value, a: r.a.value }];
    })];
  },
};

// Un valore come si scrive nella conferma
function scritto(c, v) {
  if (c.tipo === 'sino') return v ? 'sì' : 'no';
  if (c.tipo === 'numero') return D.numero(v, c.dec ?? 0) + (c.unita ? ' ' + c.unita : '');
  if (c.tipo === 'bit') return c.voci.filter((_, n) => v & 1 << n).join(', ') || 'nessuno';
  if (c.tipo === 'fasce') return v.map(f => `${f.da}-${f.a}`).join(', ') || 'nessuna';
  if (c.tipo === 'data' && c.iso) return v ? giornoIt(v) : 'nessuna';
  return String(v);
}

// ---------------------------------------------------------------- finestra

const $ = id => document.getElementById(id);
let aperto = null;   // { def, letture }

export function apri(def) {
  aperto = { def, letture: [] };
  $('modulo_titolo').textContent = def.titolo;
  $('modulo_errore').textContent = '';
  $('modulo_campi').replaceChildren(...def.campi.map(c => {
    const [elemento, leggi] = TIPI[c.tipo](c);
    aperto.letture.push(leggi);
    return elemento;
  }), ...(def.avviso ? [crea('p', 'nota', def.avviso)] : []));
  $('modulo').showModal();
  $('modulo').scrollTop = 0;
}

// Comando da confermare: { nome, arg, cosa }, o null se c'è qualcosa da correggere (la frase è già scritta nel modulo)
export function leggi() {
  const { def, letture } = aperto, arg = { ...def.fissi }, cosa = [];
  $('modulo_errore').textContent = '';
  try {
    def.campi.forEach((c, n) => {
      const v = letture[n]();
      if (!def.nuovo && JSON.stringify(v) === JSON.stringify(c.v)) return;
      arg[c.k] = v;
      cosa.push(def.nuovo ? `${c.nome}: ${scritto(c, v)}` : `${c.nome}: da ${scritto(c, c.v)} a ${scritto(c, v)}`);
    });
    if (!cosa.length) throw new Error('Non hai cambiato niente');
  } catch (e) {
    $('modulo_errore').textContent = e.message;
    return null;
  }
  return { nome: def.comando, arg, cosa: `${def.titolo}\n${cosa.join('\n')}` };
}
export const chiudi = () => { if ($('modulo').open) $('modulo').close(); };
