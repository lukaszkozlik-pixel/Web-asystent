/* Zapis pomiarów DVB-T / SAT do notatki. Wpisane wartości są trzymane jako szkic. */
(() => {
const KLUCZ = 'pomiary_szkic';
const KANALY = [6, 7, 12, 23, 24, 41, 43, 47];
const HOTBIRD = [['TVP1 HD', '11449 H'], ['TVP2 HD', '12264 V'], ['TVN HD', '11508 V'], ['Polsat HD', '11158 V'], ['BBC Brit HD', '12476 H']];
const SATELITY = ['Hotbird 13°E', 'Astra 19.2°E', 'Astra 23.5°E', 'Astra 28.2°E', 'Eutelsat 16°E', 'Thor 0.8°W', 'Eutelsat 5°W', 'Inny'];
const POLA = {
    dvbt: [['power', 'Power', 'dBµV'], ['mer', 'MER', 'dB'], ['snr', 'SNR', 'dB'], ['ber', 'BER', '']],
    sat: [['power', 'Power', 'dBµV'], ['mer', 'MER', 'dB']]
};
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, z => `&#${z.charCodeAt(0)};`);

const nowySzkic = () => ({
    zakladka: 'dvbt', klient: '', satelita: SATELITY[0], uwagi: '',
    dvbt: KANALY.map(k => ({ nazwa: String(k), w: {} })),
    sat: {} // osobne wiersze dla każdego satelity
});
let szkic = nowySzkic();

function wierszeSat() {
    return szkic.sat[szkic.satelita] ||= szkic.satelita === SATELITY[0]
        ? HOTBIRD.map(([nazwa, f]) => ({ nazwa, freq: f.split(' ')[0], pol: f.split(' ')[1], w: {} }))
        : [{ nazwa: '', freq: '', wlasny: true, w: {} }];
}
const wiersze = () => szkic.zakladka === 'dvbt' ? szkic.dvbt : wierszeSat();
const zapiszSzkic = () => { try { localStorage.setItem(KLUCZ, JSON.stringify(szkic)); } catch { } };

function rysuj() {
    const tryb = szkic.zakladka;
    ['dvbt', 'sat'].forEach(t => $(`pom-tab-${t}`).style.opacity = t === tryb ? '1' : '.45');
    $('pom-satelita-box').style.display = tryb === 'sat' ? 'block' : 'none';
    $('pom-satelita').value = szkic.satelita;
    $('pom-klient').value = szkic.klient;
    $('pom-uwagi').value = szkic.uwagi;
    const STYL = 'display:grid;grid-template-columns:110px 1fr;align-items:center;gap:8px;margin-top:6px;font-size:.85rem;';
    const lista = (i, klucz, wartosc, opcje) => `<select data-i="${i}" data-k="${klucz}">
        ${opcje.map(([v, t]) => `<option value="${v}" ${v === (wartosc || '') ? 'selected' : ''}>${t}</option>`).join('')}</select>`;
    const pole = (i, klucz, etykieta, wartosc) => {
        const kontrolka = klucz === 'ber' ? lista(i, klucz, wartosc, [['', '—'], ...[2, 3, 4, 5, 6, 7].map(n => [`E-${n}`, `E-${n}`])])
            : klucz === 'pol' ? lista(i, klucz, wartosc, [['', '—'], ['H', 'H (pozioma)'], ['V', 'V (pionowa)']])
            : `<input type="text" ${klucz === 'nazwa' && tryb === 'sat' ? '' : 'inputmode="decimal"'} data-i="${i}" data-k="${klucz}" value="${esc(wartosc)}">`;
        return `<label style="${STYL}"><span>${etykieta}</span>${kontrolka}</label>`;
    };
    $('pom-wiersze').innerHTML = wiersze().map((r, i) => `
        <div style="border:1px solid #e2e8f0;border-radius:8px;padding:8px;margin-bottom:8px;">
            ${r.wlasny ? '' : `<b>${tryb === 'dvbt' ? 'Kanał ' : ''}${esc(r.nazwa)}</b>`}
            ${r.wlasny ? pole(i, 'nazwa', tryb === 'dvbt' ? 'Kanał' : 'Nazwa', r.nazwa) : ''}
            ${tryb === 'sat' ? pole(i, 'freq', 'Częstotliwość', r.freq) + pole(i, 'pol', 'Polaryzacja', r.pol) : ''}
            ${POLA[tryb].map(([k, n, j]) => pole(i, k, j ? `${n} [${j}]` : n, r.w[k])).join('')}
        </div>`).join('');
}

// Wszystkie wypełnione sekcje: DVB-T i każdy satelita
function zbierzPomiary() {
    const sekcja = (tryb, tytul, lista) => {
        const linie = (lista || []).filter(r => POLA[tryb].some(([k]) => r.w[k]?.trim())).map(r => {
            const nazwa = tryb === 'dvbt' ? `Kanał ${r.nazwa || '?'}` : `${r.nazwa || '?'}${r.freq ? ` (${r.freq}${r.pol ? ' ' + r.pol : ''})` : ''}`;
            const wartosci = POLA[tryb].filter(([k]) => r.w[k]?.trim()).map(([k, n, j]) => `${n}: ${r.w[k].trim()}${j ? ' ' + j : ''}`);
            return `${nazwa}\n  ${wartosci.join(' | ')}`;
        });
        return linie.length ? { typ: tryb === 'dvbt' ? 'DVB-T' : 'SAT', tekst: [`=== ${tytul} ===`, ...linie].join('\n') } : null;
    };
    return [sekcja('dvbt', 'DVB-T', szkic.dvbt), ...SATELITY.map(s => sekcja('sat', s, szkic.sat[s]))].filter(Boolean);
}

window.otworzPomiary = () => {
    try { szkic = { ...nowySzkic(), ...JSON.parse(localStorage.getItem(KLUCZ)) }; } catch { szkic = nowySzkic(); }
    Object.values(szkic.sat).flat().forEach(r => {
        const m = String(r.freq || '').match(/^\s*(\d+)\s*([HV])\s*$/i);
        if (m) { r.freq = m[1]; r.pol = m[2].toUpperCase(); }
    });
    rysuj();
    pokazWidok('widok-pomiarow');
};
window.pomiaryZakladka = t => { szkic.zakladka = t; zapiszSzkic(); rysuj(); };
window.pomiaryDodaj = () => { wiersze().push({ nazwa: '', freq: '', wlasny: true, w: {} }); zapiszSzkic(); rysuj(); };
window.pomiaryWyczysc = () => {
    if (!confirm('Wyczyścić wszystkie wpisane pomiary?')) return;
    szkic = { ...nowySzkic(), zakladka: szkic.zakladka };
    zapiszSzkic();
    rysuj();
};
// Otwiera zwykłą nową notatkę z gotową treścią – można dodać zdjęcia i zapisać
window.pomiaryDoNotatki = () => {
    const sekcje = zbierzPomiary();
    if (!sekcje.length) return alert('Wpisz przynajmniej jedną wartość.');
    otworzFormularzNotatki();
    const typy = [...new Set(sekcje.map(x => x.typ))].join(' + ');
    $('note-title').value = `Pomiary ${typy}${szkic.klient.trim() ? ' – ' + szkic.klient.trim() : ''}`;
    $('note-content').value = [...sekcje.map(x => x.tekst), szkic.uwagi.trim() ? `Uwagi: ${szkic.uwagi.trim()}` : ''].filter(Boolean).join('\n\n');
};

document.addEventListener('DOMContentLoaded', () => {
    $('pom-satelita').innerHTML = SATELITY.map(s => `<option>${s}</option>`).join('');
    $('widok-pomiarow').addEventListener('input', e => {
        const { i, k } = e.target.dataset;
        if (k) {
            const r = wiersze()[i];
            if (k === 'nazwa' || k === 'freq' || k === 'pol') r[k] = e.target.value;
            else r.w[k] = e.target.value;
        } else if (e.target.id === 'pom-klient') szkic.klient = e.target.value;
        else if (e.target.id === 'pom-uwagi') szkic.uwagi = e.target.value;
        zapiszSzkic();
    });
    $('pom-satelita').addEventListener('change', e => { szkic.satelita = e.target.value; zapiszSzkic(); rysuj(); });
});
})();
