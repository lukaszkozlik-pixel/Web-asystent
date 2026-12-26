const NOTATKI_DB_NAME = 'WebAsystentNotatkiDB';
const NOTATKI_DB_VERSION = 1;
const STORE_NOTATKI = 'notatki';
const STORE_NOTATKI_ZDJECIA = 'zdjecia';

let notatki = JSON.parse(localStorage.getItem('ksiegowosc_notatki')) || [];
let podswietlonaNotatkaId = null;

let notatkiDB = null;
let roboczeZdjeciaFormularza = [];
let aktywneZdjeciaLightbox = [];
let indeksZdjeciaLightbox = 0;

function bezpiecznyTekstNotatki(str) {
    if (typeof escapeNoteHTML === 'function') {
        return escapeNoteHTML(str);
    }
    return String(str ?? '').replace(/[&<>'"]/g, tag => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;'
    }[tag]));
}

async function bezpiecznyZapisSyncthing() {
    if (typeof zapiszDoSyncthing !== 'function') return;
    try {
        await zapiszDoSyncthing();
    } catch (err) {
        console.error("Błąd synchronizacji notatek z Syncthing:", err);
    }
}

function zapiszLustroNotatek(lista) {
    try {
        localStorage.setItem('ksiegowosc_notatki', JSON.stringify(
            lista.map(({ id, data, tytul, tresc }) => ({ id, data, tytul, tresc }))));
    } catch (err) {
        console.warn("Brak miejsca na kopię notatek w localStorage:", err);
    }
}

// --- INDEXEDDB ---
function initNotatkiDB() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(NOTATKI_DB_NAME, NOTATKI_DB_VERSION);

        request.onupgradeneeded = (event) => {
            const db = event.target.result;
            if (!db.objectStoreNames.contains(STORE_NOTATKI)) {
                db.createObjectStore(STORE_NOTATKI, { keyPath: 'id' });
            }
            if (!db.objectStoreNames.contains(STORE_NOTATKI_ZDJECIA)) {
                const store = db.createObjectStore(STORE_NOTATKI_ZDJECIA, { keyPath: 'id', autoIncrement: true });
                store.createIndex('noteId', 'noteId', { unique: false });
            }
        };

        request.onsuccess = (event) => {
            notatkiDB = event.target.result;
            resolve(notatkiDB);
        };

        request.onerror = () => reject(request.error);
    });
}

function dbOperacja(storeName, mode, fn) {
    return new Promise((resolve, reject) => {
        const tx = notatkiDB.transaction(storeName, mode);
        const store = tx.objectStore(storeName);
        const req = fn(store);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
    });
}

function zapiszKolejnoscNotatekWJednejTransakcji(lista) {
    return new Promise((resolve, reject) => {
        const tx = notatkiDB.transaction(STORE_NOTATKI, 'readwrite');
        const store = tx.objectStore(STORE_NOTATKI);

        lista.forEach((n, i) => {
            n.kolejnosc = i;
            store.put({
                id: n.id,
                kolejnosc: i,
                data: n.data,
                tytul: n.tytul,
                tresc: n.tresc
            });
        });

        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
    });
}

async function pobierzWszystkieZdjeciaZDB() {
    if (!notatkiDB) return [];
    return dbOperacja(STORE_NOTATKI_ZDJECIA, 'readonly', store => store.getAll());
}

function pobierzZdjeciaNotatkiZDB(noteId) {
    return new Promise((resolve, reject) => {
        const tx = notatkiDB.transaction(STORE_NOTATKI_ZDJECIA, 'readonly');
        const index = tx.objectStore(STORE_NOTATKI_ZDJECIA).index('noteId');
        const req = index.getAll(noteId);
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => reject(req.error);
    });
}

