// Service worker: tiene sul telefono SOLO i file dell'app, mai i dati della centralina o del registro.
const VERSIONE = '1.3.0';   // uguale a quella di app.js: si cambiano insieme a ogni pubblicazione
const NOME = 'centralina-webapp-';
const FILE = ['./', 'index.html', 'stile.css', 'app.js', 'dati.js', 'demo.js', 'disegni.js', 'pezzi.js', 'pagine.js', 'impostazioni.js', 'modulo.js', 'grafici.js', 'storico.js', 'collegamento.js', 'mqtt.esm.js', 'manifest.webmanifest',
              'allevamento.html', 'allevamento.css', 'allevamento.js', 'allevamento-demo.js', 'registro.js', 'foglio.js',
              'icone/icona-192.png', 'icone/icona-512.png', 'icone/icona-maschera-512.png', 'icone/apple-touch-icon.png'];
const INDIRIZZI = new Set(FILE.map(f => new URL(f, self.registration.scope).href));

self.addEventListener('install', e => {
  // 'reload': i file nuovi arrivano dal sito, non dalla memoria del browser
  e.waitUntil(caches.open(NOME + VERSIONE).then(c => c.addAll(FILE.map(f => new Request(f, { cache: 'reload' })))));
});

self.addEventListener('activate', e => {
  // Solo le versioni vecchie di questa app: altri siti dello stesso indirizzo non si toccano
  e.waitUntil(caches.keys().then(nomi => Promise.all(
    nomi.filter(n => n.startsWith(NOME) && n !== NOME + VERSIONE).map(n => caches.delete(n)))));
});

self.addEventListener('message', e => { if (e.data === 'aggiorna') self.skipWaiting(); });

self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  url.search = url.hash = '';
  if (e.request.method !== 'GET' || !INDIRIZZI.has(url.href)) return;   // tutto il resto va in rete
  e.respondWith(caches.open(NOME + VERSIONE).then(c => c.match(url.href)).then(r => r || fetch(e.request)));
});
