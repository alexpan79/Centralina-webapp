// Pezzi usati da più pagine. I testi ricevuti si inseriscono sempre come testo, mai come HTML.
import * as D from './dati.js';
import { crea, cerchio, pillola } from './disegni.js';

export const scheda = (...dentro) => crea('div', 'c dati', ...dentro);
export const testata = (nome, colore, titolo, ...destra) =>
  crea('div', 'testata', cerchio(nome, colore), crea('h2', '', titolo), ...destra);
export const riga = (nome, v, fuori = false) =>
  crea('div', 'r', crea('span', '', nome), crea('span', v.na ? 'na' : fuori ? 'fuori' : '', v.testo));
// Impostazione sì / no
export const rigaSiNo = (nome, v) => crea('div', 'r', crea('span', '', nome),
  D.manca(v) ? crea('span', 'na', 'non disponibile') : pillola(v ? 'Attivo' : 'Spento', v ? 'verde' : 'grigio'));
export const nota = (testo, colore = '') => crea('p', 'nota larga ' + colore, testo);

// Dati che da Internet non arrivano mai
export const NON_QUI = 'Questi dati da qui non si possono leggere: si vedono sul display o sul sito della centralina.';
// Che cosa scrivere finché manca la risposta della centralina
export const attesa = letti => nota(letti.assenti || letti.problema || 'Lettura dalla centralina in corso...');

// Pulsante che manda un comando. "cosa" = che cosa cambia, da mostrare prima della conferma.
// app.js lo disattiva quando non si può comandare (vedi "impedimento" in dati.js).
export function azione(scritta, comando, arg, cosa, { secondario = false, fermo = false } = {}) {
  const b = crea('button', 'azione' + (secondario ? ' secondaria' : ''), scritta);
  b.type = 'button';
  Object.assign(b.dataset, { comando, arg: JSON.stringify(arg), cosa });
  if (fermo) b.dataset.fermo = '1';
  b.disabled = true;
  return b;
}
// Riga di pulsanti; con un firmware che non accetta comandi non c'è
export const azioni = (s, ...pulsanti) => D.manca(s.comandi) ? null : crea('div', 'azioni', ...pulsanti);
// Attiva o disattiva un valore del clima
export const cambiaClima = (s, campo, adesso, nome, si, no) => azioni(s,
  azione(adesso ? 'Disattiva' : 'Attiva', 'clima_cambia', { [campo]: !adesso }, `${nome}: da ${adesso ? si : no} a ${adesso ? no : si}`));