async function zaladujNotatkiZIndexedDB() {
    let zBazy = await dbOperacja(STORE_NOTATKI, 'readonly', store => store.getAll());

    if (zBazy.length === 0) {
        const stareNotatki = JSON.parse(localStorage.getItem('ksiegowosc_notatki')) || [];
        if (stareNotatki.length > 0) {
            const bazaCzasu = Date.now();
            const doZapisu = stareNotatki.map((sn, i) => ({
                id: sn.id || (bazaCzasu + i),
                kolejnosc: i,
                data: sn.data || pobierzDzisiejszaDateStr(),
                tytul: sn.tytul || 'Bez tytułu',
                tresc: sn.tresc || ''
            }));
            await zapiszKolejnoscNotatekWJednejTransakcji(doZapisu);
            zBazy = await dbOperacja(STORE_NOTATKI, 'readonly', store => store.getAll());
        }
    }

    const wszystkieZdjecia = await pobierzWszystkieZdjeciaZDB();
    const licznikZdjec = new Map();
    wszystkieZdjecia.forEach(z => {
        licznikZdjec.set(z.noteId, (licznikZdjec.get(z.noteId) || 0) + 1);
    });

    zBazy.sort((a, b) => (a.kolejnosc ?? 0) - (b.kolejnosc ?? 0));
    notatki = zBazy.map(n => ({
        ...n,
        liczbaZdjec: licznikZdjec.get(n.id) || 0
    }));
}

async function przywrocNotatkiIZdjeciaDoDB(listaNotatek, listaZdjec) {
    const mapaId = new Map();
    const bazaCzasu = Date.now();
    const przygotowaneNotatki = [];

    for (let i = 0; i < listaNotatek.length; i++) {
        const n = listaNotatek[i];
        const stareId = n.id;
        const noweId = stareId != null ? stareId : (bazaCzasu + i);
        if (stareId != null) mapaId.set(stareId, noweId);

        przygotowaneNotatki.push({
            id: noweId,
            kolejnosc: i,
            data: n.data || pobierzDzisiejszaDateStr(),
            tytul: n.tytul || 'Bez tytułu',
            tresc: n.tresc || ''
        });
    }

    // Najpierw dekodujemy zdjęcia – uszkodzony plik nie skasuje obecnych danych
    const zdjecia = [];
    for (const z of listaZdjec) {
        const noteId = mapaId.has(z.noteId) ? mapaId.get(z.noteId) : z.noteId;
        if (noteId == null || !z.dataBase64) continue;
        const blob = base64NaBlob(z.dataBase64, z.type || 'image/jpeg');
        zdjecia.push({ noteId, name: z.name || 'zdjecie.jpg', type: z.type || blob.type, size: blob.size, blob });
    }

    // Czyszczenie i zapis w jednej transakcji: wszystko albo nic
    await new Promise((resolve, reject) => {
        const tx = notatkiDB.transaction([STORE_NOTATKI, STORE_NOTATKI_ZDJECIA], 'readwrite');
        const sn = tx.objectStore(STORE_NOTATKI);
        const sz = tx.objectStore(STORE_NOTATKI_ZDJECIA);
        tx.oncomplete = () => resolve();
        tx.onabort = () => reject(tx.error);
        sn.clear();
        sz.clear();
        przygotowaneNotatki.forEach(n => sn.put(n));
        zdjecia.forEach(z => sz.add(z));
    });

    zapiszLustroNotatek(przygotowaneNotatki);
}

// --- FORMULARZ I LISTA NOTATEK ---
function otworzFormularzNotatki() {
    roboczeZdjeciaFormularza = [];
    document.getElementById('edit-note-index').value = "-1";
    document.getElementById('note-form-title').innerText = "Nowa notatka";
    document.getElementById('note-title').value = "";
    document.getElementById('note-content').value = "";
    document.getElementById('note-photos-input').value = "";
    renderujRoboczeZdjeciaFormularza();
    pokazWidok('widok-formularza-notatki');
}

function zamknijFormularzNotatki() {
    roboczeZdjeciaFormularza = [];
    renderujRoboczeZdjeciaFormularza();
    pokazWidok('widok-notatek');
}

function dodajZdjeciaDoFormularza(event) {
    const pliki = Array.from(event.target.files || []);
    for (const plik of pliki) {
        if (!plik.type.startsWith('image/')) continue;
        roboczeZdjeciaFormularza.push({
            name: plik.name || 'zdjecie.jpg',
            type: plik.type || 'image/jpeg',
            size: plik.size,
            blob: plik.slice(0, plik.size, plik.type),
            istniejeWDB: false
        });
    }
    event.target.value = "";
    renderujRoboczeZdjeciaFormularza();
}

