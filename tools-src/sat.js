let map, userMarker, headingMarker, currentLine;
let userCoords = null;
let currentHeading = 0;
let selectedSatId = null;
let otherSatExpanded = false;
let uzywaAbsoluteCompass = false;

let compassOffset = parseInt(localStorage.getItem('compass_offset') || '0', 10);
if (Number.isNaN(compassOffset)) compassOffset = 0;

const STORAGE_KEY = 'wlasne_acc_sat';
const STORAGE_FAV_SAT_KEY = 'sat_ulubione';
const STORAGE_CUSTOM_SAT_KEY = 'sat_wlasne';

let customAccs = JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];

const defaultSatellites = [
    { id: "express-53e", name: "Express 53°E", lon: 53.0, lat: 0.0 },
    { id: "azerspace-46e", name: "Azerspace 46°E", lon: 46.0, lat: 0.0 },
    { id: "turksat-42e", name: "Türksat 42°E", lon: 42.0, lat: 0.0 },
    { id: "hellas-39e", name: "Hellas Sat 39°E", lon: 39.0, lat: 0.0 },
    { id: "eutelsat-36e", name: "Eutelsat 36°E", lon: 36.0, lat: 0.0 },
    { id: "astra-28-2e", name: "Astra 28.2°E", lon: 28.2, lat: 0.0 },
    { id: "badr-26e", name: "Badr / Es'hail 26°E", lon: 26.0, lat: 0.0 },
    { id: "astra-23-5e", name: "Astra 23.5°E", lon: 23.5, lat: 0.0 },
    { id: "eutelsat-21-5e", name: "Eutelsat 21.5°E", lon: 21.5, lat: 0.0 },
    { id: "astra-19-2e", name: "Astra 19.2°E", lon: 19.2, lat: 0.0 },
    { id: "eutelsat-16e", name: "Eutelsat 16°E", lon: 16.0, lat: 0.0 },
    { id: "hotbird-13e", name: "Hotbird 13°E", lon: 13.0, lat: 0.0 },
    { id: "eutelsat-9e", name: "Eutelsat 9°E", lon: 9.0, lat: 0.0 },
    { id: "eutelsat-7e", name: "Eutelsat 7°E", lon: 7.0, lat: 0.0 },
    { id: "astra-4-8e", name: "Astra 4.8°E", lon: 4.8, lat: 0.0 },
    { id: "thor-0-8w", name: "Thor 0.8°W", lon: -0.8, lat: 0.0 },
    { id: "amos-4w", name: "Amos 4°W", lon: -4.0, lat: 0.0 },
    { id: "eutelsat-5w", name: "Eutelsat 5 West 5°W", lon: -5.0, lat: 0.0 },
    { id: "nilesat-7w", name: "Nilesat 7°W", lon: -7.0, lat: 0.0 },
    { id: "eutelsat-8w", name: "Eutelsat 8 West 8°W", lon: -8.0, lat: 0.0 },
    { id: "eutelsat-12-5w", name: "Eutelsat 12 West 12.5°W", lon: -12.5, lat: 0.0 },
    { id: "telstar-15w", name: "Telstar 15°W", lon: -15.0, lat: 0.0 },
    { id: "ses-22w", name: "SES 22°W", lon: -22.0, lat: 0.0 },
    { id: "hispasat-30w", name: "Hispasat 30°W", lon: -30.0, lat: 0.0 }
];

// Kto głównie korzysta z pozycji (orientacyjnie)
const satKraje = {
    "express-53e": "Rosja i Azja Środkowa",
    "azerspace-46e": "Azerbejdżan, Azja Środkowa, Afryka",
    "turksat-42e": "Turcja",
    "hellas-39e": "Grecja, Cypr, Bułgaria (Bulsatcom), Rumunia",
    "eutelsat-36e": "Rosja, Afryka",
    "astra-28-2e": "Wielka Brytania i Irlandia (Sky, Freesat)",
    "badr-26e": "Kraje arabskie",
    "astra-23-5e": "Czechy i Słowacja (Skylink), Holandia i Belgia (Canal Digitaal)",
    "eutelsat-21-5e": "Afryka Północna, Bliski Wschód",
    "astra-19-2e": "Niemcy, Austria, Francja, Hiszpania",
    "eutelsat-16e": "Bałkany, Europa Środkowa",
    "hotbird-13e": "Polska (Polsat Box, Canal+), Włochy, Szwajcaria, Grecja",
    "eutelsat-9e": "Europa: transmisje sportowe i kanały różnych krajów",
    "eutelsat-7e": "Turcja, Afryka",
    "astra-4-8e": "Skandynawia, kraje bałtyckie, Ukraina",
    "thor-0-8w": "Skandynawia, Rumunia i Węgry (Digi), Słowacja",
    "amos-4w": "Izrael, Europa Środkowa",
    "eutelsat-5w": "Francja (Fransat), Włochy, Afryka Północna",
    "nilesat-7w": "Egipt i kraje arabskie",
    "eutelsat-8w": "Bliski Wschód, Afryka Północna",
    "eutelsat-12-5w": "Włochy, transmisje newsowe i sportowe",
    "telstar-15w": "Ameryki, Europa: głównie transmisje",
    "ses-22w": "Afryka, transmisje sportowe",
    "hispasat-30w": "Portugalia (NOS, MEO), Hiszpania"
};

