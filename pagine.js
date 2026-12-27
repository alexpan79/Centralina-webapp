// Le pagine Dati, Ambiente, Luci, Programmi e Test, come sul display.
// s = "stato"; letti = risposte dei comandi che leggono, con il loro nome (prog_elenco, luci_leggi...)
import * as D from './dati.js';
import { crea, icona, cerchio, pillola, barra, arcoLed, lampada, arcoSole } from './disegni.js';
import { scheda, testata, riga, nota, attesa, azione, azioni } from './pezzi.js';
import { modifica } from './modulo.js';

// ---------------------------------------------------------------- Dati (i widget del display)

const NOMI_FASE = { alba: ['Alba', 'sole'], giorno: ['Giorno', 'sole'], tramonto: ['Tramonto', 'sole'], notte: ['Notte', 'luna'] };

function cielo(s) {
  const g = D.giornata(s), l = s.luci ?? {};
  const speciale = D.comandaAltro(l);   // test, ispezione, emergenza, ripresa
  const [nome, simbolo] = NOMI_FASE[g.fase] ?? ['Orari non disponibili', 'attenzione'];
  return crea('div', 'c dati cielo_box ' + (g.fase ?? 'senza'),
    arcoSole(g.parte),
    crea('div', 'centro',
      crea('div', 'orologio', D.manca(s.ora) ? '--:--' : s.ora.slice(11, 16)),
      crea('div', 'data', D.manca(s.ora) ? 'ora non disponibile' : D.dataTesto(s.ora)),
      crea('span', 'fase', icona(simbolo), speciale ?? nome)),
    crea('div', 'orari',
      crea('span', '', crea('small', '', 'Inizio alba'), l.alba ?? '--:--'),
      crea('span', '', crea('small', '', 'Fine tramonto'), l.tramonto ?? '--:--')));
}

function avvisi(s) {
  const a = D.allarmi(s).map(x => {
    const tipo = ['allarme', 'avviso'].includes(x.l) ? x.l : 'info';
    const nome = { allarme: 'Allarme', avviso: 'Avviso', info: 'Promemoria' }[x.l] ?? 'Avviso';
    return crea('div', 'a ' + tipo, cerchio(tipo === 'info' ? 'campana' : 'attenzione', tipo),
      crea('div', '', crea('small', '', nome), String(x.x ?? x.c)));
  });
  return a.length ? crea('div', 'avvisi dati', ...a) : null;
}

// Riquadro di una misura: icona, numero grande, unità e barra. m = { nome, icona, colore, v, unita, dec, min, max, perche, fuori, nota }
function misura(m) {
  const na = D.manca(m.v) || m.nascondi;
  return crea('div', 'c dati misura' + (m.grande ? ' grande' : ''),
    testata(m.icona, m.colore, m.nome),
    na ? crea('div', 'numero na', m.nascondi ?? D.valore(null, '', 0, m.perche).testo)
       : crea('div', 'numero' + (m.fuori ? ' fuori' : ''), D.numero(m.v, m.dec ?? 0), crea('small', '', m.unita)),
    m.nota && crea('div', 'nota ' + (m.coloreNota ?? ''), m.nota),
    barra(na ? m.min : m.v, m.min, m.max, m.fuori ? 'rosso' : m.colore));
}

function misureAria(s) {
  const comune = { perche: D.percheSensore(s, 'amb2') || 'in attesa del primo valore',
                   nascondi: !D.manca(s.iaq) && !(s.iaq_prec >= 1) ? 'in taratura' : undefined };
  const inTaratura = s.iaq_prec === 1 ? 'in taratura' : '';
  const g = D.giudizio(s.iaq);
  const mostra = !D.manca(s.iaq) && !comune.nascondi;
  return [
    misura({ ...comune, nome: 'CO2 stimata', icona: 'aria', colore: 'verde', v: s.co2_eq, unita: 'ppm', min: 400, max: 2000,
             nota: mostra && inTaratura }),
    misura({ ...comune, nome: 'Aria', icona: 'aria', colore: mostra ? g.colore : 'verde', v: s.iaq, unita: 'IAQ', min: 0, max: 350,
             nota: mostra && g.nome + (inTaratura ? ', in taratura' : ''), coloreNota: g?.colore })];
}