function renderujRoboczeZdjeciaFormularza() {
    const kontener = document.getElementById('note-pending-photos');
    if (!kontener) return;

    if (roboczeZdjeciaFormularza.length === 0) {
        kontener.innerHTML = "";
        return;
    }

    kontener.innerHTML = roboczeZdjeciaFormularza.map((z, idx) => {
        const rozmiarMB = (z.size / (1024 * 1024)).toFixed(2);
        return `
            <div class="note-pending-item">
                <span style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">
                    🖼️ ${bezpiecznyTekstNotatki(z.name)} <small style="color:#64748b;">(${rozmiarMB} MB)</small>
                </span>
                <button type="button" class="note-pending-remove" onclick="usunRoboczeZdjecie(${idx})">✕</button>
            </div>
        `;
    }).join('');
}

function usunRoboczeZdjecie(index) {
    roboczeZdjeciaFormularza.splice(index, 1);
    renderujRoboczeZdjeciaFormularza();
}

let trwaZapisNotatki = false;

async function zapiszNotatke() {
    if (trwaZapisNotatki) return; // podwójne kliknięcie tworzyło duplikaty
    trwaZapisNotatki = true;
    try {
        await zapiszNotatkeDoBazy();
    } catch (err) {
        alert("Nie udało się zapisać notatki: " + (err?.message || err));
    } finally {
        trwaZapisNotatki = false;
    }
}

async function zapiszNotatkeDoBazy() {
    const editIndex = parseInt(document.getElementById('edit-note-index').value, 10);
    const tytul = document.getElementById('note-title').value.trim();
    const tresc = document.getElementById('note-content').value.trim();

    if (!tresc && !tytul && roboczeZdjeciaFormularza.length === 0) {
        alert("Notatka nie może być pusta!");
        return;
    }

    let noteId;
    if (editIndex === -1) {
        noteId = Date.now();
        const nowaNotatka = {
            id: noteId,
            kolejnosc: 0,
            data: pobierzDzisiejszaDateStr(),
            tytul: tytul || "Bez tytułu",
            tresc: tresc
        };
        notatki.unshift(nowaNotatka);
    } else {
        const edytowana = notatki[editIndex];
        noteId = edytowana.id || Date.now();
        notatki[editIndex] = {
            ...edytowana,
            id: noteId,
            data: edytowana.data || pobierzDzisiejszaDateStr(),
            tytul: tytul || "Bez tytułu",
            tresc: tresc
        };
    }

    await zapiszKolejnoscNotatekWJednejTransakcji(notatki);

    const obecneWDB = await pobierzZdjeciaNotatkiZDB(noteId);
    const zachowaneId = new Set(
        roboczeZdjeciaFormularza.filter(z => z.istniejeWDB && z.id != null).map(z => z.id)
    );

    for (const stare of obecneWDB) {
        if (!zachowaneId.has(stare.id)) {
            await dbOperacja(STORE_NOTATKI_ZDJECIA, 'readwrite', store => store.delete(stare.id));
        }
    }

    for (const nowe of roboczeZdjeciaFormularza) {
        if (!nowe.istniejeWDB && nowe.blob) {
            await dbOperacja(STORE_NOTATKI_ZDJECIA, 'readwrite', store => store.add({
                noteId: noteId,
                name: nowe.name,
                type: nowe.type,
                size: nowe.blob.size,
                blob: nowe.blob
            }));
        }
    }

    await zaladujNotatkiZIndexedDB();
    zapiszLustroNotatek(notatki);

    roboczeZdjeciaFormularza = [];
    renderujNotatki();
    pokazWidok('widok-notatek');
    await bezpiecznyZapisSyncthing();
}

