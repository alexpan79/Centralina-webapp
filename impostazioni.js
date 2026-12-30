// Pagina Impostazioni: stesso menu e stesse sezioni del display. Da qui si cambia solo quello che la centralina permette.
import * as D from './dati.js';
import { crea, icona, pillola } from './disegni.js';
import { scheda, testata, riga, rigaSiNo, nota, attesa, azione, azioni, cambiaClima } from './pezzi.js';
import { modifica } from './modulo.js';

const tessera = (dove, simbolo, tinta, titolo, spiega) => {
  const a = crea('a', 'tessera ' + tinta, crea('span', 'cerchio', icona(simbolo)),
    crea('span', '', crea('strong', '', titolo), spiega && crea('small', '', spiega)));
  a.href = '#impostazioni/' + dove;
  return a;
};

const gradi = v => D.valore(v, '°C', 1), perc = v => D.valore(v, '%'), minuti = v => D.valore(v, 'min'), ppm = v => D.valore(v, 'ppm'), lux = v => D.valore(v, 'lux');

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
  tessera('all_tempi', 'campana', 't_ambra', 'Tempi allarmi'),
  tessera('all_luce', 'lampo', 't_cielo', 'Allarmi luce'),
  tessera('all_calore', 'fiamma', 't_rosso', 'Non scalda'))];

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
    modifica(s, 'Luci', 'luci_cambia', [
      { k: 'led_giorno', nome: 'LED accesi tutto il giorno (gli altri solo alba e tramonto)', tipo: 'bit', voci: ['LED 1', 'LED 2', 'LED 3'], v: i.led_giorno },
      { k: 'gruppo2_uguale', nome: 'LED 2 e neon 2: stessi orari degli 1', tipo: 'sino', v: i.gruppo2_uguale },
      { k: 'led3_max', nome: 'Potenza massima del LED 3', tipo: 'numero', min: 5, max: 100, unita: '%', v: i.led3_max },
      { k: 'nott_attiva', nome: 'Accendi la luce notturna', tipo: 'sino', v: i.nott_attiva },
      { k: 'nott_livello', nome: 'Luminosità della luce notturna', tipo: 'numero', min: 1, max: 50, unita: '%', v: i.nott_livello }]),
    scheda(testata('grafico', 'verde', 'Giornata tipo'), riga('Giorno', D.manca(i.giornata_tipo) ? D.valore(null, '', 0, VECCHIA)
        : { testo: i.giornata_tipo ? D.dataBreve(i.giornata_tipo) : 'nessuno' }),
      nota('Il giorno di riferimento per la luce: nella pagina Grafici gli altri giorni si confrontano con lui. Può essere oggi, un giorno futuro o uno già registrato.'),
      !D.manca(i.giornata_tipo) && modifica(s, 'Giornata tipo', 'luci_cambia', [
        { k: 'giornata_tipo', nome: 'Giorno (vuoto = nessuno)', tipo: 'data', iso: true, vuota: true, v: i.giornata_tipo }])),
    nota('Alba, tramonto e ore di luce si scelgono solo nella pagina Programmi.')].filter(Boolean);
}