function canali(l) {
  const led = [l.led1, l.led2, l.led3].map((v, i) =>
    crea('div', '', arcoLed(v, D.manca(v) ? '--' : D.numero(v) + '%'), 'LED ' + (i + 1)));
  const neon = [l.neon1, l.neon2].map((v, i) => crea('div', '', crea('span', 'quadrante', lampada(v)), 'Neon ' + (i + 1)));
  return crea('div', 'canali', ...led, ...neon);
}

const statoRiscaldamento = c => D.manca(c.risc_attivo) ? ['--', 'grigio'] : !c.risc_attivo ? ['Non attivo', 'grigio']
  : c.risc ? ['Acceso', 'arancio'] : ['Spento', 'grigio'];
const statoVentola = c => D.manca(c.vent) ? ['--', 'grigio'] : c.vent ? ['Accesa', 'verde'] : [c.vent_attiva ? 'Spenta' : 'Non attiva', 'grigio'];

function accessori(c) {
  const ventola = cerchio('ventola', c.vent ? 'ciano' : 'grigio');
  if (c.vent) ventola.classList.add('gira');
  return [
    crea('div', 'accessorio', cerchio('fiamma', c.risc ? 'arancio' : 'grigio'),
      crea('div', '', crea('strong', '', 'Riscaldamento'),
        crea('small', '', c.risc_attivo ? `${c.risc ? 'Valvola aperta' : 'Valvola chiusa'}, soglia ${D.valore(c.soglia_ora, '°C', 1).testo}`
                                        : 'Valvola chiusa')),
      pillola(...statoRiscaldamento(c))),
    crea('div', 'accessorio', ventola,
      crea('div', '', crea('strong', '', 'Ventola'), crea('small', '', D.testo(c.vent_x).testo)),
      pillola(...statoVentola(c)))];
}

function programmaInUso(s, letti) {
  const g = D.giornoProgramma(s, letti.luci_leggi), o = D.orari(s, letti.luci_leggi);
  return scheda(testata('libro', 'verde', 'Programma luci'),
    crea('div', 'grosso', D.programma(s.luci, letti.prog_elenco).testo),
    crea('div', 'nota', [g?.testo, o && `luce oggi ${D.hhmm(o.luce)} h`].filter(Boolean).join(', ') || 'Orari non disponibili'),
    g && g.parte !== null && barra(g.parte, 0, 1, 'verde'));
}

function prossimo(s, letti) {
  const e = D.prossimoEvento(s, letti.luci_leggi);
  return scheda(testata('avanti', 'rosa', 'Prossimo evento'),
    crea('div', 'grosso', e ? e.nome : 'Orari non disponibili'),
    e && crea('div', 'evento', e.ora, crea('small', '', e.fra)));
}

export function dati(s, letti) {
  const perche = D.percheAmbiente(s), l = s.luci ?? {};
  return [cielo(s), avvisi(s),
    crea('div', 'griglia',
      misura({ grande: true, nome: 'Temperatura', icona: 'termometro', colore: 'arancio', v: s.t_amb, unita: '°C', dec: 1, min: 0, max: 40,
               perche, fuori: D.haAllarme(s, 'T_') }),
      misura({ grande: true, nome: 'Umidità', icona: 'goccia', colore: 'ciano', v: s.u_amb, unita: '%', dec: 1, min: 0, max: 100,
               perche, fuori: D.haAllarme(s, 'U_') }),
      s.amb_da === 'amb2' && crea('p', 'riserva dati', 'sonda 2 (BME680): la sonda 1 non va'),
      misura({ nome: 'Nido', icona: 'nido', colore: 'viola', v: s.t_nido, unita: '°C', dec: 1, min: 0, max: 40,
               perche: D.percheSensore(s, 'nido'), fuori: D.haAllarme(s, 'NIDO_T_') }),
      misura({ nome: 'Luce', icona: 'sole', colore: 'ambra', v: s.lux, unita: 'lux', min: 0, max: 1000, perche: D.percheSensore(s, 'luce') }),
      ...misureAria(s)),
    scheda(testata('lampo', 'ambra', 'Luci', pillola(D.testo(D.comandaAltro(l) ?? D.MODI[l.modo] ?? l.modo).testo,
      D.comandaAltro(l) ? 'viola' : 'verde')), canali(l)),
    scheda(testata('fiamma', 'rosso', 'Clima'), ...accessori(s.clima ?? {})),
    programmaInUso(s, letti), prossimo(s, letti)].filter(Boolean);
}

