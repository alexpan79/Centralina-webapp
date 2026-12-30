// Modalità demo: dati FINTI con la stessa forma di "stato" (PROTOCOLLO.md, §4.2), senza dati di rete.
// Orari, valori e nomi sono inventati: non descrivono nessun allevamento vero.

function oraItaliana(ms) {
  return new Date(ms).toLocaleString('sv-SE', { timeZone: 'Europe/Rome' });   // "AAAA-MM-GG hh:mm:ss"
}

function base(ms) {
  const onda = Math.sin(ms / 60000);   // i valori si muovono un po'
  const d1 = v => Math.round(v * 10) / 10;
  const ora = oraItaliana(ms).slice(11, 16);
  const giorno = ora >= '07:30' && ora < '20:00', vent = ora >= '08:00' && ora < '20:00';
  return {
    v: 1, t: 'stato', ts: Math.floor(ms / 1000), fw: '2.16.0', ora: oraItaliana(ms), fonte: 'NTP',
    acceso: 275400 + Math.floor(ms / 1000) % 3600,
    t_amb: d1(20.8 + onda * .3), u_amb: d1(52 + onda), amb_da: 'amb1',
    t_amb1: d1(20.8 + onda * .3), u_amb1: d1(52 + onda), t_amb2: d1(21 + onda * .3), u_amb2: d1(51.2 + onda),
    gas: 148.5, iaq: 42, iaq_prec: 3, co2_eq: Math.round(620 + onda * 15), voc_eq: 0.74, t_nido: 34.1, lux: giorno ? 410 : 0, lux2: giorno ? 520 : 0,
    sensori: { amb1: 'ok', amb2: 'ok', nido: 'ok', luce: 'ok', luce2: 'ok' },
    luci: { led1: 0, led2: 0, led3: giorno ? 100 : 0, neon1: giorno, neon2: giorno, modo: 'programma', ripresa: false, ripresa_fine: null,
            alba: '07:00', tramonto: '20:30', manuale: 0, regime: giorno, test: 0, periodo: 0, periodo_s: 0,
            periodo_ora: null, periodo_data: null, programma: 2, ver: 0 },
    clima: { risc_attivo: true, risc: false, soglia: 20, margine: 1, soglia_ora: 20, vent_attiva: true, vent,
             vent_x: vent ? 'Accesa: fascia 08:00 - 20:00' : 'Spenta', co2_ok: true, ver: 0 },
    corr: { ver: 0 }, allarmi: [], prom: { antipar: 0, medicin: 0, ver: 0 }, errori: { aperti: 0, ver: 0 },
    chip: { centralina: 48.3, display: 41.5, max: 80 }, rete: { wifi: true }, comandi: true,
  };
}

