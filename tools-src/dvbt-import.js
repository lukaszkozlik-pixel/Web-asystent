/* Wykaz pozwoleń UKE „pozwolenia_ntc_r_*.csv” (Windows-1250) → nadajniki śląskie, opolskie, małopolskie */
function parsujUKE(tekst, dzis) {
    const linie = tekst.split(/\r?\n/).map(l => l.split(';').map(p => p.replace(/^"|"$/g, '')));
    const h = linie.shift();
    const k = n => h.indexOf(n);
    const iso = d => (d || '').split('.').reverse().join('-');
    const stopnie = s => {
        const m = (s || '').match(/(\d+)[NE](\d+)'(\d+)/);
        return m ? +(+m[1] + m[2] / 60 + m[3] / 3600).toFixed(5) : null;
    };
    const stacje = [];
    const wiersze = linie
        .filter(w => ['ŚLĄSKIE', 'OPOLSKIE', 'MAŁOPOLSKIE'].includes(w[k('Województwo')]))
        .filter(w => iso(w[k('Ważny od')]) <= dzis && iso(w[k('Ważny do')]) >= dzis)
        .filter(w => !/eksperym/i.test(w[k('Status')] + w[k('Nazwa multipleksu')]))
        .sort((a, b) => iso(a[k('Ważny od')]).localeCompare(iso(b[k('Ważny od')]))); // nowsze nadpisują starsze
    for (const w of wiersze) {
        const lat = stopnie(w[k('Sz.geogr. (WGS84)')]), lon = stopnie(w[k('Dł.geogr. (WGS84)')]);
        if (!lat || !lon) continue;
        let s = stacje.find(x => Math.hypot((x.lat - lat) * 111, (x.lon - lon) * 71) < 0.25);
        if (!s) stacje.push(s = { n: '', lat, lon, mux: {} });
        s.n = w[k('Nazwa stacji')].replace(/\s*\/\s*/g, ' ').replace(/\s+/g, ' ').trim();
        s.mux[w[k('Nazwa multipleksu')]] = [w[k('Nazwa multipleksu')], +w[k('Kanał/blok częstotliwościowy')] || w[k('Kanał/blok częstotliwościowy')], w[k('ERP[kW]')], w[k('Polaryzacja')]];
    }
    return stacje.map(s => ({ ...s, mux: Object.values(s.mux).sort((a, b) => a[0].localeCompare(b[0])) }));
}
