// Pagina Impostazioni: stesso menu e stesse sezioni del display. Da qui si cambia solo quello che la centralina permette.
import * as D from './dati.js';
import { crea, icona, pillola } from './disegni.js';
import { scheda, testata, riga, rigaSiNo, nota, attesa, azione, azioni, cambiaClima, NON_QUI } from './pezzi.js';

const tessera = (dove, simbolo, tinta, titolo, spiega) => {
  const a = crea('a', 'tessera ' + tinta, crea('span', 'cerchio', icona(simbolo)),
    crea('span', '', crea('strong', '', titolo), spiega && crea('small', '', spiega)));
  a.href = '#impostazioni/' + dove;
  return a;
};

const gradi = v => D.valore(v, '°C', 1), perc = v => D.valore(v, '%'), minuti = v => D.valore(v, 'min'), ppm = v => D.valore(v, 'ppm');
const SOLO_VISTA = 'Da qui si guardano soltanto: si cambiano dal display o dal sito.';
const ALTRO = 'Gli altri valori si cambiano dal display o dal sito.';

function menu(s) {
  const daFare = n => D.manca(n) ? '' : n > 0 ? `${n} da fare oggi` : 'Niente da fare oggi';
  return [crea('div', 'menu',
    tessera('luci', 'lampo', 't_ambra', 'Luci', 'LED e notte'),
    tessera('clima', 'casa', 't_acqua', 'Ambientale', 'Clima e allarmi'),
    tessera('antipar', 'scudo', 't_viola', 'Antiparassitari', daFare(s?.prom?.antipar)),
    tessera('medicin', 'pillole', 't_rosso', 'Medicinali', daFare(s?.prom?.medicin)),
    tessera('rete', 'wifi', 't_cielo', 'Rete Wi-Fi', s?.rete ? (s.rete.wifi ? 'Collegata' : 'Non collegata') : ''),
    tessera('copia', 'copia', 't_grigio', 'Copia', 'Copia e ripristino'),
    tessera('sonde', 'termometro', 't_arancio', 'Sonde', 'Correzione sonde'),
    tessera('telegram', 'telegram', 't_cielo', 'Telegram', 'Dal telefono'),
    tessera('app', 'telefono', 't_verde', 'Web app', 'Collegamento e versione'))];
}

const menuClima = () => [crea('div', 'menu',
  tessera('risc', 'fiamma', 't_rosso', 'Riscaldamento'),
  tessera('vent', 'ventola', 't_verde', 'Ventola'),
  tessera('auto', 'aria', 't_acqua', 'CO2 e umidità'),
  tessera('all_amb', 'attenzione', 't_arancio', 'Allarmi ambiente'),
  tessera('all_nido', 'nido', 't_viola', 'Allarmi nido'),
  tessera('all_tempi', 'campana', 't_ambra', 'Tempi allarmi'))];

const fasce = (elenco, vuoto) => !elenco ? [] : elenco.length
  ? elenco.map((f, n) => riga(`Fascia ${n + 1}`, { testo: `dalle ${f.da} alle ${f.a}` })) : [riga('Fasce', { testo: vuoto })];

function sezioneLuci(s, { luci_leggi: i }) {
  const funzione = n => ({ testo: i.led_giorno & 1 << n ? 'Tutto il giorno' : 'Solo alba e tramonto' });
  return i && [
    scheda(testata('lampo', 'ambra', 'Funzione dei LED'), riga('LED 1', funzione(0)), riga('LED 2', funzione(1)), riga('LED 3', funzione(2)),
      rigaSiNo('LED 2 e neon 2: stessi orari degli 1', i.gruppo2_uguale)),
    scheda(testata('lampo', 'ciano', 'LED 3'), riga('Potenza massima', perc(i.led3_max)),
      nota('Il LED 3 non supera mai questo valore: alba e tramonto si adattano.')),
    scheda(testata('luna', 'viola', 'Luce notturna'), rigaSiNo('Accendi la luce notturna', i.nott_attiva), riga('Luminosità', perc(i.nott_livello)),
      nota('In fase di inserimento: non ancora attiva.', 'arancio')),
    nota('Alba, tramonto e ore di luce si scelgono solo nella pagina Programmi.')];
}