function renderujNotatki() {
    const kontener = document.getElementById('lista-notatek');
    kontener.innerHTML = "";
    if (notatki.length === 0) {
        kontener.innerHTML = "<p style='text-align:center; color: #777;'>Brak zapisanych notatek.</p>";
        return;
    }

    notatki.forEach((n, index) => {
        const isHighlighted = podswietlonaNotatkaId === n.id;
        const przyciskZdjec = (n.liczbaZdjec && n.liczbaZdjec > 0)
            ? `<button class="btn-note-photos" onclick="otworzZdjeciaNotatki(${n.id})">📷 Zdjęcia (${n.liczbaZdjec})</button>`
            : '';

        kontener.innerHTML += `
            <div id="notatka-karta-${n.id}" class="note-item ${isHighlighted ? 'is-highlighted' : ''}">
                <div class="note-info">
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
                        <strong style="font-size: 1.05rem; color: #2c3e50;">${bezpiecznyTekstNotatki(n.tytul)}</strong>
                        <small style="color: #888;">${bezpiecznyTekstNotatki(n.data)}</small>
                    </div>
                    <p style="margin: 4px 0 8px 0; white-space: pre-wrap; font-size: 0.95rem;">${formatujTrescNotatki(n.tresc)}</p>
                </div>
                <div class="event-actions" style="margin-top: 8px;">
                    ${przyciskZdjec}
                    <button class="btn-edit" onclick="kopiujNotatke(${index}, this)">📋 Kopiuj</button>
                    <button class="btn-edit" onclick="edytujNotatke(${index})">Edytuj</button>
                    <button class="btn-delete" onclick="usunNotatke(${index})">Usuń</button>
                </div>
            </div>
        `;
    });
}

async function edytujNotatke(index) {
    const n = notatki[index];
    document.getElementById('note-title').value = n.tytul;
    document.getElementById('note-content').value = n.tresc;
    document.getElementById('edit-note-index').value = index;
    document.getElementById('note-form-title').innerText = "Edycja notatki";
    document.getElementById('note-photos-input').value = "";

    const zdjecia = await pobierzZdjeciaNotatkiZDB(n.id);
    roboczeZdjeciaFormularza = zdjecia.map(z => ({
        id: z.id,
        name: z.name,
        type: z.type,
        size: z.blob ? z.blob.size : (z.size || 0),
        blob: z.blob,
        istniejeWDB: true
    }));

    renderujRoboczeZdjeciaFormularza();
    pokazWidok('widok-formularza-notatki');
}

async function usunNotatke(index) {
    if (!confirm("Czy na pewno chcesz usunąć tę notatkę wraz ze zdjęciami?")) return;

    const usuwana = notatki[index];
    if (usuwana && usuwana.id != null) {
        const zdjecia = await pobierzZdjeciaNotatkiZDB(usuwana.id);
        for (const z of zdjecia) {
            await dbOperacja(STORE_NOTATKI_ZDJECIA, 'readwrite', store => store.delete(z.id));
        }
        await dbOperacja(STORE_NOTATKI, 'readwrite', store => store.delete(usuwana.id));
    }

    notatki.splice(index, 1);
    zapiszLustroNotatek(notatki);

    renderujNotatki();
    await bezpiecznyZapisSyncthing();
}

// --- LIGHTBOX ZDJĘĆ ---
async function otworzZdjeciaNotatki(noteId) {
    const zdjecia = await pobierzZdjeciaNotatkiZDB(noteId);
    if (!zdjecia || zdjecia.length === 0) return;

    zwolnijUrlZdjecLightbox();
    aktywneZdjeciaLightbox = zdjecia.map(z => ({
        name: z.name || 'zdjecie.jpg',
        url: URL.createObjectURL(z.blob)
    }));
    indeksZdjeciaLightbox = 0;

    odswiezWidokLightbox();
    document.getElementById('note-photo-lightbox').classList.add('active');
}

function przelaczZdjecieLightbox(kierunek) {
    const nowyIndeks = indeksZdjeciaLightbox + kierunek;
    if (nowyIndeks < 0 || nowyIndeks >= aktywneZdjeciaLightbox.length) return;
    indeksZdjeciaLightbox = nowyIndeks;
    odswiezWidokLightbox();
}