// ---------------------------------------------------------------- Ambiente

// Riquadro come sul display: temperatura grande, umidità accanto, spiegazione sotto
function riquadro(r) {
  return scheda(testata(r.icona, r.colore, r.nome, r.stato),
    crea('div', 'due', r.v.na ? crea('div', 'numero na', r.v.testo) : crea('div', 'numero' + (r.fuori ? ' fuori' : ''), r.v.testo),
      r.u && !r.u.na && crea('div', 'umido' + (r.uFuori ? ' fuori' : ''), icona('goccia'), r.u.testo)),
    r.x && crea('div', 'nota ' + (r.coloreX ?? ''), r.x));
}

export function ambiente(s) {
  const p = nome => D.percheSensore(s, nome), c = s.clima ?? {};
  const stato = nome => {
    const x = s.sensori?.[nome];
    return pillola((nome === 'luce' ? D.STATI_LUCE : D.STATI_SENSORE)[x] ?? x ?? '--', x === 'ok' ? 'verde' : 'rosso');
  };
  const [risc, vent] = accessori(c);
  const g = D.giudizio(s.iaq), prec = s.iaq_prec;
  const aria = D.manca(s.iaq) ? { v: D.valore(null, '', 0, p('amb2') || 'in attesa del primo valore') }
    : !(prec >= 1) ? { v: { testo: 'in taratura', na: true }, x: 'Sensore in stabilizzazione: valore non ancora affidabile', coloreX: 'ambra' }
    : { v: { testo: 'IAQ ' + D.numero(s.iaq) }, x: g.nome + (prec === 1 ? ' (in taratura)' : ''), coloreX: g.colore };
  return [
    riquadro({ nome: 'Ambiente', icona: 'termometro', colore: 'arancio', v: D.valore(s.t_amb, '°C', 1, D.percheAmbiente(s)),
               u: D.valore(s.u_amb, '%', 0), fuori: D.haAllarme(s, 'T_'), uFuori: D.haAllarme(s, 'U_'),
               x: s.amb_da === 'amb2' ? 'sonda 2 (BME680): la sonda 1 non va' : s.amb_da === 'amb1' ? 'Sonda 1 (SHT41)' : '',
               coloreX: s.amb_da === 'amb2' ? 'ambra' : '' }),
    riquadro({ nome: 'Luce (BH1750)', icona: 'sole', colore: 'ambra', stato: stato('luce'), v: D.valore(s.lux, 'lux', 0, p('luce')), x: 'Luce misurata' }),
    scheda(risc, riga('Si accende sotto', D.valore(c.soglia_ora, '°C', 1)), riga('Margine', D.valore(c.margine, '°C', 1))),
    scheda(vent, riga('CO2 per la ventola', c.co2_ok ? D.valore(s.co2_eq, 'ppm') : { testo: 'non disponibile', na: true })),
    riquadro({ nome: 'Sonda 1 (SHT41)', icona: 'termometro', colore: 'ciano', stato: stato('amb1'), v: D.valore(s.t_amb1, '°C', 1, p('amb1')),
               u: D.valore(s.u_amb1, '%', 0), x: 'Temperatura e umidità' }),
    riquadro({ nome: 'Sonda 2 (BME680)', icona: 'termometro', colore: 'blu', stato: stato('amb2'), v: D.valore(s.t_amb2, '°C', 1, p('amb2')),
               u: D.valore(s.u_amb2, '%', 0), x: 'Gas: ' + D.valore(s.gas, 'kΩ', 1).testo }),
    riquadro({ nome: 'Nido (DS18B20)', icona: 'nido', colore: 'viola', stato: stato('nido'), v: D.valore(s.t_nido, '°C', 1, p('nido')),
               fuori: D.haAllarme(s, 'NIDO_T_'), x: 'Sonda temperatura nido' }),
    scheda(testata('aria', 'verde', 'Qualità aria'),
      crea('div', aria.v.na ? 'numero na' : 'numero', aria.v.testo), aria.x && crea('div', 'nota ' + aria.coloreX, aria.x),
      riga('CO2 stimata', D.aria(s, 'co2_eq')), riga('COV stimati', D.aria(s, 'voc_eq'))),
  ];
}