const conClima = f => (s, { clima_leggi: k }) => k && [scheda(...f(k, s))];

// Temperatura del riscaldamento: una casella libera, con - e + per ritoccarla. I limiti sono gli stessi della centralina.
// Il valore scritto lo legge app.js quando si preme Imposta.
function sceglieTemperatura(s, k) {
  if (D.manca(s.comandi)) return null;
  const casella = crea('input', 'temperatura');
  casella.id = 'scelta_soglia';
  casella.setAttribute('inputmode', 'decimal');
  casella.setAttribute('autocomplete', 'off');
  casella.setAttribute('maxlength', '5');
  casella.setAttribute('aria-label', 'Nuova temperatura in gradi');
  casella.setAttribute('value', Math.min(20, Math.max(10, k.soglia)).toFixed(1).replace('.', ','));
  const passo = (segno, valore, nome) => {
    const b = crea('button', 'azione secondaria passo', segno);
    b.type = 'button';
    b.dataset.passo = valore;
    b.setAttribute('aria-label', nome);
    return b;
  };
  const imposta = azione('Imposta', 'clima_cambia', {}, '');
  Object.assign(imposta.dataset, { scelta: 'soglia', adesso: k.soglia, ridotta: k.risc_fasce?.length ? k.soglia_ridotta : '' });
  return crea('div', '', crea('div', 'azioni', passo('−', -.5, 'Mezzo grado in meno'), casella, passo('+', .5, 'Mezzo grado in più'), imposta),
    nota('Da 10,0 a 20,0 °C'));
}

function trattamenti(comando, nome, segna) {
  return (s, letti) => {
    const elenco = letti[comando]?.elenco;
    if (!elenco) return null;
    if (!elenco.length) return [nota('Nessun trattamento.')];
    return elenco.map((t, i) => {
      const arg = { i, nome: t.nome, fatte: t.fatte };
      const finito = t.fatte >= t.dosi, g = Math.abs(t.mancano), giorni = `${g} ${g === 1 ? 'giorno' : 'giorni'}`;
      const [stato, colore] = finito ? ['Finito', 'verde'] : D.manca(t.mancano) ? ['--', 'grigio'] : t.mancano === 0 ? ['Da fare oggi', 'arancio']
        : t.mancano < 0 ? ['In ritardo di ' + giorni, 'rosso'] : ['Tra ' + giorni, 'ciano'];
      return scheda(testata(nome, colore, t.nome), pillola(stato, colore),
        riga('Fatte', { testo: `${t.fatte} di ${t.dosi}` }), riga('Una ogni', { testo: `${t.intervallo} ${t.intervallo === 1 ? 'giorno' : 'giorni'}` }),
        !finito && riga('Prossima', { testo: D.dataBreve(D.aggiungiGiorni(t.data, t.intervallo * t.fatte)) }),
        azioni(s, !finito && azione('Segna fatto', segna + '_fatto', arg, `${t.nome}: segna fatta la dose ${t.fatte + 1} di ${t.dosi}`),
          t.fatte > 0 && azione("Annulla l'ultima", segna + '_annulla', arg, `${t.nome}: annulla la dose ${t.fatte} di ${t.dosi}`, { secondario: true })));
    });
  };
}

