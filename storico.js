// Valori registrati in un giorno, per la pagina Grafici. Li legge la centralina dalla microSD del display:
// il giorno arriva a pezzi (PROTOCOLLO.md, §11, "storico_leggi"), prima temperatura, umidità e lux, poi le luci.
const CASELLE = 288;             // una ogni 5 minuti
const ATTESA_MS = 500;           // si legge quando si è finito di cambiare giorno
const RILEGGI_MS = 5 * 60000;    // oggi cresce, e ieri può completarsi in ritardo: si chiedono solo le righe nuove
const RIPROVA_MS = 10000;        // dopo un errore
const PARTI = [['dati', 'temperatura e umidità', ['t', 'u', 'lux', 'lux2']], ['luce', 'luci', ['led', 'neon', 'lux', 'lux2']]];

const aspetta = ms => new Promise(f => setTimeout(f, ms));

// comando: manda un comando e aspetta la risposta. avvisa: c'è qualcosa di nuovo da disegnare.
export function creaStorico(comando, avvisa) {
  const giorni = new Map();      // i giorni già letti restano finché l'app è aperta
  let voluto = null, altro = null, visto = false, gira = false, finito = false;

  function nuovo() {
    const g = { da: { dati: 0, luce: 0 }, letto: 0, riprova: 0, lettura: '', avviso: '' };
    svuota(g);
    return g;
  }
  function svuota(g) {
    for (const k of ['t', 'u', 'lux', 'lux2', 'led', 'neon']) g[k] = Array(CASELLE).fill(null);
  }
  function serve(g) {
    const adesso = Date.now();
    return adesso >= g.riprova && (!g.letto || adesso - g.letto > RILEGGI_MS);
  }

  // Quale giorno leggere adesso: prima quello mostrato, poi la giornata tipo
  const daLeggere = () => [voluto, altro].find(x => x && serve(giorni.get(x)));

  // Un giro di letture del giorno. false = interrotto: errore, giorno cambiato o pagina chiusa
  async function leggi(giorno, g) {
    for (const [cosa, nome, liste] of PARTI) {
      let fine = false;
      while (!fine) {
        g.lettura = `Lettura della microSD: ${nome}…` + (g.perc ? ` ${g.perc} %` : '');
        visto = false;
        if (finito) return false;
        avvisa();                // ridisegnando, la pagina Grafici richiama chiedi(): se non lo fa è chiusa
        if (!visto || daLeggere() !== giorno || document.hidden) return false;
        const r = await comando('storico_leggi', { giorno, cosa, da: g.da[cosa] });
        if (finito) return false;
        if (r.nonMandato) {      // collegamento non ancora pronto: non è un errore, si riprende appena torna
          g.riprova = Date.now() + ATTESA_MS;
          return false;
        }
        if (!r.ok) {
          g.avviso = r.persa ? 'La centralina non ha risposto. Riprovo da sola.'
            : r.errore === 'vietato' ? 'La centralina ha una versione che non manda i grafici: si vedono sul display o sul sito.'
            : r.msg ?? 'Lettura non riuscita. Riprovo da sola.';
          g.riprova = Date.now() + RIPROVA_MS;
          return false;
        }
        g.avviso = '';
        const d = r.dati;
        if (d.da > d.tot) {      // file più corto di prima (microSD cambiata): si ricomincia
          svuota(g);
          g.da = { dati: 0, luce: 0 };
          g.letto = 0;
          return false;
        }
        for (const l of liste) d[l]?.forEach((v, i) => { if (v !== null) g[l][d.k + i] = v; });
        g.da[cosa] = d.da;
        g.perc = d.tot ? Math.min(100, Math.floor(d.da / d.tot * 100)) : 0;
        fine = d.fine;
      }
      g.perc = 0;
    }
    g.letto = Date.now();
    return true;
  }

  async function lavora() {
    gira = true;
    while (!finito) {
      const mostrato = voluto;
      await aspetta(ATTESA_MS);
      if (mostrato !== voluto) continue;
      const giorno = daLeggere();
      if (!giorno) break;
      const g = giorni.get(giorno);
      const tutto = await leggi(giorno, g);
      g.lettura = '';
      g.perc = 0;
      if (!tutto && mostrato === voluto) break;   // si riprende quando la pagina si ridisegna
    }
    gira = false;
    if (!finito) avvisa();
  }

  return {
    // Valori arrivati finora del giorno mostrato e della giornata tipo (null = non serve). Se serve comincia a leggerli.
    chiedi(giorno, tipo = null) {
      voluto = giorno;
      altro = tipo;
      visto = true;
      for (const x of [giorno, tipo]) if (x && !giorni.has(x)) giorni.set(x, nuovo());
      if (!gira && !finito && daLeggere() && !document.hidden) lavora();
      return [giorni.get(giorno), tipo && giorni.get(tipo)];
    },
    ferma() { finito = true; },
  };
}