// ---------------------------------------------------------------- Luci

function canale(nome, disegno, quando, stato, colore) {
  return crea('div', 'c dati canale', disegno, crea('div', '', crea('strong', '', nome), crea('small', '', quando), pillola(stato, colore)));
}

// Ispezione notturna: come il pulsante del display
function ispezione(s, l) {
  const accendi = !(l.manuale === 1 || l.manuale === 2), aRegime = accendi && l.manuale !== 3 && l.regime;
  if (D.manca(s.comandi)) return null;
  return crea('div', '', azioni(s, azione(accendi ? "Accendi per l'ispezione" : "Spegni l'ispezione", 'luci_manuale', { acceso: accendi },
      accendi ? 'Ispezione notturna: accendi le luci' : 'Ispezione notturna: spegni le luci', { fermo: aRegime })),
    aRegime && nota('Luce a regime: ispezione notturna non disponibile'));
}

const FASI = [['alba', 'Alba', 'arancio'], ['giorno', 'Giorno', 'ambra'], ['tramonto', 'Tramonto', 'arancio'], ['notte', 'Notte', 'blu']];

export function luci(s, letti) {
  const l = s.luci ?? {}, i = letti.luci_leggi, g = D.giornata(s), o = D.orari(s, i);
  const altro = D.comandaAltro(l), giorno = D.giornoProgramma(s, i);
  const orario = v => D.manca(v) ? D.valore(null, '', 0, D.manca(s.ora) ? "manca l'ora" : '') : { testo: v };
  const quando = n => {
    if (!i) return '';
    if (!(i.canali & 1 << n)) return 'Non collegato';
    if ((n === 1 || n === 4) && !i.gruppo2_uguale) return 'Di riserva';
    if (!o) return 'Orari assenti';
    if (n > 2) return `${D.hhmm(o.neonSu)} - ${D.hhmm(o.neonGiu)}`;
    return i.led_giorno & 1 << n ? `${D.hhmm(o.alba)} - ${D.hhmm(o.notte)}` : 'Alba/tramonto';
  };
  const led = (n, v) => {
    const [t, c] = D.manca(v) ? ['--', 'grigio'] : l.test === n + 3 ? ['Test', 'viola'] : v <= 0 ? ['Spento', 'grigio']
      : l.ripresa ? ['Ripresa', 'arancio'] : l.modo === 'programma' && g.fase === 'alba' ? ['Alba', 'arancio']
      : l.modo === 'programma' && g.fase === 'tramonto' ? ['Tramonto', 'arancio'] : ['Acceso', 'verde'];
    return canale('LED ' + (n + 1), arcoLed(v, D.manca(v) ? '--' : D.numero(v) + '%'), quando(n), t, c);
  };
  const neon = (n, v) => canale('Neon ' + (n + 1), crea('span', 'quadrante', lampada(v)), quando(n + 3),
    D.manca(v) ? '--' : l.test === n + 1 ? 'Test' : v ? 'Acceso' : 'Spento', v ? 'neon' : 'grigio');
  return [
    crea('div', 'c dati larga', testata('libro', 'verde', D.programma(l, letti.prog_elenco).testo,
        altro ? pillola(altro, 'viola') : giorno && crea('small', 'nota', giorno.testo)),
      crea('div', 'fasi', ...FASI.map(([id, nome, colore]) =>
        crea('span', g.fase === id ? 'ora ' + colore : '', icona(id === 'notte' ? 'luna' : 'sole'), crea('small', '', nome), o && o[id] !== null ? D.hhmm(o[id]) : '--:--'))),
      riga('Ore di luce', o ? { testo: D.hhmm(o.luce) + ' h' } : orario(null)),
      riga('Modo', D.testo(D.MODI[l.modo] ?? l.modo)),
      l.modo === 'manuale' && riga('Ispezione', D.testo(D.MANUALE[l.manuale])),
      l.programma === 5 && riga('Alba reale', orario(l.sole_alba)),
      l.programma === 5 && riga('Tramonto reale', orario(l.sole_tramonto)),
      l.limitata > 0 && nota(l.limitata === 1 ? 'Luce di oggi portata al minimo di ore impostato' : 'Luce di oggi limitata al massimo di ore impostato'),
      l.ripresa && riga('Ripresa dopo riavvio', { testo: l.ripresa_fine ? 'fino alle ' + l.ripresa_fine : 'in corso' }),
      ispezione(s, l)),
    crea('div', 'griglia cinque', led(0, l.led1), led(1, l.led2), led(2, l.led3), neon(0, l.neon1), neon(1, l.neon2)),
  ];
}