// Risposte finte ai comandi che leggono (PROTOCOLLO.md, §4.6). Le coordinate non ci sono e non ci saranno mai.
const giornoFa = (ms, n) => oraItaliana(ms - n * 86400000).slice(0, 10);
const it = g => g.slice(8) + '/' + g.slice(5, 7) + '/' + g.slice(0, 4);
function letture(ms, s) {
  const prog = (nome, da, a, alba, luce_iniz, luce_fin, canali = 31) =>
    ({ nome, inizio: it(giornoFa(ms, da)), fine: it(giornoFa(ms, a)), alba, luce_iniz, luce_fin, rampa: 30, sovrapp: 5, canali });
  const programmi = [prog('Riposo di prova', 120, 90, '07:30', '09:00', '09:00'), prog('Preparazione di prova', 90, 40, '07:00', '09:00', '10:00'),
    prog('Cova di prova', 40, -20, '07:00', '10:00', '15:15', 29), prog('Svezzamento di prova', -20, -60, '07:00', '15:15', '14:00'),
    prog('Muta di prova', -60, -120, '07:30', '14:00', '10:00')];
  const { nome, ...uso } = programmi[2];
  const fatte = s.prom.antipar ? 1 : 2;
  return {
    prog_elenco: { in_uso: s.luci.programma ?? -1, programmi, naturale: { crepuscolo: false, anticipo: 0, posticipo: 0, ore_min: '11:00', ore_max: '15:00' } },
    luci_leggi: { ...uso, gruppo2_uguale: true, nott_attiva: false, nott_livello: 5, led_giorno: 4, led3_max: 100, giornata_tipo: giornoFa(ms, 1) },
    clima_leggi: { risc_attivo: true, soglia: 20, margine: 1, soglia_ridotta: 16, risc_fasce: [],
      vent_attiva: true, fasce: [{ da: '08:00', a: '20:00' }], vent_co2: true, co2_on: 1200, co2_off: 1000, vent_umid: true, umid_on: 58, umid_off: 53,
      vent_ritardo: 5, vent_min_acceso: 10, vent_min_spento: 5, vent_t_min: 16,
      all_attivi: true, all_t_min: 15, all_t_max: 27, all_u_min: 35, all_u_max: 60, all_ritardo: 10, all_rientro_t: .5, all_rientro_u: 3,
      nido_attivi: false, nido_t_min: 33, nido_t_max: 35,
      notte_attivo: false, notte_lux: 0, notte_minuti: 10, luci_attivo: false, luci_lux: 0, luci_minuti: 10,
      calore_attivo: false, calore_minuti: 0, calore_salita: .5 },
    corr_leggi: { amb1_t: { v: 0, p: 0, min: -5, max: 5 }, amb1_u: { v: 0, p: 0, min: -15, max: 15 }, amb2_t: { v: -.9, p: -.9, min: -5, max: 0 },
                  amb2_u: { v: 6.2, p: 6.2, min: -15, max: 15 }, nido_t: { v: 0, p: 0, min: -5, max: 5 } },
    antipar_elenco: { elenco: [{ nome: 'Antiparassitario di prova', data: giornoFa(ms, fatte === 1 ? 15 : 24), dosi: 3, intervallo: 15, fatte,
                                 mancano: fatte === 1 ? 0 : 6 }] },
    medic_elenco: { elenco: [{ nome: 'Medicinale di prova', data: giornoFa(ms, 20), dosi: 5, intervallo: 1, fatte: 5, mancano: null }] },
    errori_elenco: { elenco: s.allarmi.filter(a => a.l !== 'info').slice(0, s.errori.aperti).map((a, i) => ({ id: i + 1,
      l: a.l === 'allarme' ? 'errore' : 'avviso', x: a.x, q: it(giornoFa(ms, 0)) + ' ' + oraItaliana(ms - 600000).slice(11), n: i + 1 })) },
    telegram_stato: { fase: 'collegato', avvisi: { clima: true, guasti: true, riavvio: true, programma: true, trattamenti: true, riepilogo: false } },
  };
}

// Valori finti di un giorno ("AAAA-MM-GG"), a passi di 5 minuti come la pagina Grafici del display; null = nessun dato
function storico(giorno) {
  const adesso = oraItaliana(Date.now()), oggi = adesso.slice(0, 10), seme = Number(giorno.slice(8)) + Number(giorno.slice(5, 7)) * 31;
  const fine = giorno < oggi ? 288 : giorno > oggi ? 0 : Math.floor((adesso.slice(11, 13) * 60 + Number(adesso.slice(14, 16))) / 5);
  const g = { letto: 1, t: [], u: [], lux: [], lux2: [], led: [], neon: [] };
  for (let i = 0; i < 288; i++) {
    const m = i * 5, ok = i < fine && giorno >= oraItaliana(Date.now() - 30 * 86400000).slice(0, 10);
    const onda = Math.sin((m - 540) / 1440 * 2 * Math.PI), piccola = Math.sin(i / 5 + seme) * .15 + Math.sin(i / 13 + seme * 3) * .2;
    const led = Math.round(100 * Math.max(0, m < 720 ? (m < 450 ? (m - 420) / 30 : 0) : m >= 1200 ? (1230 - m) / 30 : 0));
    const neon = m >= 445 && m < 1205 ? 1 : 0;
    g.t.push(ok ? 20.8 + seme % 7 * .1 + onda * 1.1 + piccola : null);
    g.u.push(ok ? 52 - onda * 4 + piccola * 5 : null);
    g.led.push(ok ? Math.min(100, led) : null);
    g.neon.push(ok ? neon : null);
    g.lux.push(ok ? Math.round(Math.min(100, led) * .6 + neon * (345 + piccola * 30)) : null);
    // Il secondo sensore c'è solo da una settimana: prima il grafico mostra l'altro
    g.lux2.push(ok && giorno >= oraItaliana(Date.now() - 7 * 86400000).slice(0, 10) ? Math.round(g.lux[i] * 1.27) : null);
  }
  return g;
}