function sonde(s, { corr_leggi: k }) {
  const segno = (v, u) => ({ testo: (v > 0 ? '+' : '') + D.numero(v, 1) + ' ' + u });
  const una = (nome, simbolo, colore, id, t, u) => scheda(testata(simbolo, colore, nome),
    riga('Adesso', D.manca(t) ? D.valore(null, '', 0, D.percheSensore(s, id)) : { testo: gradi(t).testo + (D.manca(u) ? '' : `, ${D.numero(u, 1)} %`) }),
    riga('Correzione temperatura', segno(k[id + '_t'].v, '°C')), k[id + '_u'] && riga('Correzione umidità', segno(k[id + '_u'].v, 'punti')));
  return k && [una('Sonda 1 (SHT41)', 'termometro', 'ciano', 'amb1', s.t_amb1, s.u_amb1),
    una('Sonda 2 (BME680)', 'termometro', 'blu', 'amb2', s.t_amb2, s.u_amb2), una('Nido (DS18B20)', 'nido', 'viola', 'nido', s.t_nido),
    nota('Numero aggiunto alla misura. "Adesso" è già corretto. Le correzioni si cambiano solo dal display o dal sito.')];
}

function telegram(s, { telegram_stato: t }) {
  const FASI = { spento: ['Non collegato', 'grigio'], attesa: ['Collegamento in corso', 'ambra'], codice: ['In attesa del codice', 'ambra'],
                 collegato: ['Collegato', 'verde'], errore: ['Errore', 'rosso'] };
  return t && [scheda(testata('telegram', 'ciano', 'Collegamento', pillola(...(FASI[t.fase] ?? ['--', 'grigio']))),
      nota('Il collegamento al bot si fa solo dal display o dal sito.')),
    scheda(testata('campana', 'ambra', 'Avvisi da mandare'), rigaSiNo('Allarmi di clima e nido', t.avvisi.clima), rigaSiNo('Guasti', t.avvisi.guasti),
      rigaSiNo('Riavvio della centralina', t.avvisi.riavvio), rigaSiNo('Fine del programma luci', t.avvisi.programma),
      rigaSiNo('Trattamenti di oggi (alle 8:00)', t.avvisi.trattamenti), rigaSiNo('Riepilogo del giorno (alle 20:00)', t.avvisi.riepilogo),
      nota('Dalle 22:00 alle 7:00 arrivano senza suono, tranne clima e guasti.'))];
}