function odswiezWidokLightbox() {
    const biezece = aktywneZdjeciaLightbox[indeksZdjeciaLightbox];
    if (!biezece) return;

    document.getElementById('lightbox-img').src = biezece.url;
    document.getElementById('lightbox-counter').innerText = `${indeksZdjeciaLightbox + 1} / ${aktywneZdjeciaLightbox.length}`;
    document.getElementById('lightbox-filename').innerText = biezece.name;
    document.getElementById('lightbox-prev').disabled = indeksZdjeciaLightbox <= 0;
    document.getElementById('lightbox-next').disabled = indeksZdjeciaLightbox >= aktywneZdjeciaLightbox.length - 1;
}

function zamknijPodgladZdjec() {
    document.getElementById('note-photo-lightbox').classList.remove('active');
    document.getElementById('lightbox-img').src = "";
    zwolnijUrlZdjecLightbox();
    aktywneZdjeciaLightbox = [];
}

function zwolnijUrlZdjecLightbox() {
    for (const item of aktywneZdjeciaLightbox) {
        if (item.url) URL.revokeObjectURL(item.url);
    }
}

function inicjalizujGestyLightboxu() {
    const stage = document.getElementById('lightbox-stage');
    if (!stage) return;

    let startX = null;
    stage.addEventListener('touchstart', e => {
        startX = e.touches.length === 1 ? e.touches[0].clientX : null;
    }, { passive: true });
    stage.addEventListener('touchend', e => {
        if (startX === null) return;
        const dx = e.changedTouches[0].clientX - startX;
        startX = null;
        if (Math.abs(dx) > 50) przelaczZdjecieLightbox(dx < 0 ? 1 : -1);
    });

    document.addEventListener('keydown', e => {
        const lb = document.getElementById('note-photo-lightbox');
        if (!lb || !lb.classList.contains('active')) return;
        if (e.key === 'Escape') zamknijPodgladZdjec();
        if (e.key === 'ArrowLeft') przelaczZdjecieLightbox(-1);
        if (e.key === 'ArrowRight') przelaczZdjecieLightbox(1);
    });
}
// Wyróżnienia na liście: „=== Nagłówek ===” w kolorze, pogrubione nazwy kanałów i „Uwagi:”.
// Sama treść notatki pozostaje zwykłym tekstem.
function formatujTrescNotatki(tresc) {
    const linie = String(tresc ?? '').split('\n');
    return linie.map((linia, i) => {
        const naglowek = linia.match(/^=== (.+) ===\s*$/);
        if (naglowek) {
            const kolor = naglowek[1] === 'DVB-T' ? '#1a73e8' : '#78106E';
            return `<span style="font-weight:bold;font-size:1.05rem;color:${kolor};border-bottom:2px solid ${kolor};">${bezpiecznyTekstNotatki(naglowek[1])}</span>`;
        }
        const tekst = bezpiecznyTekstNotatki(linia);
        if (/^  /.test(linie[i + 1] || '') && !/^ /.test(linia)) return `<strong>${tekst}</strong>`;
        return tekst.replace(/^Uwagi:/, '<strong>Uwagi:</strong>');
    }).join('\n');
}

// Kopiuje w dwóch postaciach: z formatowaniem (e-mail, Word, Dokumenty) i jako zwykły tekst (*nagłówki* dla WhatsAppa)
async function kopiujNotatke(index, przycisk) {
    const n = notatki[index];
    const zwykly = `${n.tytul} (${n.data})\n\n${String(n.tresc ?? '').replace(/^=== (.+) ===[ \t]*$/gm, '*$1*')}`;
    const html = `<div><b>${bezpiecznyTekstNotatki(n.tytul)}</b> (${bezpiecznyTekstNotatki(n.data)})<br><br>${formatujTrescNotatki(n.tresc).replace(/\n/g, '<br>')}</div>`;
    try {
        if (window.ClipboardItem && navigator.clipboard.write) {
            await navigator.clipboard.write([new ClipboardItem({
                'text/html': new Blob([html], { type: 'text/html' }),
                'text/plain': new Blob([zwykly], { type: 'text/plain' })
            })]);
        } else {
            await navigator.clipboard.writeText(zwykly);
        }
        przycisk.textContent = '✅ Skopiowano';
        setTimeout(() => { przycisk.textContent = '📋 Kopiuj'; }, 2000);
    } catch (err) {
        alert('Nie udało się skopiować: ' + err.message);
    }
}