// ---------------------------------------------------------------- Programmi

const COLORI = ['blu', 'ambra', 'verde', 'viola', 'arancio', 'ciano'];

export function programmi(s, letti) {
  const e = letti.prog_elenco, inUso = s.luci?.programma;
  const adesso = D.programma(s.luci, e).testo;
  const una = (n, nome, righe, cambia) => crea('div', 'c dati programma' + (n === inUso ? ' uso' : ''),
    crea('span', 'cerchio ' + COLORI[n], String(n + 1)),
    crea('div', '', crea('div', 'nome', crea('strong', '', nome), n === inUso && pillola('In uso', 'verde')),
      ...righe.map(x => crea('small', '', x)),
      n !== inUso && azioni(s, azione('Usa questo', 'prog_usa', { n }, `Programma luci: da ${adesso} a ${nome}`, { secondario: true })), cambia));
  const uso = crea('div', 'c dati uso_ora', cerchio('scudo', 'verde'),
    crea('div', '', crea('small', '', 'Programma in uso'), crea('strong', '', D.programma(s.luci, e).testo)));
  if (!e) return [uso, attesa(letti)];
  const nat = e.naturale;
  return [
    uso,
    ...e.programmi.map((p, n) => una(n, p.nome, [
      p.luce_iniz === p.luce_fin ? `Luce fissa ${p.luce_iniz} h, alba alle ${p.alba}` : `Luce da ${p.luce_iniz} a ${p.luce_fin} h, alba alle ${p.alba}`,
      `Dal ${p.inizio}, regime il ${p.fine}`,
      `Alba e tramonto ${p.rampa} min, neon sovrapposti ${p.sovrapp} min`,
      'Canali: ' + (p.canali === 31 ? 'tutti' : D.CANALI.filter((_, k) => p.canali & 1 << k).join(', '))],
      modifica(s, p.nome, 'prog_cambia', [
        { k: 'nome', nome: 'Nome', tipo: 'testo', max: 23, v: p.nome },
        { k: 'inizio', nome: 'Giorno di partenza', tipo: 'data', v: p.inizio },
        { k: 'fine', nome: 'Giorno di regime (luce finale)', tipo: 'data', v: p.fine },
        { k: 'alba', nome: "Ora dell'alba", tipo: 'ora', v: p.alba },
        { k: 'luce_iniz', nome: 'Ore di luce alla partenza', tipo: 'durata', v: p.luce_iniz },
        { k: 'luce_fin', nome: 'Ore di luce a regime', tipo: 'durata', v: p.luce_fin },
        { k: 'rampa', nome: 'Durata di alba e tramonto', tipo: 'numero', min: 1, max: 120, unita: 'min', v: p.rampa },
        { k: 'sovrapp', nome: 'Sovrapposizione LED e neon', tipo: 'numero', min: 5, max: 60, unita: 'min', v: p.sovrapp },
        { k: 'canali', nome: 'Canali collegati', tipo: 'bit', voci: D.CANALI, v: p.canali }],
      { fissi: { n }, avviso: n === inUso ? 'È il programma in uso: le luci cambiano subito.' : '' }))),
    nat && una(5, 'Naturale', ['Alba e tramonto reali', `Luce da ${nat.ore_min} a ${nat.ore_max} h`],
      modifica(s, 'Naturale', 'prog_naturale', [
        { k: 'crepuscolo', nome: 'Luce anche durante il crepuscolo civile', tipo: 'sino', v: nat.crepuscolo },
        { k: 'anticipo', nome: "Anticipo dell'alba", tipo: 'numero', min: 0, max: 180, unita: 'min', v: nat.anticipo },
        { k: 'posticipo', nome: 'Posticipo del tramonto', tipo: 'numero', min: 0, max: 180, unita: 'min', v: nat.posticipo },
        { k: 'ore_min', nome: 'Ore di luce minime', tipo: 'durata', v: nat.ore_min },
        { k: 'ore_max', nome: 'Ore di luce massime', tipo: 'durata', v: nat.ore_max }],
      { avviso: 'Le coordinate si cambiano solo dal display o dal sito.' })),
  ].filter(Boolean);
}

