// Pezzi grafici: elementi della pagina, icone, archi. I testi entrano sempre come testo, mai come HTML.

export function crea(tag, classe, ...dentro) {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  e.append(...dentro.filter(d => d !== null && d !== undefined && d !== false));
  return e;
}

export function svg(tag, attributi, ...dentro) {
  const e = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [n, v] of Object.entries(attributi)) e.setAttribute(n, v);
  e.append(...dentro);
  return e;
}

const TRACCE = {
  termometro: 'M10 14V5a2 2 0 014 0v9a4 4 0 11-4 0zM12 9v8',
  goccia: 'M12 3c4 5 6 8 6 11a6 6 0 01-12 0c0-3 2-6 6-11z',
  nido: 'M3 12h18a9 8 0 01-18 0zM8 12a2.5 3.5 0 015 0M12.5 12a2.5 3.5 0 015 0',
  sole: 'M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5',
  luna: 'M20 14.5A8.5 8.5 0 119.5 4a7 7 0 0010.5 10.5z',
  aria: 'M3 9h11a3 3 0 10-3-3M3 13h15a3 3 0 11-3 3M3 17h7a2 2 0 11-2 2',
  fiamma: 'M12 3c1 4 5 5.5 5 10.5a5 5 0 01-10 0c0-2 1-3 2-4 0 2 1 2.5 1.5 2.5C11 9 10 6 12 3z',
  ventola: 'M12 12c-3-2-3-8 1-8 3 0 3 4-1 8zM12 12c2-3 8-3 8 1 0 3-4 3-8-1zM12 12c3 2 3 8-1 8-3 0-3-4 1-8zM12 12c-2 3-8 3-8-1 0-3 4-3 8 1z',
  lampo: 'M13 2L5 13h6l-1 9 8-11h-6z',
  lista: 'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01',
  attenzione: 'M12 4l9 16H3zM12 10v4M12 17h.01',
  campana: 'M6 16V11a6 6 0 0112 0v5l2 2H4zM10 21h4',
  casa: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z',
  libro: 'M5 4h12a2 2 0 012 2v14H7a2 2 0 01-2-2zM5 18a2 2 0 012-2h12M9 8h6',
  regola: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4',
  grafico: 'M4 4v16h16M7 15l4-5 3 3 5-7',
  prova: 'M9 3h6M10 3v6l-5 9a2 2 0 002 3h10a2 2 0 002-3l-5-9V3M8 15h8',
  scudo: 'M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6zM9 12l2 2 4-4',
  pillole: 'M10 21a5 5 0 01-7-7l7-7a5 5 0 017 7zM7 10l7 7',
  wifi: 'M3 9a13 13 0 0118 0M6 12.5a9 9 0 0112 0M9 16a5 5 0 016 0M12 19.5h.01',
  copia: 'M5 3h9l5 5v13H5zM9 3v5h5M8 14h8M8 17h5',
  telegram: 'M21 4L3 11l6 2 2 6 3-4 4 3zM9 13l8-6',
  telefono: 'M8 2h8a1 1 0 011 1v18a1 1 0 01-1 1H8a1 1 0 01-1-1V3a1 1 0 011-1zM11 19h2',
  avanti: 'M5 5l8 7-8 7zM17 5v14',
  indietro: 'M15 5l-7 7 7 7',
  orologio: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 7v5l3 2',
  mano: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 11v5M12 8h.01',
  chip: 'M7 7h10v10H7zM10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4',
};

export const icona = nome => svg('svg', { viewBox: '0 0 24 24', class: 'icona', 'aria-hidden': 'true' },
  svg('path', { d: TRACCE[nome] }));

// Icona dentro un cerchio dello stesso colore, tenue, come sul display
export const cerchio = (nome, colore) => crea('span', 'cerchio ' + colore, icona(nome));
export const pillola = (testo, colore) => crea('span', 'pillola ' + colore, testo);

// Barra sottile sotto un valore, da min a max
export function barra(v, min, max, colore) {
  const piena = crea('i');
  piena.style.width = Math.max(0, Math.min(100, (v - min) / (max - min) * 100)) + '%';
  return crea('span', 'barra ' + colore, piena);
}

// Arco di un LED, 270 gradi, con la percentuale al centro
export function arcoLed(v, scritta) {
  const d = 'M17.3 62.7A32 32 0 1162.7 62.7';
  const g = svg('svg', { viewBox: '0 0 80 80', class: 'arco', 'aria-hidden': 'true' },
    svg('path', { d, class: 'fondo' }),
    svg('path', { d, class: v > 0 ? 'pieno' : 'pieno zero', pathLength: 100, 'stroke-dasharray': `${v ?? 0} 200` }));
  return crea('span', 'quadrante', g, crea('span', 'perc', scritta));
}

export const lampada = acceso => crea('span', 'lampada' + (acceso ? ' accesa' : ''), icona('lampo'));

// Percorso del sole: dall'inizio dell'alba alla fine del tramonto. p = 0..1, null = notte o senza ora
export function arcoSole(p) {
  const d = 'M20 150A130 130 0 01280 150';
  const pezzi = [svg('path', { d, class: 'via' })];
  if (p !== null) {
    const a = Math.PI * (1 - p), x = 150 + 130 * Math.cos(a), y = 150 - 130 * Math.sin(a);
    pezzi.push(svg('path', { d, class: 'fatta', pathLength: 100, 'stroke-dasharray': `${p * 100} 200` }),
      svg('circle', { cx: x, cy: y, r: 15, class: 'alone' }), svg('circle', { cx: x, cy: y, r: 8, class: 'astro' }));
  }
  return svg('svg', { viewBox: '0 0 300 166', class: 'cielo', 'aria-hidden': 'true' }, ...pezzi);
}

// Porta "vecchio" a essere uguale a "nuovo" cambiando solo le differenze: così le animazioni non ripartono
export function trasforma(vecchio, nuovi) {
  const v = [...vecchio.childNodes];
  nuovi.forEach((n, i) => {
    const o = v[i];
    if (!o) vecchio.append(n);
    else if (o.nodeName !== n.nodeName) o.replaceWith(n);
    else if (o.nodeType === Node.TEXT_NODE) { if (o.data !== n.data) o.data = n.data; }
    else {
      for (const { name } of [...o.attributes]) if (name !== 'style' && !n.hasAttribute(name)) o.removeAttribute(name);
      for (const { name, value } of n.attributes) {
        if (name !== 'style' && o.getAttribute(name) !== value) o.setAttribute(name, value);
      }
      if (o.style.cssText !== n.style.cssText) o.style.cssText = n.style.cssText;
      trasforma(o, [...n.childNodes]);
    }
  });
  v.slice(nuovi.length).forEach(o => o.remove());
}
