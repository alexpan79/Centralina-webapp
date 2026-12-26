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
    v: 1, t: 'stato', ts: Math.floor(ms / 1000), fw: '2.4.2', ora: oraItaliana(ms), fonte: 'NTP',
    acceso: 275400 + Math.floor(ms / 1000) % 3600,
    t_amb: d1(20.8 + onda * .3), u_amb: d1(52 + onda), amb_da: 'amb1',
    t_amb1: d1(20.8 + onda * .3), u_amb1: d1(52 + onda), t_amb2: d1(21 + onda * .3), u_amb2: d1(51.2 + onda),
    gas: 148.5, iaq: 42, iaq_prec: 3, co2_eq: Math.round(620 + onda * 15), voc_eq: 0.74, t_nido: 34.1, lux: giorno ? 410 : 0,
    sensori: { amb1: 'ok', amb2: 'ok', nido: 'ok', luce: 'ok' },
    luci: { led1: 0, led2: 0, led3: giorno ? 100 : 0, neon1: giorno, neon2: giorno, modo: 'programma', ripresa: false, ripresa_fine: null,
            alba: '07:00', tramonto: '20:30', manuale: 0, regime: giorno, test: 0, periodo: 0, periodo_s: 0,
            periodo_ora: null, periodo_data: null, programma: 2, ver: 0 },
    clima: { risc_attivo: true, risc: false, soglia: 20, margine: 1, soglia_ora: 20, vent_attiva: true, vent,
             vent_x: vent ? 'Accesa: fascia 08:00 - 20:00' : 'Spenta', co2_ok: true, ver: 0 },
    corr: { ver: 0 }, allarmi: [], prom: { antipar: 0, medicin: 0, ver: 0 }, errori: { aperti: 0, ver: 0 },
    chip: { centralina: 48.3, display: 41.5, max: 80 }, rete: { wifi: true },
  };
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
    s.t_amb = s.u_amb = s.amb_da = s.t_amb1 = s.u_amb1 = s.t_nido = s.lux = null;
    senzaSonda2(s, 'assente');
    s.sensori = { amb1: 'guasto', amb2: 'assente', nido: 'guasto', luce: 'guasto' };
    s.errori.aperti = 4;
    s.allarmi = [allarme('RISC_SONDA', 'allarme', 'Riscaldamento fermo: nessuna sonda ambiente funziona, valvola chiusa'),
      allarme('SENSORE', 'avviso', 'Sonda 1 ambiente (SHT41) guasta o scollegata'),
      allarme('SENSORE', 'avviso', 'Sonda 2 ambiente (BME680) guasta o scollegata'),
      allarme('SENSORE', 'avviso', 'Sonda temperatura nido (DS18B20) guasto'),
      allarme('SENSORE', 'avviso', 'Sensore luce (BH1750) guasto')];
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
    s.lux = Math.round(p * 120);
  }],
  naturale: ['Programma Naturale', s => {
    Object.assign(s.luci, { programma: 5, alba: '07:00', tramonto: '18:00', sole_alba: '07:30', sole_tramonto: '17:30', limitata: 1 });
  }],
  ripresa: ['Ripresa graduale dopo un riavvio', (s, c, ms) => {
    s.acceso = 45; s.iaq_prec = 0; s.clima.co2_ok = false;
    Object.assign(s.luci, { led3: 38, neon1: false, neon2: false, ripresa: true, regime: false,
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
    ascolta(c);
  }
  manda();
  setInterval(manda, 10000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) manda(); });
  return { scegli(id) { caso = id in CASI ? id : 'bene'; scelto = Date.now(); manda(); } };
}