const defaultFavoriteSatIds = [
    "hotbird-13e",
    "astra-19-2e"
];

let customSatellites = JSON.parse(localStorage.getItem(STORAGE_CUSTOM_SAT_KEY)) || [];
let favoriteSatIds = JSON.parse(localStorage.getItem(STORAGE_FAV_SAT_KEY));
if (!Array.isArray(favoriteSatIds)) {
    favoriteSatIds = [...defaultFavoriteSatIds];
    localStorage.setItem(STORAGE_FAV_SAT_KEY, JSON.stringify(favoriteSatIds));
}

const unicableData = [
    { ub: "UB 1",  pb: 1210, std: 1210, diff: false },
    { ub: "UB 2",  pb: 1420, std: 1420, diff: false },
    { ub: "UB 3",  pb: 1680, std: 1680, diff: false },
    { ub: "UB 4",  pb: 2040, std: 2040, diff: false },
    { ub: "UB 5",  pb: 978,  std: 975,  diff: true },
    { ub: "UB 6",  pb: 1028, std: 1025, diff: true },
    { ub: "UB 7",  pb: 1072, std: 1075, diff: true },
    { ub: "UB 8",  pb: 1116, std: 1125, diff: true },
    { ub: "UB 9",  pb: 1160, std: 1175, diff: true },
    { ub: "UB 10", pb: 1271, std: 1225, diff: true },
    { ub: "UB 11", pb: 1315, std: 1275, diff: true },
    { ub: "UB 12", pb: 1359, std: 1325, diff: true },
    { ub: "UB 13", pb: 1484, std: 1375, diff: true },
    { ub: "UB 14", pb: 1528, std: 1475, diff: true },
    { ub: "UB 15", pb: 1572, std: 1525, diff: true },
    { ub: "UB 16", pb: 1616, std: 1575, diff: true },
    { ub: "UB 17", pb: 2084, std: 1625, diff: true },
    { ub: "UB 18", pb: 2128, std: 1675, diff: true },
    { ub: "UB 19", pb: 1816, std: 1725, diff: true },
    { ub: "UB 20", pb: 1860, std: 1775, diff: true },
    { ub: "UB 21", pb: 1904, std: 1825, diff: true },
    { ub: "UB 22", pb: 1948, std: 1875, diff: true },
    { ub: "UB 23", pb: 1992, std: 1925, diff: true },
    { ub: "UB 24", pb: 1728, std: 1975, diff: true }
];

document.addEventListener("DOMContentLoaded", () => {
    const range = document.getElementById('offsetRange');
    if (range) {
        range.value = compassOffset;
        document.getElementById('offset-val').innerText = compassOffset;
    }
    renderUnicableTable(unicableData);
    renderujCustomAccs();
    displaySatellites();
    initMap();
    setupCompass();
});

function getAllSatellites() {
    return [...defaultSatellites, ...customSatellites];
}

function ustawStatusGPS(html) {
    const favContainer = document.getElementById('favorite-sat-list');
    if (!favContainer) return;
    let banner = document.getElementById('sat-gps-status-banner');
    if (!banner) {
        banner = document.createElement('div');
        banner.id = 'sat-gps-status-banner';
        favContainer.parentNode.insertBefore(banner, favContainer);
    }
    banner.innerHTML = html;
}

/* --- ZAKŁADKI --- */
function switchSatTab(tabName, btn) {
    const targetPanel = document.getElementById('tab-' + tabName);
    if (!targetPanel) return;

    document.querySelectorAll('.main-tab-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.view-panel').forEach(p => p.classList.remove('active'));

    if (btn) btn.classList.add('active');
    targetPanel.classList.add('active');

    if (tabName === 'map' && map) {
        setTimeout(() => map.invalidateSize(), 150);
    }
}