const allarme = (c, l, x) => ({ c, l, x });

function senzaSonda2(s, come) {
  s.t_amb2 = s.u_amb2 = s.gas = s.iaq = s.iaq_prec = s.co2_eq = s.voc_eq = null;
  s.sensori.amb2 = come;
  s.clima.co2_ok = false;
}

// Ogni caso cambia lo stato di base; può anche cambiare il collegamento (c)
const CASI = {
  bene: ['Tutto a posto', () => {}],
  fuori: ['Temperatura bassa e umidità alta', s => {
    s.t_amb = s.t_amb1 = 13.4; s.t_amb2 = 13.6; s.u_amb = s.u_amb1 = 68.5; s.u_amb2 = 67.9;
    s.clima.risc = true; s.clima.vent = false; s.clima.vent_x = 'Spenta: locale troppo freddo';
    s.prom.antipar = 1; s.errori.aperti = 2;
    s.allarmi = [allarme('T_BASSA', 'allarme', 'Temperatura ambiente bassa: 13,4 °C (minima 15,0 °C)'),
      allarme('U_ALTA', 'allarme', 'Umidità ambiente alta: 69 % (massima 60 %)'),
      allarme('VENT_FREDDO', 'avviso', 'Ventola ferma: il locale è troppo freddo'),
      allarme('ANTIPAR', 'info', 'Antiparassitari: 1 somministrazione da fare oggi')];
  }],
  sonda1: ['Sonda 1 guasta', s => {
    s.t_amb1 = s.u_amb1 = null; s.sensori.amb1 = 'guasto'; s.amb_da = 'amb2'; s.t_amb = s.t_amb2; s.u_amb = s.u_amb2;
    s.errori.aperti = 1;
    s.allarmi = [allarme('SENSORE', 'avviso', 'Sonda 1 ambiente (SHT41) guasta o scollegata: uso la sonda 2')];
  }],
  sonde: ['Tutte le sonde guaste', s => {
    s.t_amb = s.u_amb = s.amb_da = s.t_amb1 = s.u_amb1 = s.t_nido = s.lux = s.lux2 = null;
    senzaSonda2(s, 'assente');
    s.sensori = { amb1: 'guasto', amb2: 'assente', nido: 'guasto', luce: 'guasto', luce2: 'guasto' };
    s.errori.aperti = 5;
    s.allarmi = [allarme('RISC_SONDA', 'allarme', 'Riscaldamento fermo: nessuna sonda ambiente funziona, valvola chiusa'),
      allarme('SENSORE', 'avviso', 'Sonda 1 ambiente (SHT41) guasta o scollegata'),
      allarme('SENSORE', 'avviso', 'Sonda 2 ambiente (BME680) guasta o scollegata'),
      allarme('SENSORE', 'avviso', 'Sonda temperatura nido (DS18B20) guasto'),
      allarme('SENSORE', 'avviso', 'LUX Centralina (BH1750) guasto'),
      allarme('SENSORE', 'avviso', 'LUX ambiente centrale (BH1750) guasto')];
  }],
  ora: ['ORA PERSA', s => {
    s.ora = s.ts = null; s.fonte = 'nessuna';
    Object.assign(s.luci, { modo: 'emergenza', led3: 0, neon1: true, neon2: false, alba: null, tramonto: null, regime: false });
    s.clima.vent = false; s.clima.vent_x = "Spenta: manca l'ora";
    s.allarmi = [allarme('VENT_ORA', 'avviso', 'Ventola: fasce orarie ferme, ora non disponibile'),
      allarme('ORA_PERSA', 'allarme', 'ORA PERSA: luci di emergenza, neon acceso fisso'),
      allarme('RTC_GUASTO', 'avviso', 'Il DS3231 non risponde: controllare i collegamenti')];
  }],
  alba: ['Alba in corso', (s, c, ms) => {
    const p = ms / 1000 % 300 / 300;   // sale in 5 minuti
    const inizio = oraItaliana(ms - p * 1800000).slice(11, 16);
    // La giornata dura 13 ore; "24:00" = finisce a mezzanotte, come nel protocollo
    const fine = inizio < '11:00' ? oraItaliana(ms - p * 1800000 + 13 * 3600000).slice(11, 16) : '24:00';
    Object.assign(s.luci, { led1: Math.round(p * 1000) / 10, led3: 0, neon1: false, neon2: false, alba: inizio, tramonto: fine, regime: false });
    s.lux = Math.round(p * 120); s.lux2 = Math.round(p * 150);
  }],
  naturale: ['Programma Naturale', s => {
    Object.assign(s.luci, { programma: 5, alba: '07:00', tramonto: '18:00', sole_alba: '07:30', sole_tramonto: '17:30', limitata: 1 });
    if (s.ora && s.ora.slice(11, 16) >= '17:30') {   // più corto degli altri: dalle 17:30 tramonto, poi notte
      Object.assign(s.luci, { led3: 0, neon1: false, neon2: false, regime: false });
      s.lux = s.lux2 = 0;
      if (s.ora.slice(11, 16) < '18:00') { s.luci.led1 = 50; s.lux = 60; s.lux2 = 75; }
    }
  }],
  ripresa: ['Ripresa graduale dopo un riavvio', (s, c, ms) => {
    s.acceso = 45; s.iaq_prec = 0; s.clima.co2_ok = false;
    // La ripresa si vede solo di giorno: di notte la demo finge che siano le 10 del mattino
    if (!s.luci.regime) { ms = Date.parse(s.ora.slice(0, 10) + 'T10:15:00+01:00'); s.ora = oraItaliana(ms); }
    s.lux = 150; s.lux2 = 190; s.luci.regime = true;
    Object.assign(s.luci, { led3: 38, neon1: false, neon2: false, ripresa: true,
      ripresa_fine: oraItaliana(ms + 90000).slice(11, 16) });
  }],
  taratura: ['Qualità dell\'aria in taratura', s => { s.iaq = 88; s.iaq_prec = 1; s.clima.co2_ok = false; }],
  ignoto: ['Avviso con un codice sconosciuto', s => {
    s.allarmi = [allarme('CODICE_NUOVO', 'livello_nuovo', 'Avviso <b>di prova</b> che la web app non conosce')];
  }],
  scollegata: ['Centralina scollegata', (s, c) => { c.online = false; }, 2 * 3600],
  vecchi: ['Dati vecchi', () => {}, 12 * 60],
  telefono: ['Telefono senza Internet', (s, c) => { c.rete = 'assente'; c.online = null; }, 50],
};

