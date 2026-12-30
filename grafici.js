// Pagina Grafici, come sul display: temperatura, umidità e luce di un giorno a scelta, dalle 0 alle 24.
import * as D from './dati.js';
import { crea, svg, icona } from './disegni.js';
import { scheda, nota, riga } from './pezzi.js';

let giorno = null;   // "AAAA-MM-GG" scelto; null = oggi

export function cambiaGiorno(passo, oggi) {
  const g = D.aggiungiGiorni(giorno ?? oggi, passo);
  giorno = g >= oggi ? null : g;
}

const L = 360, A = 200, SX = 34, DX = 8, SU = 8, GIU = 22, PASSI = 288, BUCO = 3;   // buchi oltre 15 minuti: la linea si ferma
const x = i => SX + i / PASSI * (L - SX - DX);
const testoSvg = (tx, ty, t, ancora) => { const e = svg('text', { x: tx, y: ty, 'text-anchor': ancora }); e.textContent = t; return e; };

// Passo "tondo" della scala: da 2 a 4 righe
function passoScala(ampiezza) {
  for (let m = .1; ; m *= 10) for (const b of [1, 2, 5]) if (b * m * 4 >= ampiezza - 1e-9) return b * m;
}

function disegno(v, colore, ampiaMin, daZero, g, vuoto, rif = []) {   // rif = stessi valori nella giornata tipo
  const veri = v.filter(n => !D.manca(n));
  if (!veri.length) return crea('p', 'vuoto', vuoto);
  let min = daZero ? 0 : Math.min(...veri), max = Math.max(...veri, ...rif.filter(n => !D.manca(n)));
  if (max - min < ampiaMin) { if (!daZero) min -= (ampiaMin - (max - min)) / 2; max = min + ampiaMin; }
  const passo = passoScala(max - min), giu = Math.floor(min / passo + 1e-9) * passo, righe = Math.ceil((max - giu) / passo - 1e-9);
  const su = giu + righe * passo, y = n => A - GIU - (n - giu) / (su - giu) * (A - SU - GIU);
  const pezzi = [];
  if (g) {   // luci sotto la linea: neon fascia alta, LED 1 colonne alte quanto la sua luminosità
    let neon = '', led = '';
    const w = x(1) - x(0);
    for (let i = 0; i < PASSI; i++) {
      if (g.neon[i] > 0) neon += `M${x(i).toFixed(1)} ${SU}h${w.toFixed(2)}V${A - GIU}h${(-w).toFixed(2)}z`;
      if (g.led[i] > 0) led += `M${x(i).toFixed(1)} ${A - GIU}h${w.toFixed(2)}v${(-(A - SU - GIU) * g.led[i] / 100).toFixed(1)}h${(-w).toFixed(2)}z`;
    }
    pezzi.push(svg('path', { d: neon || 'M0 0', class: 'g_neon' }), svg('path', { d: led || 'M0 0', class: 'g_led' }));
  }
  for (let k = 0; k <= righe; k++) {
    const n = giu + k * passo;
    pezzi.push(svg('path', { d: `M${SX} ${y(n).toFixed(1)}H${L - DX}`, class: 'g_riga' }), testoSvg(SX - 5, y(n) + 4, D.numero(n, passo < 1 ? 1 : 0), 'end'));
  }
  for (let h = 0; h <= 24; h += 4) pezzi.push(testoSvg(x(h * 12), A - 5, h, h === 24 ? 'end' : 'middle'));
  const percorso = valori => {
    let d = '', prima = -BUCO - 1;
    valori.forEach((n, i) => {
      if (D.manca(n)) return;
      d += (i - prima <= BUCO ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(n).toFixed(1);
      prima = i;
    });
    return d;
  };
  if (g) pezzi.push(svg('path', { d: percorso(rif) || 'M0 0', class: 'g_linea g_tipo ' + colore }));
  pezzi.push(svg('path', { d: percorso(v), class: 'g_linea ' + colore }));
  return svg('svg', { viewBox: `0 0 ${L} ${A}`, class: 'grafico', 'aria-hidden': 'true' }, ...pezzi);
}

// Media dei lux nelle caselle "da".."a" con LED 1 o neon 1 accesi; null se non ce ne sono
function mediaLuce(g, lux, da, a) {
  const v = lux.filter((n, i) => i >= da && i <= a && !D.manca(n) && (g.led[i] > 0 || g.neon[i] > 0));
  return v.length ? v.reduce((somma, n) => somma + n, 0) / v.length : null;
}

// Luce prodotta e luce misurata, oggi e nella giornata tipo. Si confrontano solo le ore già registrate nel giorno mostrato.
function confronto(g, t, tipo, scelto, oggi) {
  const da = g.neon.findIndex(n => !D.manca(n)), a = g.neon.length - 1 - [...g.neon].reverse().findIndex(n => !D.manca(n));
  const una = (nome, k) => {
    const v = mediaLuce(g, g[k], da, a), r = t && mediaLuce(t, t[k], da, a);
    let testo = D.manca(v) ? 'nessun dato' : D.numero(v) + ' lux';
    if (t) testo += D.manca(r) ? ' · tipo: nessun dato' : ` · tipo ${D.numero(r)}`;
    if (!D.manca(v) && r) testo += ` (${v >= r ? '+' : '−'}${D.numero(Math.abs(v - r) * 100 / r)} %)`;
    return riga(nome, { testo });
  };
  const data = tipo && D.dataBreve(tipo);
  return scheda(crea('div', 'testa_grafico', crea('strong', '', 'Confronto della luce')),
    nota('Media dei lux mentre LED 1 o neon 1 sono accesi.'), una('LUX ambiente centrale', 'lux2'), una('LUX Centralina', 'lux'),
    nota(!tipo ? 'Nessuna giornata tipo: si sceglie in Impostazioni, Luci.'
      : tipo === scelto ? 'Questo giorno è la giornata tipo.'
      : tipo > oggi ? `Giornata tipo ${data}: si registra in quel giorno.`
      : tipo === oggi ? 'Giornata tipo: oggi. Il confronto parte domani.'
      : t.avviso ? `Giornata tipo ${data}: non letta. ${t.avviso}`
      : !t.letto ? `Giornata tipo ${data}: lettura in corso…`
      : `Giornata tipo: ${data}. Conta anche la luce che entra da fuori: confrontare giorni con lo stesso tempo e lo stesso programma.`));
}

const voce = (classe, nome) => crea('span', 'voce ' + classe, nome);

export function grafici(s, letti, c) {
  if (D.manca(s.ora) && !giorno) return [crea('p', 'nota larga', "Ora non disponibile: manca il giorno da mostrare.")];
  const oggi = D.manca(s.ora) ? giorno : s.ora.slice(0, 10), scelto = giorno ?? oggi;
  const tipo = letti.luci_leggi?.giornata_tipo || null;
  const [g, t] = c.storico(scelto, tipo && tipo < oggi && tipo !== scelto ? tipo : null);
  // Nei giorni senza "LUX ambiente centrale" (prima che ci fosse) si mostra l'altro sensore, con il suo nome
  const soloCentralina = g.lux2.every(D.manca) && !g.lux.every(D.manca);
  const rif = t ? soloCentralina ? t.lux : t.lux2 : [];      // lo stesso sensore del grafico
  const vuoto = g.avviso ? 'Dati non disponibili' : g.letto ? 'Nessun dato registrato in questo giorno' : 'Lettura in corso…';
  const tasto = (passo, nome, fermo) => {
    const b = crea('button', 'tondo' + (passo > 0 ? ' gira180' : ''), icona('indietro'));
    b.type = 'button'; b.dataset.giorno = passo; b.setAttribute('aria-label', nome); b.disabled = fermo;
    return b;
  };
  const estremi = (v, unita, dec, soloMax) => {
    const veri = v.filter(n => !D.manca(n));
    if (!veri.length) return '';
    return (soloMax ? '' : `min ${D.numero(Math.min(...veri), dec)}  `) + `max ${D.numero(Math.max(...veri), dec)} ${unita}`;
  };
  const uno = (titolo, v, unita, dec, colore, ampia, luci) => scheda(
    crea('div', 'testa_grafico', titolo, crea('small', '', estremi(v, unita, dec, !!luci))),
    disegno(v, colore, ampia, !!luci, luci && g, vuoto, luci ? rif : []));
  return [
    crea('div', 'c scegli_giorno larga', tasto(-1, 'Giorno prima', false),
      crea('div', '', crea('strong', '', scelto === oggi ? 'Oggi' : D.dataTesto(scelto)), crea('small', '', D.dataBreve(scelto))),
      tasto(1, 'Giorno dopo', scelto >= oggi)),
    crea('p', 'nota larga stato_lettura' + (g.avviso ? ' arancio' : ''), g.avviso || g.lettura || ' '),
    uno(crea('strong', '', 'Temperatura (SHT41)'), g.t, '°C', 1, 'arancio', 2),
    uno(crea('strong', '', 'Umidità (SHT41)'), g.u, '%', 1, 'ciano', 10),
    uno(crea('span', 'legenda', voce('v_lux', soloCentralina ? 'LUX Centralina' : 'LUX ambiente centrale'), rif.some(n => !D.manca(n)) && voce('v_tipo', 'Giornata tipo'), voce('v_led', 'LED 1'), voce('v_neon', 'Neon 1')), soloCentralina ? g.lux : g.lux2, 'lx', 0, 'blu', 10, true),
    confronto(g, t, tipo, scelto, oggi),
  ];
}