/* --- AKORDEONY WIEDZY --- */
function toggleAcc(header) {
    const content = header.nextElementSibling;
    if (!content || !content.classList.contains('acc-content')) return;
    const span = header.querySelector('span');
    const isOpening = !content.classList.contains('show');

    document.querySelectorAll('#tab-kb .acc-header').forEach(h => {
        const c = h.nextElementSibling;
        const s = h.querySelector('span');
        if (c && c.classList.contains('acc-content')) {
            c.classList.remove('show');
            if (s) s.innerText = '+';
        }
    });

    if (isOpening) {
        content.classList.add('show');
        if (span) span.innerText = '−';
    }
}

/* --- TABELA UNICABLE --- */
function renderUnicableTable(rows) {
    const tbody = document.getElementById('unicableTableBody');
    if (!tbody) return;

    if (!rows.length) {
        tbody.innerHTML = `<tr><td colspan="3" style="text-align:center; color:#777;">Brak pasujących pozycji UB.</td></tr>`;
        return;
    }

    tbody.innerHTML = rows.map(r => `
        <tr>
            <td class="ub-col">${r.ub}</td>
            <td class="pb-col">${r.pb}</td>
            <td class="${r.diff ? 'diff' : ''}">${r.std}</td>
        </tr>
    `).join('');
}

function filterUnicableTable() {
    const q = (document.getElementById('ubFilterInput').value || '').trim().toLowerCase();
    if (!q) {
        renderUnicableTable(unicableData);
        return;
    }
    const filtered = unicableData.filter(r =>
        r.ub.toLowerCase().includes(q) ||
        String(r.pb).includes(q) ||
        String(r.std).includes(q)
    );
    renderUnicableTable(filtered);
}

/* --- MAPA, GPS I KOMPAS (ANDROID) --- */
function initMap() {
    if (typeof L === 'undefined') {
        setSatViewMode('radar');
        startGPS();
        return;
    }

    const osm = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { referrerPolicy: 'strict-origin-when-cross-origin',
        maxZoom: 19,
        attribution: '© OpenStreetMap'
    });

    const topoMap = L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', {
        maxZoom: 17,
        attribution: '© OpenTopoMap'
    });

    const satellite = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
        attribution: 'Esri Satellite'
    });

    map = L.map('map', {
        center: [52.23, 21.01],
        zoom: 6,
        layers: [satellite],
        zoomControl: false
    });

    L.control.layers({
        "Satelita": satellite,
        "Topografia": topoMap,
        "Mapa": osm
    }, null, { position: 'topright' }).addTo(map);

    startGPS();
}

function startGPS() {
    if (navigator.geolocation) {
        ustawStatusGPS(`<div class="gps-placeholder" style="padding: 8px;">⏳ Pobieram pozycję GPS...</div>`);
        navigator.geolocation.watchPosition(position => {
            userCoords = [position.coords.latitude, position.coords.longitude];
            ustawStatusGPS("");

            if (map && !userMarker) {
                map.setView(userCoords, 16);
                userMarker = L.circleMarker(userCoords, {
                    color: '#ffffff',
                    fillColor: '#004ba0',
                    fillOpacity: 1,
                    weight: 3,
                    radius: 9
                }).addTo(map).bindPopup("Twoja pozycja");

                const headingIcon = L.divIcon({
                    className: 'phone-heading-wrapper',
                    html: '<div class="phone-heading" id="phone-arrow"></div>',
                    iconSize: [3, 150],
                    iconAnchor: [1.5, 50]
                });
                headingMarker = L.marker(userCoords, { icon: headingIcon }).addTo(map);
            } else if (map) {
                userMarker.setLatLng(userCoords);
                headingMarker.setLatLng(userCoords);
            }

            if (selectedSatId) {
                const wybranySat = getAllSatellites().find(s => s.id === selectedSatId);
                if (wybranySat) {
                    const az = calculateAzimuth(userCoords[0], userCoords[1], wybranySat.lon);
                    const el = calculateElevation(userCoords[0], userCoords[1], wybranySat.lon);
                    rysujLinieKierunku(wybranySat, az, el, false);
                }
            }

            displaySatellites();
            if (satViewMode === 'radar') renderSatRadar();

        }, err => {
            console.error("Błąd GPS:", err);
            ustawStatusGPS(
                `<div class="gps-placeholder" style="color:#d93025; font-weight:bold; padding: 10px;">
                    ⚠️ Błąd GPS (${escapeHTML(err.message)}). Włącz lokalizację w telefonie.
                 </div>`
            );
            displaySatellites();
        }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 });
    } else {
        ustawStatusGPS(`<div class="gps-placeholder" style="color:#d93025; padding: 8px;">⚠️ Przeglądarka nie obsługuje GPS.</div>`);
        displaySatellites();
    }
}

function setupCompass() {
    if (!window.DeviceOrientationEvent) return;

    const onOrientation = e => {
        handleOrientation(e);
    };

    if ('ondeviceorientationabsolute' in window) {
        window.addEventListener('deviceorientationabsolute', onOrientation, true);
    }
    window.addEventListener('deviceorientation', onOrientation, true);
}

