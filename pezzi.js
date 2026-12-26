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

// Con il server vero, dove manca la risposta della centralina
export const NON_QUI = 'Questi dati da qui non si possono ancora leggere: si vedono sul display o sul sito della centralina.';
