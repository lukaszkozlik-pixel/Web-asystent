/* Maszty LTE/5G (dane: ../baza-masztow.json) */
(() => {
const $ = id => document.getElementById(id);
const KOLORY = { 'Orange': '#f97316', 'T-Mobile': '#e20074', 'Play': '#7c3aed', 'Plus': '#16a34a' };
let pos = null, mapa, ja, warstwa, wybrany = null, kurs = 0, widok = 'map', igla = null, sm = null, absolutny = false, lista = [];

const rad = d => d * Math.PI / 180;
const km = (a, b, c, d) => 12742 * Math.asin(Math.sqrt(Math.sin(rad(c - a) / 2) ** 2 + Math.cos(rad(a)) * Math.cos(rad(c)) * Math.sin(rad(d - b) / 2) ** 2));
const azymut = (a, b, c, d) => Math.round((Math.atan2(Math.sin(rad(d - b)) * Math.cos(rad(c)),
    Math.cos(rad(a)) * Math.sin(rad(c)) - Math.sin(rad(a)) * Math.cos(rad(c)) * Math.cos(rad(d - b))) * 180 / Math.PI + 360) % 360);
const txt = s => { const d = document.createElement('div'); d.textContent = s; return d.innerHTML; };

// Baza: plik baza-masztow.json albo nowsza wczytana z CSV (IndexedDB)
let MASZTY = [], dataBazy = '';
function magazyn(tryb, operacja) {
    return new Promise((resolve, reject) => {
        const open = indexedDB.open('SatAsystentMasztyDB', 1);
        open.onupgradeneeded = () => open.result.createObjectStore('baza');
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
            const db = open.result, tx = db.transaction('baza', tryb), req = operacja(tx.objectStore('baza'));
            tx.oncomplete = () => { db.close(); resolve(req.result); };
            tx.onabort = () => { db.close(); reject(tx.error); };
        };
    });
}
function ustawBaze(baza) {
    MASZTY = baza.stacje; dataBazy = baza.data; sm = null;
    $('mBaza').textContent = `Baza BTSearch z ${dataBazy}: ${MASZTY.length} stacji.`;
    przelicz();
}
async function wczytajBaze() {
    const plik = await fetch('../baza-masztow.json').then(r => r.json()).catch(() => null);
    const wlasna = await magazyn('readonly', st => st.get('aktualna')).catch(() => null);
    const baza = wlasna && (!plik || wlasna.data >= plik.data) ? wlasna : plik;
    if (baza) ustawBaze(baza);
    else $('mBaza').textContent = '⚠️ Nie udało się wczytać bazy.';
}
async function importujBaze(input) {
    const plik = input.files[0];
    input.value = '';
    if (!plik) return;
    const stacje = parsujBazeBTS(await plik.text());
    if (!stacje.length) return alert('To nie wygląda na eksport CSV z BTSearch. Baza bez zmian.');
    if (!confirm(`Znaleziono ${stacje.length} stacji (obecnie ${MASZTY.length}). Zastąpić bazę?`)) return;
    const baza = { data: new Date().toLocaleDateString('sv-SE'), stacje };
    ustawBaze(baza);
    await magazyn('readwrite', st => st.put(baza, 'aktualna'))
        .catch(err => alert('Nie udało się zapisać bazy: ' + err.message));
}

// Maszt = stacje (różnych operatorów) oddalone od siebie o mniej niż ok. 60 m
function grupuj(stacje) {
    const siatka = new Map(), maszty = [];
    for (const s of stacje) {
        const y = Math.round(s[1] * 1000), x = Math.round(s[2] * 1000);
        let cel = null;
        for (let i = y - 1; i <= y + 1 && !cel; i++)
            for (let j = x - 1; j <= x + 1 && !cel; j++)
                cel = (siatka.get(`${i},${j}`) || []).find(m => km(m.lat, m.lon, s[1], s[2]) < 0.06);
        if (cel) { cel.st.push(s); continue; }
        const m = { lat: s[1], lon: s[2], st: [s] };
        maszty.push(m);
        const k = `${y},${x}`;
        if (!siatka.has(k)) siatka.set(k, []);
        siatka.get(k).push(m);
    }
    return maszty;
}
const operatorzy = m => [...new Set(m.st.map(s => s[0]))];
const opisOperatorow = m => m.st.map(s => `<div style="border-left:5px solid ${KOLORY[s[0]]};padding-left:6px;margin-top:4px;">
    <b>${txt(s[0])}</b><br><small>${txt(s[5])}</small></div>`).join('');

let cache = {}, widoczne = [];
function przelicz() {
    const op = $('mOperator').value, q = $('mSzukaj').value.trim().toLowerCase();
    if (cache.baza !== MASZTY || cache.op !== op) cache = { baza: MASZTY, op, maszty: grupuj(MASZTY.filter(s => !op || s[0] === op)) };
    widoczne = cache.maszty.filter(m => !q || m.st.some(s => `${s[3]} ${s[4]}`.toLowerCase().includes(q)));
    for (const m of widoczne) m.d = pos ? km(pos[0], pos[1], m.lat, m.lon) : null;
    widoczne.sort(pos ? (a, b) => a.d - b.d : (a, b) => a.st[0][3].localeCompare(b.st[0][3], 'pl'));
    if (sm) sm = widoczne.find(m => m.lat === sm.lat && m.lon === sm.lon) || null;
    lista = widoczne.slice(0, 20);

    $('mLista').innerHTML = lista.map((m, i) => `
        <div data-i="${i}" style="background:#fff;border-radius:8px;padding:10px;margin-bottom:8px;cursor:pointer;${m === sm ? 'outline:2px solid #1a73e8;' : ''}">
            ${pos ? `<b>${m.d.toFixed(2)} km · azymut ${azymut(pos[0], pos[1], m.lat, m.lon)}°</b>` : ''}
            <div style="font-size:.85rem">${txt(m.st[0][3])}, ${txt(m.st[0][4])}</div>
            ${opisOperatorow(m)}
            <a href="geo:${m.lat},${m.lon}?q=${m.lat},${m.lon}" style="font-size:.8rem">🧭 Nawiguj</a>
        </div>`).join('') || '<p>Brak wyników.</p>';
    rysujMape();
    radar();
}

function kolaz(ops) {
    return `conic-gradient(${ops.map((o, i) => `${KOLORY[o]} ${i / ops.length * 100}% ${(i + 1) / ops.length * 100}%`).join(',')})`;
}

// Na mapie wszystkie maszty z widocznego obszaru (nie tylko 20 z listy)
function rysujMape() {
    if (!mapa || widok !== 'map') return;
    warstwa.clearLayers();
    const obszar = mapa.getBounds().pad(0.1), srodek = mapa.getCenter();
    widoczne.filter(m => obszar.contains([m.lat, m.lon]))
        .sort((a, b) => km(srodek.lat, srodek.lng, a.lat, a.lon) - km(srodek.lat, srodek.lng, b.lat, b.lon))
        .slice(0, 300).forEach(m => {
            const ops = operatorzy(m), r = m === sm ? 26 : 18;
            const icon = L.divIcon({ className: '', iconSize: [r, r], html: `<div style="width:${r}px;height:${r}px;box-sizing:border-box;border-radius:50%;border:2px solid #fff;box-shadow:0 0 3px #000;background:${kolaz(ops)};color:#fff;font:bold 11px/${r - 4}px sans-serif;text-align:center;text-shadow:0 0 3px #000;">${ops.length > 1 ? ops.length : ''}</div>` });
            L.marker([m.lat, m.lon], { icon }).bindPopup(`${txt(m.st[0][4])}${opisOperatorow(m)}`, { autoPan: false, maxHeight: 180 })
                .on('click', () => { sm = m; radar(); if (linia) linia.remove(); rysujLinie(); }).addTo(warstwa);
        });
    rysujLinie();
}

let linia = null;
function rysujLinie() {
    if (linia) linia.remove();
    linia = pos && sm ? L.polyline([pos, [sm.lat, sm.lon]], { color: '#d93025', weight: 4, dashArray: '8 8' }).addTo(mapa) : null;
}

function radar() {
    if (widok !== 'radar') return;
    const c = $('satRadarCanvas');
    c.width = c.clientWidth || 360; c.height = c.clientHeight || 290;
    const x = c.getContext('2d'), cx = c.width / 2, cy = c.height / 2, r = Math.min(cx, cy) - 22;
    const zasieg = Math.max(1, ...lista.slice(0, 10).map(m => m.d || 0), sm?.d || 0);
    x.strokeStyle = '#475569';
    [r, r / 2].forEach(v => { x.beginPath(); x.arc(cx, cy, v, 0, 7); x.stroke(); });
    const punkt = (az, v) => [cx + Math.sin(rad(az - kurs)) * v, cy - Math.cos(rad(az - kurs)) * v];
    x.font = 'bold 13px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#38bdf8';
    ['N', 'E', 'S', 'W'].forEach((k, i) => x.fillText(k, ...punkt(i * 90, r + 12)));
    if (pos) lista.concat(sm && !lista.includes(sm) ? [sm] : []).forEach(m => {
        if (m.d > zasieg) return;
        const p = punkt(azymut(pos[0], pos[1], m.lat, m.lon), m.d / zasieg * r);
        if (m === sm) { x.strokeStyle = '#f87171'; x.lineWidth = 3; x.beginPath(); x.moveTo(cx, cy); x.lineTo(...p); x.stroke(); x.lineWidth = 1; }
        const ops = operatorzy(m);
        ops.forEach((o, i) => { x.fillStyle = KOLORY[o]; x.beginPath(); x.moveTo(...p); x.arc(...p, m === sm ? 9 : 6, i / ops.length * 6.2832, (i + 1) / ops.length * 6.2832); x.fill(); });
    });
    x.fillStyle = '#4ade80'; x.beginPath(); x.moveTo(cx, cy - 14); x.lineTo(cx - 7, cy + 5); x.lineTo(cx + 7, cy + 5); x.fill();

    let info = pos ? `Telefon: ${Math.round(kurs)}° · zasięg ${zasieg.toFixed(1)} km` : '⏳ Czekam na GPS…';
    if (pos && sm) {
        const az = azymut(pos[0], pos[1], sm.lat, sm.lon), rz = ((az - kurs + 540) % 360) - 180;
        info += `<br><b>${operatorzy(sm).join(', ')}</b> · ${sm.d.toFixed(2)} km · ${az}°` + (Math.abs(rz) <= 8 ? ' · ✅ na wprost' : ` · obróć w ${rz > 0 ? 'prawo' : 'lewo'} o ${Math.round(Math.abs(rz))}°`);
    }
    $('sat-radar-info-bar').innerHTML = info;
}

function kompas(e) {
    const ios = typeof e.webkitCompassHeading === 'number';
    if (!ios && typeof e.alpha !== 'number') return;
    if (ios || e.absolute || e.type === 'deviceorientationabsolute') absolutny = Date.now();
    else if (Date.now() - absolutny < 1500) return;
    const offset = parseInt(localStorage.getItem('compass_offset'), 10) || 0;
    const nowy = (ios ? e.webkitCompassHeading : 360 - e.alpha) + (screen.orientation?.angle || 0) + offset;
    kurs = (kurs + (((nowy - kurs) % 360 + 540) % 360 - 180) * 0.25 + 360) % 360;
    obrocIgle();
    if (widok === 'radar') radar();
}

function obrocIgle() {
    const igla = $('phone-arrow');
    if (igla) igla.style.transform = `rotate(${kurs}deg)`;
}

function setViewMode(tryb) {
    widok = tryb;
    $('sat-map-view-container').style.display = tryb === 'map' ? 'block' : 'none';
    $('sat-radar-view-container').style.display = tryb === 'radar' ? 'block' : 'none';
    ['map', 'radar'].forEach(t => $(`btn-sat-mode-${t}`).classList.toggle('active', t === tryb));
    if (tryb === 'radar') radar();
    else setTimeout(() => { mapa?.invalidateSize(); wycentruj(); rysujMape(); }, 120);
}

function wycentruj() {
    if (mapa && pos) mapa.setView(pos, Math.max(mapa.getZoom(), 14));
}

// Pełny ekran obejmuje ramkę, więc przyciski zostają na wierzchu
function pelnyEkran() {
    const el = $('sat-map-view-container');
    if (document.fullscreenElement) document.exitFullscreen();
    else el.requestFullscreen?.();
}

function zmienOffset(val) {
    const nowy = parseInt(val, 10) || 0, stary = parseInt(localStorage.getItem('compass_offset'), 10) || 0;
    localStorage.setItem('compass_offset', nowy);
    kurs = ((kurs + nowy - stary) % 360 + 360) % 360;
    $('offset-val').innerText = $('offsetRange').value = nowy;
    obrocIgle();
    radar();
}

function wlaczKompas() {
    window.addEventListener('deviceorientationabsolute', kompas);
    window.addEventListener('deviceorientation', kompas);
}
async function initCompass() {
    const DOE = window.DeviceOrientationEvent;
    if (DOE?.requestPermission && await DOE.requestPermission().catch(() => '') !== 'granted') return alert('Brak zgody na dostęp do kompasu.');
    wlaczKompas();
}

Object.assign(window, { setViewMode, wycentruj, pelnyEkran, zmienOffset, initCompass });

document.addEventListener('DOMContentLoaded', () => {
    if (typeof L !== 'undefined') {
        mapa = L.map('map').setView([50.25, 19], 11);
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { referrerPolicy: 'strict-origin-when-cross-origin', maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(mapa);
        warstwa = L.layerGroup().addTo(mapa);
        mapa.on('moveend', rysujMape);
    }
    document.addEventListener('fullscreenchange', () => setTimeout(() => mapa?.invalidateSize(), 150));
    const offset = parseInt(localStorage.getItem('compass_offset'), 10) || 0;
    $('offset-val').innerText = $('offsetRange').value = offset;
    $('mOperator').onchange = przelicz;
    $('mSzukaj').oninput = przelicz;
    $('mPlik').onchange = e => importujBaze(e.target);
    $('mLista').onclick = e => {
        const el = e.target.closest('[data-i]');
        if (!el || e.target.closest('a')) return;
        const m = lista[el.dataset.i];
        sm = sm === m ? null : m;
        przelicz();
        wycentruj(); // mapa zostaje na użytkowniku
    };
    wlaczKompas();
    navigator.geolocation?.watchPosition(p => {
        const nowa = [p.coords.latitude, p.coords.longitude];
        const pierwsza = !pos;
        const ruch = pierwsza || km(pos[0], pos[1], nowa[0], nowa[1]) > 0.02;
        if (mapa) {
            if (!ja) ja = L.circleMarker(nowa, { radius: 8, color: '#fff', fillColor: '#1a73e8', fillOpacity: 1 }).addTo(mapa);
            ja.setLatLng(nowa);
            if (!igla) {
                const icon = L.divIcon({ className: 'phone-heading-wrapper', html: '<div class="phone-heading" id="phone-arrow"></div>', iconSize: [3, 150], iconAnchor: [1.5, 50] });
                igla = L.marker(nowa, { icon, interactive: false }).addTo(mapa);
                obrocIgle();
            }
            igla.setLatLng(nowa);
        }
        if (ruch) { pos = nowa; przelicz(); }
        if (pierwsza) wycentruj();
    }, err => alert('Błąd GPS: ' + err.message), { enableHighAccuracy: true });
    wczytajBaze();
});
})();