// Przycisk „Kompas” (iOS wymaga zgody po kliknięciu)
async function initCompass() {
    const DOE = window.DeviceOrientationEvent;
    if (!DOE) return alert("To urządzenie nie obsługuje kompasu.");
    try {
        if (typeof DOE.requestPermission === 'function' && await DOE.requestPermission() !== 'granted') {
            return alert("Brak zgody na dostęp do kompasu.");
        }
    } catch (err) {
        return alert("Nie udało się włączyć kompasu: " + err.message);
    }
    setupCompass();
    const btn = document.getElementById('compass-btn');
    if (btn) btn.innerText = '🧭 Kompas ✓';
}

function zmienOffset(val) {
    const nowy = parseInt(val, 10) || 0;
    const roznica = nowy - compassOffset;
    compassOffset = nowy;
    currentHeading = ((currentHeading + roznica) % 360 + 360) % 360;
    document.getElementById('offset-val').innerText = compassOffset;
    localStorage.setItem('compass_offset', compassOffset);
    odswiezKompas();
}

function resetOffset() {
    const range = document.getElementById('offsetRange');
    if (range) range.value = 0;
    zmienOffset(0);
}

function handleOrientation(e) {
    const rawHeading = pobierzKursZdarzenia(e);
    if (rawHeading === null) return;

    const absolutny = e.type === 'deviceorientationabsolute' || e.absolute === true
        || typeof e.webkitCompassHeading === 'number';
    if (absolutny) uzywaAbsoluteCompass = Date.now();
    else if (Date.now() - uzywaAbsoluteCompass < 1500) return;

    const screenAngle = (screen.orientation && typeof screen.orientation.angle === 'number')
        ? screen.orientation.angle
        : (typeof window.orientation === 'number' ? window.orientation : 0);

    let heading = (rawHeading + screenAngle + compassOffset + 360) % 360;

    let diff = heading - currentHeading;
    if (diff > 180) diff -= 360;
    if (diff < -180) diff += 360;

    currentHeading += diff * 0.25;
    currentHeading = (currentHeading + 360) % 360;

    odswiezKompas();
}

function odswiezKompas() {
    const arrow = document.getElementById('phone-arrow');
    if (arrow) {
        arrow.style.transform = `rotate(${currentHeading}deg)`;
    }

    if (typeof mapViewMode !== 'undefined' && mapViewMode === 'radar' && typeof renderRadar === 'function') {
        renderRadar();
    }
    if (typeof satViewMode !== 'undefined' && satViewMode === 'radar' && typeof renderSatRadar === 'function') {
        renderSatRadar();
    }
}

function wycentrujMape() {
    if (userCoords && map) {
        map.setView(userCoords, 16, { animate: true });
    }
}

/* --- ULUBIONE, ROZWIJANA LISTA I FORMULARZ WŁASNEGO SATELITY --- */
function przelaczPozostaleSatelity() {
    otherSatExpanded = !otherSatExpanded;
    const drawer = document.getElementById('other-sat-drawer');
    const arrow = document.getElementById('other-sat-arrow');
    if (drawer) drawer.style.display = otherSatExpanded ? 'block' : 'none';
    if (arrow) arrow.innerText = otherSatExpanded ? '▲' : '▼';
}

function przelaczUlubionySat(satId, event) {
    if (event) event.stopPropagation();
    const idx = favoriteSatIds.indexOf(satId);
    if (idx >= 0) {
        favoriteSatIds.splice(idx, 1);
    } else {
        favoriteSatIds.push(satId);
    }
    localStorage.setItem(STORAGE_FAV_SAT_KEY, JSON.stringify(favoriteSatIds));
    displaySatellites();
}

function otworzFormularzSatelity() {
    document.getElementById('sat-name-input').value = "";
    document.getElementById('sat-lon-input').value = "";
    document.getElementById('custom-sat-form').style.display = "block";
    document.getElementById('btn-toggle-sat-form').style.display = "none";
    document.getElementById('sat-name-input').focus();
}

function zamknijFormularzSatelity() {
    document.getElementById('custom-sat-form').style.display = "none";
    document.getElementById('btn-toggle-sat-form').style.display = "inline-block";
}

function formatujPozycjeOrbitalna(lon) {
    const absVal = Math.abs(lon);
    const kierunek = lon >= 0 ? '°E' : '°W';
    return `${absVal}${kierunek}`;
}

