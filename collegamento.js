// Da dove arrivano i dati. Per ora solo dalla demo; il collegamento vero al server si aggiunge qui.
// ascolta(c) riceve sempre { rete, online, stato, ricevuto }: vedi "situazione" in dati.js.
import { avviaDemo, elencoCasi } from './demo.js';

export function collega(ascolta) {
  return { demo: true, casi: elencoCasi, ...avviaDemo(ascolta) };
}