// indirizzo: [titolo, pagina "Indietro", contenuto, frase in fondo (true = si guarda soltanto)]
const SEZIONI = {
  luci: ['Luci', '', sezioneLuci, true],
  clima: ['Ambientale', '', menuClima],
  risc: ['Riscaldamento', 'clima', conClima((k, s) => [rigaSiNo('Riscaldamento in funzione', k.risc_attivo),
    cambiaClima(s, 'risc_attivo', k.risc_attivo, 'Riscaldamento', 'attivo', 'non attivo'), riga('Acceso sotto', gradi(k.soglia)), sceglieTemperatura(s, k),
    riga('Margine per spegnersi', gradi(k.margine)), riga('Temperatura ridotta', gradi(k.soglia_ridotta)), ...fasce(k.risc_fasce, 'nessuna'),
    nota('Dentro le fasce vale la temperatura impostata, fuori quella ridotta. Senza fasce vale sempre quella impostata.')]), ALTRO],
  vent: ['Ventola', 'clima', conClima((k, s) => [rigaSiNo('Ventola in funzione', k.vent_attiva),
    cambiaClima(s, 'vent_attiva', k.vent_attiva, 'Ventola', 'attiva', 'non attiva'), ...fasce(k.fasce, 'nessuna'),
    nota('È accesa dentro le fasce, uguali ogni giorno, e quando la chiedono CO2 o umidità.')]), ALTRO],
  auto: ['CO2 e umidità', 'clima', conClima(k => [rigaSiNo('Comandata dalla CO2', k.vent_co2), riga('CO2: accensione', ppm(k.co2_on)),
    riga('CO2: spegnimento', ppm(k.co2_off)), rigaSiNo("Comandata dall'umidità", k.vent_umid), riga('Umidità: accensione', perc(k.umid_on)),
    riga('Umidità: spegnimento', perc(k.umid_off)), riga('Ritardo accensione', minuti(k.vent_ritardo)), riga('Tempo minimo accesa', minuti(k.vent_min_acceso)),
    riga('Tempo minimo spenta', minuti(k.vent_min_spento)), riga('Minima per ventilare', gradi(k.vent_t_min)),
    nota('Sotto la minima per ventilare CO2 e umidità non accendono la ventola; le fasce valgono sempre.')]), true],
  all_amb: ['Allarmi ambiente', 'clima', conClima((k, s) => [rigaSiNo('Allarmi ambiente attivi', k.all_attivi),
    cambiaClima(s, 'all_attivi', k.all_attivi, 'Allarmi ambiente', 'accesi', 'spenti'), riga('Temperatura minima', gradi(k.all_t_min)),
    riga('Temperatura massima', gradi(k.all_t_max)), riga('Umidità minima', perc(k.all_u_min)), riga('Umidità massima', perc(k.all_u_max))]), ALTRO],
  all_nido: ['Allarmi nido', 'clima', conClima((k, s) => [rigaSiNo('Allarmi nido attivi', k.nido_attivi),
    cambiaClima(s, 'nido_attivi', k.nido_attivi, 'Allarmi nido', 'accesi', 'spenti'), riga('Nido: minima', gradi(k.nido_t_min)),
    riga('Nido: massima', gradi(k.nido_t_max)), nota('Da accendere solo quando la sonda del nido è montata.')]), ALTRO],
  all_tempi: ['Ritardo e rientro', 'clima', conClima(k => [riga('Ritardo', minuti(k.all_ritardo)), riga('Rientro temperatura', gradi(k.all_rientro_t)),
    riga('Rientro umidità', perc(k.all_rientro_u)),
    nota("Valgono per gli allarmi ambiente e nido. L'allarme parte dopo il ritardo e si chiude quando il valore rientra di almeno il rientro.")]), true],
  antipar: ['Antiparassitari', '', trattamenti('antipar_elenco', 'scudo', 'antipar'), 'I trattamenti si aggiungono e si eliminano dal display o dal sito.'],
  medicin: ['Medicinali', '', trattamenti('medic_elenco', 'pillole', 'medic'), 'I trattamenti si aggiungono e si eliminano dal display o dal sito.'],
  rete: ['Rete Wi-Fi', '', s => [scheda(riga('Wi-Fi della centralina', D.siNo(s.rete?.wifi, 'collegato', 'non collegato')),
    nota('Nome, password e indirizzo della rete non escono mai dalla centralina. La rete si cambia solo dal display o dal sito.'))]],
  copia: ['Copia e ripristino', '', () => [scheda(testata('copia', 'ciano', 'Solo dal display o dal sito'),
    nota('Copie delle impostazioni e ripristino di fabbrica non si fanno mai da lontano, per sicurezza.'))]],
  sonde: ['Correzione sonde', '', sonde],
  telegram: ['Telegram', '', telegram],
  app: ['Web app', '', () => []],   // il contenuto è scritto in index.html
};

export function impostazioni(s, letti, dove) {
  const sez = SEZIONI[dove];
  if (!sez) return menu(s);
  const [titolo, indietro, contenuto, frase] = sez;
  const a = crea('a', 'indietro', icona('indietro'), 'Indietro');
  a.href = '#impostazioni' + (indietro && '/' + indietro);
  const dentro = dove === 'clima' || dove === 'app' || s ? contenuto(s, letti) : null;
  return [crea('div', 'titolo larga', a, crea('h2', '', titolo)),
    ...(dentro ?? [dove === 'sonde' || dove === 'telegram' ? nota(NON_QUI) : attesa(letti)]),
    frase && dentro && nota(frase === true || D.manca(s?.comandi) ? SOLO_VISTA : frase)].filter(Boolean);
}