function zapiszNowegoSatelite() {
    const name = document.getElementById('sat-name-input').value.trim();
    const lonRaw = document.getElementById('sat-lon-input').value.trim().replace(',', '.');
    const lon = parseFloat(lonRaw);

    if (!name) {
        alert("Podaj nazwę satelity!");
        return;
    }
    if (!Number.isFinite(lon) || lon < -180 || lon > 180) {
        alert("Podaj poprawną długość orbitalną (od -180 do 180).");
        return;
    }

    const newSat = {
        id: "custom-sat-" + Date.now(),
        name,
        lon,
        lat: 0.0
    };

    customSatellites.push(newSat);
    localStorage.setItem(STORAGE_CUSTOM_SAT_KEY, JSON.stringify(customSatellites));

    if (!favoriteSatIds.includes(newSat.id)) {
        favoriteSatIds.push(newSat.id);
        localStorage.setItem(STORAGE_FAV_SAT_KEY, JSON.stringify(favoriteSatIds));
    }

    zamknijFormularzSatelity();
    displaySatellites();
}

function zbudujKarteSatelity(sat) {
    const isFav = favoriteSatIds.includes(sat.id);
    const isActive = selectedSatId === sat.id;
    const az = userCoords ? `${calculateAzimuth(userCoords[0], userCoords[1], sat.lon)}°` : "—";
    const el = userCoords ? `${calculateElevation(userCoords[0], userCoords[1], sat.lon)}°` : "—";
    const posLabel = formatujPozycjeOrbitalna(sat.lon);

    const card = document.createElement('div');
    card.className = `sat-card ${isActive ? 'active' : ''}`;
    card.innerHTML = `
        <div class="sat-left">
            <button type="button"
                    class="btn-fav-star ${isFav ? 'is-fav' : ''}"
                    title="${isFav ? 'Usuń z ulubionych' : 'Dodaj do ulubionych'}">${isFav ? '★' : '☆'}</button>
            <div class="sat-info">
                <span class="sat-name">${escapeHTML(sat.name)}</span>
                <span class="sat-pos">Pozycja: ${escapeHTML(posLabel)}</span>
                ${satKraje[sat.id] ? `<span class="sat-pos">📺 ${satKraje[sat.id]}</span>` : ''}
                <span class="sat-angles">Azymut: ${az} | Elewacja: ${el}${parseInt(el, 10) < 0 ? ' ⚠️ pod horyzontem' : ''}</span>
            </div>
        </div>
        <button type="button" class="btn-line">${isActive ? 'WYBRANY' : 'WYBIERZ'}</button>
    `;

    const starBtn = card.querySelector('.btn-fav-star');
    if (starBtn) {
        starBtn.addEventListener('click', event => przelaczUlubionySat(sat.id, event));
    }

    const lineBtn = card.querySelector('.btn-line');
    if (lineBtn) {
        lineBtn.addEventListener('click', () => wybierzSatelite(sat.id));
    }

    return card;
}

function displaySatellites() {
    const favContainer = document.getElementById('favorite-sat-list');
    const otherContainer = document.getElementById('other-sat-list');
    const otherCountEl = document.getElementById('other-sat-count');
    if (!favContainer || !otherContainer) return;

    const all = getAllSatellites();
    const favorites = all.filter(s => favoriteSatIds.includes(s.id));
    const filterQ = (document.getElementById('otherSatFilterInput')?.value || '').trim().toLowerCase();

    const others = all.filter(s => {
        if (favoriteSatIds.includes(s.id)) return false;
        if (!filterQ) return true;
        return (
            s.name.toLowerCase().includes(filterQ) ||
            (satKraje[s.id] || '').toLowerCase().includes(filterQ) ||
            formatujPozycjeOrbitalna(s.lon).toLowerCase().includes(filterQ)
        );
    });

    if (otherCountEl) {
        otherCountEl.innerText = String(all.filter(s => !favoriteSatIds.includes(s.id)).length);
    }

    favContainer.innerHTML = "";
    if (favorites.length === 0) {
        favContainer.innerHTML = `<div class="gps-placeholder">Brak ulubionych satelitów. Kliknij ☆ przy wybranej pozycji lub dodaj własną.</div>`;
    } else {
        favorites.forEach(sat => favContainer.appendChild(zbudujKarteSatelity(sat)));
    }

    otherContainer.innerHTML = "";
    if (others.length === 0) {
        otherContainer.innerHTML = `<div class="gps-placeholder" style="padding: 12px;">Brak pasujących satelitów.</div>`;
    } else {
        others.forEach(sat => otherContainer.appendChild(zbudujKarteSatelity(sat)));
    }
}