// ---------------------------------------------------------------- Test

export function test(s, letti) {
  const l = s.luci ?? {}, h = s.chip ?? {}, elenco = letti.errori_elenco?.elenco, aperti = s.errori?.aperti;
  const caldo = v => !D.manca(v) && v >= h.max;
  const prova = (simbolo, colore, nome, spiega, stato) => crea('div', 'accessorio', cerchio(simbolo, colore),
    crea('div', '', crea('strong', '', nome), crea('small', '', spiega)), stato);
  const occupate = l.test > 0 || l.periodo > 0;
  const periodo = ['', 'Alba', 'Giorno', 'Tramonto'];
  return [
    crea('div', 'c dati larga', testata('attenzione', aperti > 0 ? 'rosso' : 'verde', 'Errori',
        pillola(D.manca(aperti) ? '--' : aperti > 0 ? `${aperti} da chiudere` : 'Nessun errore aperto', aperti > 0 ? 'rosso' : D.manca(aperti) ? 'grigio' : 'verde')),
      ...(elenco ?? []).map(x => crea('div', 'errore ' + (x.l === 'errore' ? 'rosso' : 'arancio'), String(x.x),
        crea('small', '', x.q + (x.n > 1 ? `, ${x.n} volte` : '')),
        azioni(s, azione('Risolto', 'errori_chiudi', { id: x.id }, 'Errore risolto: ' + x.x, { secondario: true }))))),
    scheda(prova('lampo', 'ambra', 'Test luci', 'I 5 canali accesi uno alla volta per 5 secondi',
        l.test > 0 ? pillola('In corso: ' + D.TEST[l.test], 'viola') : pillola('Fermo', 'grigio')),
      azioni(s, azione('Avvia test luci', 'test_luci', {}, 'Test luci: neon e LED si accendono uno alla volta, 25 secondi in tutto. Poi torna il programma.', { fermo: occupate })),
      prova('avanti', 'verde', 'Test periodo', 'La giornata di oggi rifatta in 5 minuti',
        l.periodo > 0 ? pillola(`${periodo[l.periodo]}, ore ${l.periodo_ora ?? '--:--'}`, 'verde') : pillola('Fermo', 'grigio')),
      azioni(s, azione('Avvia test periodo', 'test_periodo', {}, 'Test periodo: alba, giorno e tramonto di oggi rifatti in 5 minuti. Poi torna il programma.', { fermo: occupate }))),
    scheda(prova('copia', 'ciano', 'Copia su chiavetta', 'Tutti i file della microSD', pillola('Dal display', 'grigio')),
      prova('telefono', 'viola', 'Test schermo e touch', 'Prove dello schermo del display', pillola('Dal display', 'grigio'))),
    scheda(testata('wifi', 'blu', 'Collegamento'),
      riga('Wi-Fi della centralina', D.siNo(s.rete?.wifi, 'collegato', 'non collegato')),
      riga('Ora', D.manca(s.ora) ? D.valore(null) : { testo: `${s.ora.slice(11)} (${s.fonte})` }),
      riga('Accesa da', D.durata(s.acceso)),
      riga('Versione', D.testo(s.fw))),
    scheda(testata('chip', 'ambra', 'Temperatura dei chip'),
      riga('Centralina (ESP32)', D.valore(h.centralina, '°C', 1), caldo(h.centralina)),
      riga('Display (STM32)', D.valore(h.display, '°C', 1), caldo(h.display))),
  ];
}
