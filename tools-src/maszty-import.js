/* Zamiana eksportu BTSearch (CSV „netmonitor”) na bazę masztów.
   Kolumny: system;MCC;MNC;LAC;CID;;kanał;szer;dł;zasięg;[ID] Miejscowość, adres [5G ...] */
function parsujBazeBTS(tekst) {
    const OPERATORZY = { '01': 'Plus', '02': 'T-Mobile', '03': 'Orange', '06': 'Play' };
    const LTE = [[0, 599, 2100], [1200, 1949, 1800], [2750, 3449, 2600], [3450, 3799, 900],
        [6150, 6449, 800], [9210, 9659, 700], [37750, 38249, 2600]];
    const NR = { n1: 2100, n3: 1800, n8: 900, n28: 700, n38: 2600, n41: 2600, n78: 3500 };
    const stacje = new Map();

    for (const linia of tekst.split('\n')) {
        const p = linia.split(';');
        const op = OPERATORZY[p[2]];
        const lat = +p[7], lon = +p[8];
        const m = (p[10] || '').match(/^\[([^\]]+)\]\s*(.*)$/);
        if (!op || !lat || !lon || !m) continue;

        const opis = m[2].replace(/\s*\[5G[^\]]*\]/, '');
        const przecinek = opis.indexOf(', ');
        const klucz = `${op}|${m[1]}`;
        let s = stacje.get(klucz);
        if (!s) {
            s = { rek: [op, lat, lon, opis.slice(0, przecinek < 0 ? undefined : przecinek), przecinek < 0 ? '' : opis.slice(przecinek + 2)], pasma: new Set() };
            stacje.set(klucz, s);
        }
        if (p[0] === 'L') {
            const kanal = +p[6];
            const pasmo = p[6] && LTE.find(([od, ido]) => kanal >= od && kanal <= ido);
            s.pasma.add(pasmo ? `LTE ${pasmo[2]}` : 'LTE');
        }
        const piate = m[2].match(/\[5G([^\]]*)\]/);
        if (piate) (piate[1].match(/n\d+/g) || []).forEach(n => s.pasma.add(NR[n] ? `5G ${NR[n]}` : `5G ${n}`));
    }

    const porzadek = x => (x.startsWith('5G') ? 10000 : 0) + (parseInt(x.split(' ')[1], 10) || 0);
    return [...stacje.values()].filter(s => s.pasma.size) // tylko stacje z LTE lub 5G
        .map(s => [...s.rek, [...s.pasma].sort((a, b) => porzadek(a) - porzadek(b)).join(' · ')]);
}