function wybierzSatelite(satId) {
    const sat = getAllSatellites().find(s => s.id === satId);
    if (!sat) return;

    if (selectedSatId === satId) {
        if (currentLine && map) {
            map.removeLayer(currentLine);
            currentLine = null;
        }
        selectedSatId = null;
        displaySatellites();
        if (satViewMode === 'radar') renderSatRadar();
        return;
    }

    if (!userCoords) {
        alert("Brak pozycji GPS — włącz lokalizację, aby wyznaczyć azymut i elewację satelity.");
        return;
    }

    selectedSatId = satId;
    if (satViewMode === 'radar') renderSatRadar();
    displaySatellites();

    const az = calculateAzimuth(userCoords[0], userCoords[1], sat.lon);
    const el = calculateElevation(userCoords[0], userCoords[1], sat.lon);
    rysujLinieKierunku(sat, az, el, true);
}

function rysujLinieKierunku(sat, az, el, wycentruj = true) {
    if (!userCoords || !map) return;

    const byloOtwarte = !wycentruj && currentLine && currentLine.isPopupOpen();
    if (currentLine) {
        map.removeLayer(currentLine);
        currentLine = null;
    }

    const R = 6371;
    const lat1 = userCoords[0] * Math.PI / 180;
    const lon1 = userCoords[1] * Math.PI / 180;
    const brng = az * Math.PI / 180;

    const dR = 5.0 / R;
    const lat2 = Math.asin(Math.sin(lat1) * Math.cos(dR) + Math.cos(lat1) * Math.sin(dR) * Math.cos(brng));
    const lon2 = lon1 + Math.atan2(Math.sin(brng) * Math.sin(dR) * Math.cos(lat1), Math.cos(dR) - Math.sin(lat1) * Math.sin(lat2));

    const endPoint = [lat2 * 180 / Math.PI, lon2 * 180 / Math.PI];

    currentLine = L.polyline([userCoords, endPoint], {
        color: '#00c853',
        weight: 5,
        dashArray: '8, 8'
    }).addTo(map);

    currentLine.bindPopup(`<b>${escapeHTML(sat.name)}</b><br>Azymut: <b>${az}°</b> · Elewacja: <b>${el}°</b>`, { autoPan: false });
    if (byloOtwarte) currentLine.openPopup();
    if (wycentruj) {
        wycentrujMape();
    }
}

function calculateAzimuth(lat, lon, satLon) {
    const phi = lat * Math.PI / 180;
    const dLon = (satLon - lon) * Math.PI / 180;

    // Kąt azymutu liczymy od północy (0°) zgodnie z ruchem wskazówek zegara:
    // dla satelity na orbicie równikowej (lat_sat = 0):
    const y = Math.sin(dLon);
    const x = -Math.sin(phi) * Math.cos(dLon);
    const azRad = Math.atan2(y, x);

    return Math.round(((azRad * 180 / Math.PI) + 360) % 360);
}

function calculateElevation(lat, lon, satLon) {
    const phi = lat * Math.PI / 180;
    const dL = (lon - satLon) * Math.PI / 180;
    const R = 6371;
    const r = 42164;
    const num = Math.cos(phi) * Math.cos(dL) - (R / r);
    const den = Math.sqrt(1 - Math.pow(Math.cos(phi) * Math.cos(dL), 2));
    const el = Math.atan2(num, den);
    return Math.round(el * 180 / Math.PI);
}

function toggleFullscreen() {
    const mapElement = document.getElementById('map');
    if (!document.fullscreenElement) {
        if (mapElement.requestFullscreen) mapElement.requestFullscreen();
        else if (mapElement.webkitRequestFullscreen) mapElement.webkitRequestFullscreen();
    } else {
        if (document.exitFullscreen) document.exitFullscreen();
        else if (document.webkitExitFullscreen) document.webkitExitFullscreen();
    }
}

/* --- WŁASNE NOTATKI SAT --- */
function renderujCustomAccs() {
    const list = document.getElementById('custom-accordions-list');
    if (!list) return;
    list.innerHTML = "";

    customAccs.forEach((item, index) => {
        list.innerHTML += `
            <div class="accordion">
                <div class="acc-header custom-note" onclick="toggleAcc(this)">
                    <span>📝 ${escapeHTML(item.tytul)}</span>
                    <span>+</span>
                </div>
                <div class="acc-content">
                    <div class="custom-note-body">${escapeHTML(item.tresc)}</div>
                    <div class="custom-note-actions">
                        <button type="button" style="background:#f39c12; color:white;" onclick="edytujCustomAcc(${index})">✏️ Edytuj</button>
                        <button type="button" style="background:#e74c3c; color:white;" onclick="usunCustomAcc(${index})">🗑️ Usuń</button>
                    </div>
                </div>
            </div>
        `;
    });
}