const VECCHIA = 'serve la centralina 2.16.0';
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
    const oggi = s.ora?.slice(0, 10);
    const aggiungi = elenco.length < 8 && oggi && modifica(s, 'Nuovo trattamento', segna + '_aggiungi', [
      { k: 'nome', nome: 'Nome', tipo: 'testo', max: 31, v: '' },
      { k: 'data', nome: 'Prima somministrazione', tipo: 'data', iso: true, v: oggi },
      { k: 'dosi', nome: 'Quante in tutto', tipo: 'numero', min: 1, max: 50, v: 1 },
      { k: 'intervallo', nome: 'Una ogni', tipo: 'numero', min: 1, max: 365, unita: 'giorni', v: 1 }], { scritta: 'Aggiungi un trattamento', nuovo: true });
    if (!elenco.length) return [nota('Nessun trattamento.'), aggiungi].filter(Boolean);
    return [...elenco.map((t, i) => {
      const arg = { i, nome: t.nome, fatte: t.fatte };
      const finito = t.fatte >= t.dosi, g = Math.abs(t.mancano), giorni = `${g} ${g === 1 ? 'giorno' : 'giorni'}`;
      const [stato, colore] = finito ? ['Finito', 'verde'] : D.manca(t.mancano) ? ['--', 'grigio'] : t.mancano === 0 ? ['Da fare oggi', 'arancio']
        : t.mancano < 0 ? ['In ritardo di ' + giorni, 'rosso'] : ['Tra ' + giorni, 'ciano'];
      return scheda(testata(nome, colore, t.nome), pillola(stato, colore),
        riga('Fatte', { testo: `${t.fatte} di ${t.dosi}` }), riga('Una ogni', { testo: `${t.intervallo} ${t.intervallo === 1 ? 'giorno' : 'giorni'}` }),
        !finito && riga('Prossima', { testo: D.dataBreve(D.aggiungiGiorni(t.data, t.intervallo * t.fatte)) }),
        azioni(s, !finito && azione('Segna fatto', segna + '_fatto', arg, `${t.nome}: segna fatta la dose ${t.fatte + 1} di ${t.dosi}`),
          t.fatte > 0 && azione("Annulla l'ultima", segna + '_annulla', arg, `${t.nome}: annulla la dose ${t.fatte} di ${t.dosi}`, { secondario: true }),
          azione('Elimina', segna + '_elimina', arg, `Vuoi eliminare "${t.nome}" dall'elenco?\nDosi già fatte: ${t.fatte} di ${t.dosi}.\nUna volta eliminato non si può recuperare.`, { secondario: true })));
    }), aggiungi].filter(Boolean);
  };
}

function sonde(s, { corr_leggi: k }) {
  const segno = (v, u) => ({ testo: (v > 0 ? '+' : '') + D.numero(v, 1) + ' ' + u });
  const una = (nome, simbolo, colore, id, t, u) => scheda(testata(simbolo, colore, nome),
    riga('Adesso', D.manca(t) ? D.valore(null, '', 0, D.percheSensore(s, id)) : { testo: gradi(t).testo + (D.manca(u) ? '' : `, ${D.numero(u, 1)} %`) }),
    riga('Correzione temperatura', segno(k[id + '_t'].v, '°C')), k[id + '_u'] && riga('Correzione umidità', segno(k[id + '_u'].v, 'punti')),
    modifica(s, nome, 'corr_salva', [['_t', 'Correzione temperatura', '°C'], ['_u', 'Correzione umidità', 'punti']].filter(([f]) => k[id + f])
      .map(([f, come, unita]) => ({ k: id + f, nome: come, tipo: 'numero', min: k[id + f].min, max: k[id + f].max, unita, dec: 1, v: k[id + f].v })),
    { avviso: 'Valori di partenza: ' + ['_t', '_u'].filter(f => k[id + f]).map(f => segno(k[id + f].p, f === '_t' ? '°C' : 'punti').testo).join(', ')
        + '. La misura corretta arriva entro un minuto.' }));
  return k && [una('Sonda 1 (SHT41)', 'termometro', 'ciano', 'amb1', s.t_amb1, s.u_amb1),
    una('Sonda 2 (BME680)', 'termometro', 'blu', 'amb2', s.t_amb2, s.u_amb2), una('Nido (DS18B20)', 'nido', 'viola', 'nido', s.t_nido),
    nota('Numero aggiunto alla misura. "Adesso" è già corretto.')];
}

function telegram(s, { telegram_stato: t }) {
  const FASI = { spento: ['Non collegato', 'grigio'], attesa: ['Collegamento in corso', 'ambra'], codice: ['In attesa del codice', 'ambra'],
                 collegato: ['Collegato', 'verde'], errore: ['Errore', 'rosso'] };
  return t && [scheda(testata('telegram', 'ciano', 'Collegamento', pillola(...(FASI[t.fase] ?? ['--', 'grigio']))),
      nota('Il collegamento al bot si fa solo dal display o dal sito.')),
    scheda(testata('campana', 'ambra', 'Avvisi da mandare'), rigaSiNo('Allarmi di clima e nido', t.avvisi.clima), rigaSiNo('Guasti', t.avvisi.guasti),
      rigaSiNo('Riavvio della centralina', t.avvisi.riavvio), rigaSiNo('Fine del programma luci', t.avvisi.programma),
      rigaSiNo('Trattamenti di oggi (alle 8:00)', t.avvisi.trattamenti), rigaSiNo('Riepilogo del giorno (alle 20:00)', t.avvisi.riepilogo),
      modifica(s, 'Avvisi da mandare', 'telegram_avvisi', [['clima', 'Allarmi di clima e nido'], ['guasti', 'Guasti'], ['riavvio', 'Riavvio della centralina'],
        ['programma', 'Fine del programma luci'], ['trattamenti', 'Trattamenti di oggi (alle 8:00)'], ['riepilogo', 'Riepilogo del giorno (alle 20:00)']]
        .map(([k, nome]) => ({ k, nome, tipo: 'sino', v: t.avvisi[k] }))),
      nota('Dalle 22:00 alle 7:00 arrivano senza suono, tranne clima e guasti.'))];
}