export const elencoCasi = Object.entries(CASI).map(([id, [nome]]) => ({ id, nome }));

// Avvia la demo: chiama ascolta(c) subito, a ogni cambio di caso e ogni 10 secondi, come la centralina
export function avviaDemo(ascolta) {
  let caso = 'bene', scelto = Date.now();
  function manda() {
    const [, cambia, indietro = 0] = CASI[caso];
    // I casi "vecchi" restano fermi all'ora in cui i dati si sono interrotti
    const ms = indietro ? scelto - indietro * 1000 : Date.now();
    const c = { rete: 'collegato', online: true, stato: base(ms), ricevuto: ms };
    cambia(c.stato, c, ms);
    c.letti = letture(ms, c.stato);
    c.storico = (giorno, tipo) => [storico(giorno), tipo && storico(tipo)];
    ascolta(c);
  }
  manda();
  const timer = setInterval(manda, 10000), visibile = () => { if (!document.hidden) manda(); };
  document.addEventListener('visibilitychange', visibile);
  const ferma = () => { clearInterval(timer); document.removeEventListener('visibilitychange', visibile); };
  const comando = () => new Promise(f => setTimeout(() => f({ ok: false, msg: 'Nella demo i comandi non fanno niente' }), 800));
  return { ferma, comando, scegli(id) { caso = id in CASI ? id : 'bene'; scelto = Date.now(); manda(); } };
}