function otworzFormularzAcc() {
    document.getElementById('edit-acc-index').value = "-1";
    document.getElementById('form-acc-title').innerText = "Nowa notatka";
    document.getElementById('acc-title-input').value = "";
    document.getElementById('acc-body-input').value = "";
    document.getElementById('custom-acc-form').style.display = "block";
    document.getElementById('btn-show-form').style.display = "none";
    document.getElementById('acc-title-input').focus();
}

function zamknijFormularzAcc() {
    document.getElementById('custom-acc-form').style.display = "none";
    document.getElementById('btn-show-form').style.display = "block";
}

function zapiszCustomAcc() {
    const idx = parseInt(document.getElementById('edit-acc-index').value, 10);
    const tytul = document.getElementById('acc-title-input').value.trim();
    const tresc = document.getElementById('acc-body-input').value.trim();

    if (!tytul) {
        alert("Podaj tytuł notatki!");
        return;
    }

    if (idx === -1) {
        customAccs.push({ tytul, tresc });
    } else {
        customAccs[idx] = { tytul, tresc };
    }

    localStorage.setItem(STORAGE_KEY, JSON.stringify(customAccs));
    renderujCustomAccs();
    zamknijFormularzAcc();
}

function edytujCustomAcc(index) {
    const item = customAccs[index];
    if (!item) return;
    document.getElementById('edit-acc-index').value = index;
    document.getElementById('form-acc-title').innerText = "Edytuj notatkę";
    document.getElementById('acc-title-input').value = item.tytul;
    document.getElementById('acc-body-input').value = item.tresc;
    document.getElementById('custom-acc-form').style.display = "block";
    document.getElementById('btn-show-form').style.display = "none";
    document.getElementById('custom-acc-form').scrollIntoView({ behavior: 'smooth' });
}

function usunCustomAcc(index) {
    if (!customAccs[index]) return;
    if (confirm(`Usunąć notatkę „${customAccs[index].tytul}”?`)) {
        customAccs.splice(index, 1);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(customAccs));
        renderujCustomAccs();
    }
}

function escapeHTML(str) {
    return String(str).replace(/[&<>'"]/g, tag => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;'
    }[tag]));
}

window.addEventListener("resize", () => {
    if (map) map.invalidateSize();
});

document.addEventListener("fullscreenchange", () => {
    setTimeout(() => { if (map) map.invalidateSize(); }, 200);
});
document.addEventListener("webkitfullscreenchange", () => {
    setTimeout(() => { if (map) map.invalidateSize(); }, 200);
});

let satViewMode = 'map';

function setSatViewMode(mode) {
    satViewMode = mode === 'radar' ? 'radar' : 'map';

    const mapWrap = document.getElementById('sat-map-view-container');
    const radarWrap = document.getElementById('sat-radar-view-container');
    const btnMap = document.getElementById('btn-sat-mode-map');
    const btnRadar = document.getElementById('btn-sat-mode-radar');

    if (btnMap) btnMap.classList.toggle('active', satViewMode === 'map');
    if (btnRadar) btnRadar.classList.toggle('active', satViewMode === 'radar');

    if (mapWrap) mapWrap.style.display = satViewMode === 'map' ? 'block' : 'none';
    if (radarWrap) radarWrap.style.display = satViewMode === 'radar' ? 'block' : 'none';

    if (satViewMode === 'map' && map) {
        setTimeout(() => { map.invalidateSize(); wycentrujMape(); }, 120);
    } else if (satViewMode === 'radar') {
        renderSatRadar();
    }
}

