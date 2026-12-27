// Dati finti del registro: anelli, date e parentele sono inventati.

const RNA = 'AB12';
// [numero, anno, specie, mutazione, sesso, nascita, padre, madre, posto, stato]
const SOGGETTI = [
  ['015', 2024, 'Cardellino', 'Ancestrale', 'M', '2024-05-12', '', '', 'S11'],
  ['022', 2024, 'Cardellino', 'Ancestrale', 'F', '2024-05-20', '', '', 'S11'],
  ['031', 2024, 'Verdone', 'Ancestrale', 'M', '2024-05-03', '', '', 'S12-A'],
  ['034', 2024, 'Verdone', 'Lutino', 'F', '2024-06-01', '', '', 'S12-A'],
  ['040', 2025, 'Verdone', 'Lutino', 'F', '2025-05-15', '', '', 'S12-B'],
  ['007', 2025, 'Cardellino', 'Ancestrale', 'M', '2025-05-28', 1, 2, 'D11'],
  ['008', 2025, 'Cardellino', 'Ancestrale', 'F', '2025-05-28', 1, 2, 'D12-A'],
  ['009', 2025, 'Cardellino', 'Bruno', '?', '2025-05-28', 1, 2, 'D12-B'],
  ['051', 2025, 'Canarino', 'Giallo', 'F', '2025-04-18', '', '', 'D23'],
  ['044', 2025, 'Cardellino', 'Ancestrale', 'M', '2025-06-10', '', '', 'D23'],
  ['018', 2026, 'Verdone', 'Ancestrale', 'M', '2026-05-22', 3, 4, 'D31'],
  ['019', 2026, 'Verdone', 'Lutino', 'F', '2026-05-22', 3, 4, 'D31'],
  ['020', 2026, 'Verdone', 'Ancestrale', '?', '2026-06-09', 3, 5, 'D31'],
  ['021', 2026, 'Verdone', 'Ancestrale', '?', '2026-06-09', 3, 5, 'D31'],
  ['060', 2023, 'Lucherino', 'Ancestrale', 'M', '2023-06-02', '', '', '', 'Morto'],
  ['061', 2025, 'Lucherino', 'Ancestrale', 'M', '2025-06-02', '', '', '', 'Ceduto'],
  ['009', 2025, 'Lucherino', 'Ancestrale', 'F', '2025-06-20', '', '', 'S41'],   // anello doppio, apposta
];
const DIVISE = ['S12', 'D12'];
const uid = n => n && 'U' + String(n).padStart(4, '0');

export function datiFinti() {
  const gabbie = [];
  for (const [lato, colonne] of [['SX', 2], ['DX', 3]])
    for (let fila = 1; fila <= 4; fila++)
      for (let colonna = 1; colonna <= colonne; colonna++) {
        const id = lato[0] + fila + colonna;
        gabbie.push({ id, lato, fila, colonna, larghezza: 120, altezza: 40, divisa: DIVISE.includes(id), attiva: true, note: '' });
      }
  const movimenti = [], muovi = (n, data, tipo, da, a) =>
    movimenti.push({ id: 'M' + String(movimenti.length + 1).padStart(4, '0'), data, soggetto: uid(n), tipo, da, a, note: '' });
  const soggetti = SOGGETTI.map(([numero, anno, specie, mutazione, sesso, nascita, padre, madre, posto, stato = 'Presente'], i) => {
    const primo = posto || 'S21';
    muovi(i + 1, nascita, 'Ingresso', '', primo);
    if (stato !== 'Presente') muovi(i + 1, '2026-09-14', stato === 'Morto' ? 'Decesso' : 'Cessione', primo, '');
    return { id: uid(i + 1), rna: RNA, anno: String(anno), numero, diametro: specie === 'Verdone' ? '2,7' : '2,4', specie, mutazione, sesso, nascita,
             padre: uid(padre), madre: uid(madre), certi: true, covata: '', affido: '', posto, stato, provenienza: padre ? 'Nato qui' : 'Acquistato', note: '' };
  });
  const coppie = [
    ['2025', 1, 2, 'S11', '2025-03-10', '2025-08-30'],
    ['2026', 1, 2, 'S11', '2026-03-08', ''],
    ['2026', 3, 4, 'S12-A', '2026-03-15', ''],
    ['2026', 3, 5, 'S12-B', '2026-04-02', ''],      // stesso maschio con due femmine
    ['2026', 10, 9, 'D23', '2026-04-10', ''],       // specie diverse
  ].map(([stagione, m, f, posto, inizio, fine], i) =>
    ({ id: 'C' + String(i + 1).padStart(3, '0'), stagione, maschio: uid(m), femmina: uid(f), posto, inizio, fine, note: '' }));
  return { gabbie, soggetti, coppie, movimenti, elenchi: {
    specie: ['Canarino', 'Cardellino', 'Ciuffolotto', 'Lucherino', 'Verdone'], mutazioni: ['Ancestrale', 'Bruno', 'Giallo', 'Lutino'],
    diametri: ['2,4', '2,5', '2,7', '2,9'], mioRna: RNA } };
}
