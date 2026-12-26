// Da dove arrivano i dati. Per ora solo dalla demo; il collegamento vero al server si aggiunge qui.
// ascolta(c) riceve sempre { rete, online, stato, ricevuto, letti, storico }: vedi "situazione" in dati.js.
// letti = risposte dei comandi che leggono; storico(giorno) = valori di un giorno per i grafici.
import { avviaDemo, elencoCasi } from './demo.js';

export function collega(ascolta) {
  return { demo: true, casi: elencoCasi, ...avviaDemo(ascolta) };
}