function renderSatRadar() {
    const canvas = document.getElementById('satRadarCanvas');
    const infoBar = document.getElementById('sat-radar-info-bar');
    if (!canvas) return;

    const dpr = window.devicePixelRatio || 1;
    const cssWidth = canvas.clientWidth || 360;
    const cssHeight = canvas.clientHeight || 290;
    if (canvas.width !== Math.round(cssWidth * dpr) || canvas.height !== Math.round(cssHeight * dpr)) {
        canvas.width = Math.round(cssWidth * dpr);
        canvas.height = Math.round(cssHeight * dpr);
    }

    const ctx = canvas.getContext('2d');
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, cssWidth, cssHeight);

    const cx = cssWidth / 2;
    const cy = cssHeight / 2;
    const radius = Math.min(cx, cy) - 28;
    const rotRad = (-currentHeading * Math.PI) / 180;

    // Zewnętrzny okrąg i podziałka kierunków co 30°
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, radius * 0.6, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rotRad);

    for (let deg = 0; deg < 360; deg += 30) {
        const rad = ((deg - 90) * Math.PI) / 180;
        const inner = deg % 90 === 0 ? radius - 8 : radius - 4;
        ctx.beginPath();
        ctx.moveTo(Math.cos(rad) * inner, Math.sin(rad) * inner);
        ctx.lineTo(Math.cos(rad) * radius, Math.sin(rad) * radius);
        ctx.strokeStyle = deg % 90 === 0 ? 'rgba(148, 163, 184, 0.55)' : 'rgba(148, 163, 184, 0.25)';
        ctx.lineWidth = deg % 90 === 0 ? 1.5 : 1;
        ctx.stroke();
    }

    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('N', 0, -radius - 10);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '10px sans-serif';
    ctx.fillText('S', 0, radius + 14);
    ctx.fillText('E', radius + 10, 4);
    ctx.fillText('W', -radius - 11, 4);

    // Pozycje satelitów na obwodzie/pierścieniu według azymutu
    if (userCoords) {
        const all = getAllSatellites();
        all.forEach(sat => {
            const az = calculateAzimuth(userCoords[0], userCoords[1], sat.lon);
            const isSelected = sat.id === selectedSatId;
            const isFav = favoriteSatIds.includes(sat.id);
            const r = isSelected ? radius * 0.85 : radius * 0.72;
            const angleRad = ((az - 90) * Math.PI) / 180;
            const px = Math.cos(angleRad) * r;
            const py = Math.sin(angleRad) * r;

            if (isSelected) {
                ctx.beginPath();
                ctx.moveTo(0, 0);
                ctx.lineTo(px, py);
                ctx.strokeStyle = '#00e676';
                ctx.lineWidth = 2.5;
                ctx.stroke();
            }

            ctx.beginPath();
            ctx.arc(px, py, isSelected ? 6.5 : 4.5, 0, Math.PI * 2);
            ctx.fillStyle = isSelected ? '#00e676' : (isFav ? '#f59e0b' : '#94a3b8');
            ctx.fill();
            ctx.strokeStyle = '#0b192c';
            ctx.lineWidth = 1.5;
            ctx.stroke();

            if (isSelected || isFav) {
                ctx.fillStyle = isSelected ? '#86efac' : '#e2e8f0';
                ctx.font = isSelected ? 'bold 11px sans-serif' : '10px sans-serif';
                ctx.fillText(`${sat.name.split(' ')[0]} ${az}°`, px, py - 9);
            }
        });
    }

    ctx.restore();

    // Wskaźnik przodu telefonu (zawsze w górę)
    ctx.beginPath();
    ctx.moveTo(cx, cy - 12);
    ctx.lineTo(cx - 6, cy + 4);
    ctx.lineTo(cx + 6, cy + 4);
    ctx.closePath();
    ctx.fillStyle = '#4ade80';
    ctx.fill();

    ctx.restore();

    if (infoBar) {
        const headingDeg = Math.round(currentHeading);
        if (!userCoords) {
            infoBar.innerHTML = `Kierunek telefonu: <b>${headingDeg}°</b> · Brak pozycji GPS (włącz lokalizację, aby wyznaczyć azymut i elewację).`;
        } else if (selectedSatId) {
            const sat = getAllSatellites().find(s => s.id === selectedSatId);
            if (sat) {
                const az = calculateAzimuth(userCoords[0], userCoords[1], sat.lon);
                const el = calculateElevation(userCoords[0], userCoords[1], sat.lon);
                const diff = ((az - headingDeg + 540) % 360) - 180;
                const hint = Math.abs(diff) <= 6
                    ? '✅ Kierunek zgodny z satelitą!'
                    : (diff > 0 ? `Obróć w prawo o ${Math.round(diff)}°` : `Obróć w lewo o ${Math.round(Math.abs(diff))}°`);
                infoBar.innerHTML = `<b>${escapeHTML(sat.name)}</b>: azymut <b>${az}°</b> · elewacja <b>${el}°</b> | Telefon: <b>${headingDeg}°</b> (${hint})`;
            }
        } else {
            infoBar.innerHTML = `Kierunek telefonu: <b>${headingDeg}°</b> · Kliknij <b>WYBIERZ</b> przy satelicie, aby zobaczyć azymut i elewację.`;
        }
    }
}
function pobierzKursZdarzenia(e) {
    if (!e) return null;

    // iOS Safari / WebKit – zwraca bezpośrednio azymut względem północy (0..360, zgodnie z ruchem wskazówek zegara)
    if (typeof e.webkitCompassHeading === 'number' && !Number.isNaN(e.webkitCompassHeading) && e.webkitCompassHeading >= 0) {
        return e.webkitCompassHeading % 360;
    }

    if (typeof e.alpha !== 'number' || Number.isNaN(e.alpha)) {
        return null;
    }

    // Standard W3C: alpha rośnie przeciwnie do ruchu wskazówek zegara od północy
    // Jeśli e.absolute === false i nie ma webkitCompassHeading, na części urządzeń alpha jest względne
    return (360 - e.alpha + 360) % 360;
}