// indirizzo: [titolo, pagina "Indietro", contenuto]
const SEZIONI = {
  luci: ['Luci', '', sezioneLuci],
  clima: ['Ambientale', '', menuClima],
  risc: ['Riscaldamento', 'clima', conClima((k, s) => [rigaSiNo('Riscaldamento in funzione', k.risc_attivo),
    cambiaClima(s, 'risc_attivo', k.risc_attivo, 'Riscaldamento', 'attivo', 'non attivo'), riga('Acceso sotto', gradi(k.soglia)), sceglieTemperatura(s, k),
    riga('Margine per spegnersi', gradi(k.margine)), riga('Temperatura ridotta', gradi(k.soglia_ridotta)), ...fasce(k.risc_fasce, 'nessuna'),
    nota('Dentro le fasce vale la temperatura impostata, fuori quella ridotta. Senza fasce vale sempre quella impostata.'),
    modifica(s, 'Riscaldamento', 'clima_cambia', [
      { k: 'margine', nome: 'Margine per spegnersi', tipo: 'numero', min: .1, max: 5, unita: '°C', dec: 1, v: k.margine },
      { k: 'soglia_ridotta', nome: 'Temperatura ridotta', tipo: 'numero', min: 0, max: k.soglia, unita: '°C', dec: 1, v: k.soglia_ridotta },
      { k: 'risc_fasce', nome: 'Fasce orarie', tipo: 'fasce', v: k.risc_fasce }])])],
  vent: ['Ventola', 'clima', conClima((k, s) => [rigaSiNo('Ventola in funzione', k.vent_attiva),
    cambiaClima(s, 'vent_attiva', k.vent_attiva, 'Ventola', 'attiva', 'non attiva'), ...fasce(k.fasce, 'nessuna'),
    nota('È accesa dentro le fasce, uguali ogni giorno, e quando la chiedono CO2 o umidità.'),
    modifica(s, 'Ventola', 'clima_cambia', [
      { k: 'fasce', nome: 'Fasce orarie', tipo: 'fasce', v: k.fasce }])])],
  auto: ['CO2 e umidità', 'clima', conClima((k, s) => [rigaSiNo('Comandata dalla CO2', k.vent_co2), riga('CO2: accensione', ppm(k.co2_on)),
    riga('CO2: spegnimento', ppm(k.co2_off)), rigaSiNo("Comandata dall'umidità", k.vent_umid), riga('Umidità: accensione', perc(k.umid_on)),
    riga('Umidità: spegnimento', perc(k.umid_off)), riga('Ritardo accensione', minuti(k.vent_ritardo)), riga('Tempo minimo accesa', minuti(k.vent_min_acceso)),
    riga('Tempo minimo spenta', minuti(k.vent_min_spento)), riga('Minima per ventilare', gradi(k.vent_t_min)),
    nota('Sotto la minima per ventilare CO2 e umidità non accendono la ventola; le fasce valgono sempre.'),
    modifica(s, 'CO2 e umidità', 'clima_cambia', [
      { k: 'vent_co2', nome: 'Comandata dalla CO2', tipo: 'sino', v: k.vent_co2 },
      { k: 'co2_on', nome: 'CO2: accensione', tipo: 'numero', min: 500, max: 5000, unita: 'ppm', dec: 0, v: k.co2_on },
      { k: 'co2_off', nome: 'CO2: spegnimento', tipo: 'numero', min: 400, max: 4900, unita: 'ppm', dec: 0, v: k.co2_off },
      { k: 'vent_umid', nome: "Comandata dall'umidità", tipo: 'sino', v: k.vent_umid },
      { k: 'umid_on', nome: 'Umidità: accensione', tipo: 'numero', min: 2, max: 99, unita: '%', dec: 0, v: k.umid_on },
      { k: 'umid_off', nome: 'Umidità: spegnimento', tipo: 'numero', min: 1, max: 98, unita: '%', dec: 0, v: k.umid_off },
      { k: 'vent_ritardo', nome: 'Ritardo accensione', tipo: 'numero', min: 1, max: 60, unita: 'min', dec: 0, v: k.vent_ritardo },
      { k: 'vent_min_acceso', nome: 'Tempo minimo accesa', tipo: 'numero', min: 1, max: 120, unita: 'min', dec: 0, v: k.vent_min_acceso },
      { k: 'vent_min_spento', nome: 'Tempo minimo spenta', tipo: 'numero', min: 1, max: 120, unita: 'min', dec: 0, v: k.vent_min_spento },
      { k: 'vent_t_min', nome: 'Minima per ventilare', tipo: 'numero', min: 0, max: 40, unita: '°C', dec: 1, v: k.vent_t_min }])])],
  all_amb: ['Allarmi ambiente', 'clima', conClima((k, s) => [rigaSiNo('Allarmi ambiente attivi', k.all_attivi),
    cambiaClima(s, 'all_attivi', k.all_attivi, 'Allarmi ambiente', 'accesi', 'spenti'), riga('Temperatura minima', gradi(k.all_t_min)),
    riga('Temperatura massima', gradi(k.all_t_max)), riga('Umidità minima', perc(k.all_u_min)), riga('Umidità massima', perc(k.all_u_max)),
    modifica(s, 'Allarmi ambiente', 'clima_cambia', [
      { k: 'all_t_min', nome: 'Temperatura minima', tipo: 'numero', min: 0, max: 50, unita: '°C', dec: 1, v: k.all_t_min },
      { k: 'all_t_max', nome: 'Temperatura massima', tipo: 'numero', min: 0, max: 50, unita: '°C', dec: 1, v: k.all_t_max },
      { k: 'all_u_min', nome: 'Umidità minima', tipo: 'numero', min: 0, max: 100, unita: '%', dec: 0, v: k.all_u_min },
      { k: 'all_u_max', nome: 'Umidità massima', tipo: 'numero', min: 0, max: 100, unita: '%', dec: 0, v: k.all_u_max }])])],
  all_nido: ['Allarmi nido', 'clima', conClima((k, s) => [rigaSiNo('Allarmi nido attivi', k.nido_attivi),
    cambiaClima(s, 'nido_attivi', k.nido_attivi, 'Allarmi nido', 'accesi', 'spenti'), riga('Nido: minima', gradi(k.nido_t_min)),
    riga('Nido: massima', gradi(k.nido_t_max)), nota('Da accendere solo quando la sonda del nido è montata.'),
    modifica(s, 'Allarmi nido', 'clima_cambia', [
      { k: 'nido_t_min', nome: 'Minima', tipo: 'numero', min: 0, max: 50, unita: '°C', dec: 1, v: k.nido_t_min },
      { k: 'nido_t_max', nome: 'Massima', tipo: 'numero', min: 0, max: 50, unita: '°C', dec: 1, v: k.nido_t_max }])])],
  all_tempi: ['Ritardo e rientro', 'clima', conClima((k, s) => [riga('Ritardo', minuti(k.all_ritardo)), riga('Rientro temperatura', gradi(k.all_rientro_t)),
    riga('Rientro umidità', perc(k.all_rientro_u)),
    nota("Valgono per gli allarmi ambiente e nido. L'allarme parte dopo il ritardo e si chiude quando il valore rientra di almeno il rientro."),
    modifica(s, 'Ritardo e rientro', 'clima_cambia', [
      { k: 'all_ritardo', nome: 'Ritardo', tipo: 'numero', min: 1, max: 120, unita: 'min', dec: 0, v: k.all_ritardo },
      { k: 'all_rientro_t', nome: 'Rientro temperatura', tipo: 'numero', min: .1, max: 5, unita: '°C', dec: 1, v: k.all_rientro_t },
      { k: 'all_rientro_u', nome: 'Rientro umidità', tipo: 'numero', min: 1, max: 20, unita: '%', dec: 0, v: k.all_rientro_u }])])],
  all_luce: ['Allarmi luce', 'clima', conClima((k, s) => D.manca(k.notte_attivo) ? [nota('Non disponibile: ' + VECCHIA + '.')] : [
    rigaSiNo('Luce accesa di notte', k.notte_attivo), riga('Luce oltre', lux(k.notte_lux)), riga('Per almeno', minuti(k.notte_minuti)),
    nota("Con le luci spente e buio anche fuori. Prima di accenderlo leggere i lux di notte, al buio, e mettere un valore un po' più alto."),
    modifica(s, 'Luce accesa di notte', 'clima_cambia', [
      { k: 'notte_attivo', nome: 'Avvisami', tipo: 'sino', v: k.notte_attivo },
      { k: 'notte_lux', nome: 'Luce oltre', tipo: 'numero', min: 0, max: 1000, unita: 'lux', dec: 0, v: k.notte_lux },
      { k: 'notte_minuti', nome: 'Per almeno', tipo: 'numero', min: 1, max: 120, unita: 'min', dec: 0, v: k.notte_minuti }]),
    rigaSiNo('Luci che non si accendono', k.luci_attivo), riga('Luce sotto', lux(k.luci_lux)), riga('Per almeno', minuti(k.luci_minuti)),
    nota("Controlla LUX ambiente centrale con la luce a regime. Prima di accenderlo leggere i lux a luci accese, in un'ora buia, e mettere circa la metà."),
    modifica(s, 'Luci che non si accendono', 'clima_cambia', [
      { k: 'luci_attivo', nome: 'Avvisami', tipo: 'sino', v: k.luci_attivo },
      { k: 'luci_lux', nome: 'Luce sotto', tipo: 'numero', min: 0, max: 20000, unita: 'lux', dec: 0, v: k.luci_lux },
      { k: 'luci_minuti', nome: 'Per almeno', tipo: 'numero', min: 1, max: 120, unita: 'min', dec: 0, v: k.luci_minuti }])])],
  all_calore: ['Non scalda', 'clima', conClima((k, s) => D.manca(k.calore_attivo) ? [nota('Non disponibile: ' + VECCHIA + '.')] : [
    rigaSiNo('Avvisa se non scalda', k.calore_attivo), riga('Acceso da', minuti(k.calore_minuti)), riga('Senza salire di', gradi(k.calore_salita)),
    nota('Il riscaldamento è acceso ma la temperatura non sale. Prima di accenderlo guardare nei grafici quanto ci mette, e mettere un tempo più lungo.'),
    modifica(s, 'Non scalda', 'clima_cambia', [
      { k: 'calore_attivo', nome: 'Avvisami', tipo: 'sino', v: k.calore_attivo },
      { k: 'calore_minuti', nome: 'Acceso da (almeno 10 per usarlo)', tipo: 'numero', min: 0, max: 600, unita: 'min', dec: 0, v: k.calore_minuti },
      { k: 'calore_salita', nome: 'Senza salire di', tipo: 'numero', min: .1, max: 5, unita: '°C', dec: 1, v: k.calore_salita }])])],
  antipar: ['Antiparassitari', '', trattamenti('antipar_elenco', 'scudo', 'antipar')],
  medicin: ['Medicinali', '', trattamenti('medic_elenco', 'pillole', 'medic')],
  rete: ['Rete Wi-Fi', '', s => [scheda(riga('Wi-Fi della centralina', D.siNo(s.rete?.wifi, 'collegato', 'non collegato')),
    nota('Nome, password e indirizzo della rete non escono mai dalla centralina. La rete si cambia solo dal display o dal sito.'))]],
  copia: ['Copia e ripristino', '', () => [scheda(testata('copia', 'ciano', 'Copia automatica'),
      nota('A ogni modifica la centralina scrive da sola una copia di tutte le impostazioni sulla microSD del display: non serve farla a mano.')),
    scheda(testata('scudo', 'verde', 'Solo dal display o dal sito'),
      nota('Ricaricare una copia e tornare ai valori di fabbrica non si può fare da lontano, per sicurezza.'))]],
  sonde: ['Correzione sonde', '', sonde],
  telegram: ['Telegram', '', telegram],
  app: ['Web app', '', () => []],   // il contenuto è scritto in index.html
};

export function impostazioni(s, letti, dove) {
  const sez = SEZIONI[dove];
  if (!sez) return menu(s);
  const [titolo, indietro, contenuto] = sez;
  const a = crea('a', 'indietro', icona('indietro'), 'Indietro');
  a.href = '#impostazioni' + (indietro && '/' + indietro);
  const dentro = dove === 'clima' || dove === 'app' || s ? contenuto(s, letti) : null;
  return [crea('div', 'titolo larga', a, crea('h2', '', titolo)),
    ...(dentro ?? [attesa(letti)])].filter(Boolean);
}
