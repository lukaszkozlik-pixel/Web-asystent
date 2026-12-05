const metaVersionTag = document.querySelector('meta[name="version"]');
const APP_VERSION = metaVersionTag ? metaVersionTag.getAttribute('content') : "3.x.x";

const buildDateMeta = document.querySelector('meta[name="build-date"]');
const buildDate = buildDateMeta ? buildDateMeta.getAttribute('content') : "Nieznana";

const ekranyKolejnosc = ['narzedzia', 'kalendarz', 'dziennik', 'notatki', 'ustawienia'];
let aktualnyEkran = 'narzedzia';
let wyszukiwarkaOtwarta = false;
let syncthingDirHandle = null;

// --- WSPÓLNE NARZĘDZIA POMOCNICZE ---
function pobierzDzisiejszaDateStr() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
}

function blobNaBase64(blob) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
            const wynik = String(reader.result || '');
            const idx = wynik.indexOf(',');
            resolve(idx >= 0 ? wynik.slice(idx + 1) : wynik);
        };
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(blob);
    });
}

function base64NaBlob(base64, mimeType) {
    const raw = String(base64 || '');
    const commaIdx = raw.indexOf(',');
    const czystyBase64 = (commaIdx >= 0 ? raw.slice(commaIdx + 1) : raw).replace(/\s+/g, '');
    const znakowo = atob(czystyBase64);
    const bajty = new Uint8Array(znakowo.length);
    for (let i = 0; i < znakowo.length; i++) {
        bajty[i] = znakowo.charCodeAt(i);
    }
    return new Blob([bajty], { type: mimeType });
}

function escapeNoteHTML(str) {
    return String(str ?? '').replace(/[&<>'"]/g, tag => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;'
    }[tag]));
}

// --- NAWIGACJA, GESTY I DOMYŚLNY MODUŁ ---
function pokazWidok(idWidoku) {
    const docelowy = document.getElementById(idWidoku);
    if (!docelowy) return;

    if (idWidoku === 'widok-formularza') {
    const editIdx = document.getElementById('edit-index')?.value;
    const opisEl = document.getElementById('opis');
    if (editIdx === "-1" && opisEl) {
        opisEl.innerHTML = "";
    }
}

    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    docelowy.classList.add('active');

    const menu = document.getElementById('glowne-menu-zakladek');
    const formularze = ['widok-formularza-wizyty', 'widok-formularza', 'widok-formularza-notatki'];

    if (menu) {
        menu.style.display = formularze.includes(idWidoku) ? 'none' : 'flex';
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function zmienZakladka(ekran) {
    aktualnyEkran = ekran;
    ekranyKolejnosc.forEach(nazwa => {
        const btn = document.getElementById(`tab-${nazwa}`);
        if (btn) btn.classList.remove('active-tab');
    });

    const aktywnyBtn = document.getElementById(`tab-${ekran}`);
    if (aktywnyBtn) {
        aktywnyBtn.classList.add('active-tab');
        aktywnyBtn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }

    if (ekran === 'narzedzia') {
        pokazWidok('widok-narzedzia');
    } else if (ekran === 'kalendarz') {
        pokazWidok('widok-kalendarza');
        generujKalendarz();
        renderujWizytyDnia({ przewinDoTeraz: true });
    } else if (ekran === 'dziennik') {
        pokazWidok('widok-dziennika');
    } else if (ekran === 'notatki') {
        pokazWidok('widok-notatek');
    } else if (ekran === 'ustawienia') {
        if (typeof synchronizujPolaKolorow === 'function' && typeof pobierzZapisaneKolory === 'function') {
            synchronizujPolaKolorow(pobierzZapisaneKolory());
        }
        pokazWidok('widok-ustawien');
    }
}

function inicjalizujPrzytrzymanieZakladek() {
    const czasPrzytrzymania = 600;

    ekranyKolejnosc.forEach(ekran => {
        const btn = document.getElementById(`tab-${ekran}`);
        if (!btn) return;

        let timer = null;

        const startPress = () => {
            timer = setTimeout(() => {
                localStorage.setItem('web_asystent_domyslny_modul', ekran);
                if (navigator.vibrate) navigator.vibrate(70);
                const nazwaModulu = btn.innerText.replace(/[\u{1F000}-\u{1F6FF}]/gu, '').trim();
                alert(`⭐ Ustawiono domyślny moduł startowy:\n„${nazwaModulu}”`);
            }, czasPrzytrzymania);
        };

        const cancelPress = () => {
            if (timer) {
                clearTimeout(timer);
                timer = null;
            }
        };

        btn.addEventListener('touchstart', startPress, { passive: true });
        btn.addEventListener('touchend', cancelPress);
        btn.addEventListener('touchmove', cancelPress);
        btn.addEventListener('mousedown', startPress);
        btn.addEventListener('mouseup', cancelPress);
        btn.addEventListener('mouseleave', cancelPress);
    });
}


// --- WYSZUKIWARKA WIZYT I NOTATEK ---
function przelaczWyszukiwarke() {
    wyszukiwarkaOtwarta = !wyszukiwarkaOtwarta;
    const drawer = document.getElementById('day-search-drawer');
    const btn = document.getElementById('btn-toggle-search');
    const input = document.getElementById('global-search-input');

    if (drawer) drawer.style.display = wyszukiwarkaOtwarta ? 'block' : 'none';
    if (btn) btn.classList.toggle('active', wyszukiwarkaOtwarta);

    if (wyszukiwarkaOtwarta && input) {
        setTimeout(() => input.focus(), 30);
    } else if (!wyszukiwarkaOtwarta) {
        wyczyscWyszukiwanie();
    }
}

function wyczyscIZamknijWyszukiwarke() {
    wyszukiwarkaOtwarta = false;
    const drawer = document.getElementById('day-search-drawer');
    const btn = document.getElementById('btn-toggle-search');
    if (drawer) drawer.style.display = 'none';
    if (btn) btn.classList.remove('active');
    wyczyscWyszukiwanie();
}

function normalizujTekstSzukania(str) {
    return String(str ?? '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .trim();
}

function wykonajWyszukiwanie(frazaRaw) {
    const panel = document.getElementById('global-search-results');
    if (!panel) return;

    const fraza = normalizujTekstSzukania(frazaRaw);

    if (!fraza) {
        panel.style.display = 'none';
        panel.innerHTML = "";
        return;
    }

    const cyfryFraza = fraza.replace(/\D+/g, '');

    const dopasowaneWizyty = wizyty
        .map((w, index) => ({ w, index }))
        .filter(({ w }) => {
            const polaczony = normalizujTekstSzukania(
                `${w.data || ''} ${w.godzina || ''} ${w.klient || ''} ${w.adres || ''} ${w.opis || ''} ${w.calyDzien ? 'caly dzien' : ''}`
            );
            const telCyfry = String(w.klient || '').replace(/\D+/g, '');
            const trafienieTekstu = polaczony.includes(fraza);
            const trafienieTel = cyfryFraza.length >= 3 && telCyfry.includes(cyfryFraza);
            return trafienieTekstu || trafienieTel;
        })
        .slice(0, 8);

    const dopasowaneNotatki = notatki
        .map((n, index) => ({ n, index }))
        .filter(({ n }) => {
            const polaczony = normalizujTekstSzukania(
                `${n.data || ''} ${n.tytul || ''} ${n.tresc || ''}`
            );
            return polaczony.includes(fraza);
        })
        .slice(0, 8);

    panel.style.display = 'flex';

    if (dopasowaneWizyty.length === 0 && dopasowaneNotatki.length === 0) {
        panel.innerHTML = `<div class="search-empty">Brak wyników w wizytach i notatkach.</div>`;
        return;
    }

    let html = "";

    if (dopasowaneWizyty.length > 0) {
        html += `<div class="search-section-label">📅 Wizyty (${dopasowaneWizyty.length})</div>`;
        dopasowaneWizyty.forEach(({ w, index }) => {
            const czas = w.calyDzien ? 'Cały dzień' : (w.godzina || '--:--');
            const naglowek = `${escapeNoteHTML(w.data || '')} · ${escapeNoteHTML(czas)} · ${escapeNoteHTML(w.adres || 'Brak adresu')}`;
            const podtytul = [w.klient, w.opis].filter(Boolean).join(' · ');

            html += `
                <button type="button" class="search-result-item" onclick="przejdzDoWynikuWizyty(${index})">
                    <div class="search-result-title">${naglowek}</div>
                    ${podtytul ? `<div class="search-result-snippet">${escapeNoteHTML(podtytul)}</div>` : ''}
                </button>
            `;
        });
    }

    if (dopasowaneNotatki.length > 0) {
        html += `<div class="search-section-label">📝 Notatki (${dopasowaneNotatki.length})</div>`;
        dopasowaneNotatki.forEach(({ n }) => {
            const fotoBadge = n.liczbaZdjec > 0 ? ` · 📷 ${n.liczbaZdjec}` : '';
            html += `
                <button type="button" class="search-result-item note-hit" onclick="przejdzDoWynikuNotatki(${n.id})">
                    <div class="search-result-title">${escapeNoteHTML(n.tytul || 'Bez tytułu')}</div>
                    <div class="search-result-meta">${escapeNoteHTML(n.data || '')}${fotoBadge}</div>
                    ${n.tresc ? `<div class="search-result-snippet">${escapeNoteHTML(n.tresc)}</div>` : ''}
                </button>
            `;
        });
    }

    panel.innerHTML = html;
}

function wyczyscWyszukiwanie() {
    const input = document.getElementById('global-search-input');
    const panel = document.getElementById('global-search-results');
    if (input) input.value = "";
    if (panel) {
        panel.style.display = 'none';
        panel.innerHTML = "";
    }
    podswietlonyWizytaIndex = null;
    podswietlonaNotatkaId = null;
}

function przejdzDoWynikuWizyty(globalIndex) {
    const w = wizyty[globalIndex];
    if (!w) return;

    if (w.data) {
        wybranaData = w.data;
        const czesci = w.data.split('-');
        if (czesci.length === 3) {
            aktRok = parseInt(czesci[0], 10);
            aktMiesiac = parseInt(czesci[1], 10) - 1;
        }
    }

    rozwinietyWizytaIndex = globalIndex;
    podswietlonyWizytaIndex = globalIndex;

    zmienZakladka('kalendarz');
    generujKalendarz();
    renderujWizytyDnia({ przewinDoTeraz: false, docelowyWizytaIndex: globalIndex });
}

function przejdzDoWynikuNotatki(noteId) {
    podswietlonaNotatkaId = noteId;
    zmienZakladka('notatki');
    renderujNotatki();

    setTimeout(() => {
        const el = document.getElementById(`notatka-karta-${noteId}`);
        if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
    }, 80);
}

// --- KOPIA ZAPASOWA (JSON) I SYNCTHING ---
function toggleBackupMenu() {
    const panel = document.getElementById('backup-actions-container');
    if (panel) {
        panel.classList.toggle('open');
    }
}

async function zbudujPelnaBazeDoKopi() {
    const wszystkieZdjecia = await pobierzWszystkieZdjeciaZDB();
    const zserializowaneZdjecia = [];

    for (const z of wszystkieZdjecia) {
        const base64 = await blobNaBase64(z.blob);
        zserializowaneZdjecia.push({
            id: z.id,
            noteId: z.noteId,
            name: z.name,
            type: z.type,
            size: z.blob ? z.blob.size : (z.size || 0),
            dataBase64: base64
        });
    }

    return {
        wersja: APP_VERSION,
        dataUtworzenia: new Date().toISOString(),
        wizyty: wizyty,
        wpisy: wpisy,
        notatki: notatki,
        notatkiZdjecia: zserializowaneZdjecia,
        wlasneAccSat: JSON.parse(localStorage.getItem('wlasne_acc_sat')) || [],
        wlasneAccDvbt: JSON.parse(localStorage.getItem('wlasne_acc_dvbt')) || [],
        wlasneAccInternet: JSON.parse(localStorage.getItem('wlasne_acc_internet')) || [],
        wlasneAccMonitoring: JSON.parse(localStorage.getItem('wlasne_acc_monitoring')) || [],
        dvbtUlubioneTx: JSON.parse(localStorage.getItem('dvbt_ulubione_tx')) || [],
        dvbtWlasneTx: JSON.parse(localStorage.getItem('dvbt_wlasne_tx')) || [],
        satUlubione: JSON.parse(localStorage.getItem('sat_ulubione')) || [],
        satWlasne: JSON.parse(localStorage.getItem('sat_wlasne')) || []
    };
}

async function zapiszKopieBazy() {
    try {
        const pelnaBaza = await zbudujPelnaBazeDoKopi();
        const jsonBlob = new Blob([JSON.stringify(pelnaBaza, null, 2)], { type: 'application/json;charset=utf-8' });
        const url = URL.createObjectURL(jsonBlob);

        const downloadAnchor = document.createElement('a');
        downloadAnchor.href = url;
        const dzisiajPlik = pobierzDzisiejszaDateStr();
        downloadAnchor.download = `ksiegowy_backup_${dzisiajPlik}.json`;

        document.body.appendChild(downloadAnchor);
        downloadAnchor.click();
        downloadAnchor.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1500);

        await zapiszDoSyncthing();
    } catch (err) {
        alert("Błąd podczas tworzenia kopii zapasowej: " + err.message);
    }
}

function triggerRestore() {
    const input = document.getElementById('restore-file-input');
    if (input) input.click();
}

async function przywracajBaze(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;

    try {
        const tekst = await file.text();
        const zawartosc = JSON.parse(tekst);

        if (!zawartosc.wizyty || !zawartosc.wpisy || !zawartosc.notatki) {
            alert("Wybrany plik nie ma poprawnej struktury danych!");
            event.target.value = "";
            return;
        }

        const liczbaZdjec = Array.isArray(zawartosc.notatkiZdjecia) ? zawartosc.notatkiZdjecia.length : 0;

        if (confirm(`Czy na pewno chcesz przywrócić dane z pliku?\nZnaleziono:\n- Wizyt: ${zawartosc.wizyty.length}\n- Wpisów dziennika: ${zawartosc.wpisy.length}\n- Notatek: ${zawartosc.notatki.length}\n- Zdjęć w notatkach: ${liczbaZdjec}\n\nAktualne dane na urządzeniu zostaną nadpisane!`)) {
            wizyty = zawartosc.wizyty;
            wpisy = zawartosc.wpisy;

            localStorage.setItem('ksiegowosc_wizyty', JSON.stringify(wizyty));
            localStorage.setItem('ksiegowosc_wpisy', JSON.stringify(wpisy));

            const kluczeNarzedzi = [
                'wlasneAccSat',
                'wlasneAccDvbt',
                'wlasneAccInternet',
                'wlasneAccMonitoring',
                'dvbtUlubioneTx',
                'dvbtWlasneTx',
                'satUlubione',
                'satWlasne'
            ];
            const mapowanieKluczy = {
                wlasneAccSat: 'wlasne_acc_sat',
                wlasneAccDvbt: 'wlasne_acc_dvbt',
                wlasneAccInternet: 'wlasne_acc_internet',
                wlasneAccMonitoring: 'wlasne_acc_monitoring',
                dvbtUlubioneTx: 'dvbt_ulubione_tx',
                dvbtWlasneTx: 'dvbt_wlasne_tx',
                satUlubione: 'sat_ulubione',
                satWlasne: 'sat_wlasne'
            };

            kluczeNarzedzi.forEach(prop => {
                if (Array.isArray(zawartosc[prop])) {
                    localStorage.setItem(mapowanieKluczy[prop], JSON.stringify(zawartosc[prop]));
                }
            });

            await przywrocNotatkiIZdjeciaDoDB(zawartosc.notatki, zawartosc.notatkiZdjecia || []);
            await zaladujNotatkiZIndexedDB();

            generujKalendarz();
            renderujWizytyDnia({ przewinDoTeraz: true });
            renderujListe();
            renderujNotatki();

            alert("Dane oraz zdjęcia zostały pomyślnie przywrócone!");
        }
    } catch (err) {
        alert("Błąd podczas odczytu pliku JSON: " + err.message);
    }
    event.target.value = "";
}

async function podlaczFolderSyncthing() {
    if (!('showDirectoryPicker' in window)) {
        alert("Twoja przeglądarka nie wspiera bezpośredniego dostępu do folderów. Używaj Chrome na Androidzie.");
        return;
    }

    try {
        syncthingDirHandle = await window.showDirectoryPicker();
        alert("✅ Folder Syncthing został pomyślnie podłączony! Od teraz dane będą zapisywane tam automatycznie.");
        await zapiszDoSyncthing();
    } catch (err) {
        if (err.name !== 'AbortError') {
            console.error("Błąd wyboru folderu:", err);
            alert("Nie udało się uzyskać dostępu do folderu.");
        }
    }
}

async function zapiszDoSyncthing() {
    if (!syncthingDirHandle) return;

    try {
        const options = { mode: 'readwrite' };
        if ((await syncthingDirHandle.queryPermission(options)) !== 'granted') {
            if ((await syncthingDirHandle.requestPermission(options)) !== 'granted') {
                return;
            }
        }

        const pelnaBaza = await zbudujPelnaBazeDoKopi();
        pelnaBaza.ostatniaModyfikacja = new Date().toISOString();

        const fileHandle = await syncthingDirHandle.getFileHandle("web_asystent_dane.json", { create: true });
        const writable = await fileHandle.createWritable();
        await writable.write(JSON.stringify(pelnaBaza, null, 2));
        await writable.close();

        console.log("🔄 Zsynchronizowano automatycznie (wraz ze zdjęciami) z folderem Syncthing.");
    } catch (err) {
        console.error("Błąd zapisu do Syncthing:", err);
    }
}

// --- INICJALIZACJA STARTOWA I SERVICE WORKER ---
document.addEventListener("DOMContentLoaded", async () => {
    const versionEl = document.getElementById('app-version');
    if (versionEl) {
        versionEl.innerText = `v${APP_VERSION}`;
    }
    if (typeof inicjalizujUstawieniaKolorow === 'function') {
        inicjalizujUstawieniaKolorow();
    }

    const dzisiajStr = pobierzDzisiejszaDateStr();
    wybranaData = dzisiajStr;
    aktRok = new Date().getFullYear();
    aktMiesiac = new Date().getMonth();

    const domyslnyModul = localStorage.getItem('web_asystent_domyslny_modul') || 'narzedzia';
    zmienZakladka(domyslnyModul);

    await initNotatkiDB();
    await zaladujNotatkiZIndexedDB();

    generujKalendarz();
    renderujWizytyDnia({ przewinDoTeraz: true });
    renderujListe();
    renderujNotatki();
    if (typeof inicjalizujGestyKalendarza === 'function') {
        inicjalizujGestyKalendarza();
    }  
    inicjalizujPrzytrzymanieZakladek();
    uruchomOdswiezanieWskaznikaTeraz();
    if (typeof inicjalizujCzyszczenieZerowychKwot === 'function') {
    inicjalizujCzyszczenieZerowychKwot();
    }
    informacjeOApce();

    const inputTelefon = document.getElementById('visit-client');
    if (inputTelefon) {
        inputTelefon.addEventListener('focus', () => {
            if (inputTelefon.value === "Brak numeru") {
                inputTelefon.value = "";
            }
        });

        inputTelefon.addEventListener('blur', () => {
            if (inputTelefon.value.trim() === "") {
                inputTelefon.value = "Brak numeru";
            }
        });
    }
});

function informacjeOApce() {
    const versionEl = document.getElementById('app-version-info');
    const buildDateEl = document.getElementById('app-build-date');
    if (versionEl) {
        versionEl.innerText = APP_VERSION;
    }
    if (buildDateEl) {
        buildDateEl.innerText = buildDate;
    }
}

function pokazPowiadomienieONowejWersji(pokaz = true) {
    const badge = document.getElementById('update-notification');
    if (!badge) return;

    badge.style.display = pokaz ? 'inline' : 'none';
    badge.style.cursor = pokaz ? 'pointer' : 'default';

    if (pokaz && !badge.dataset.boundClick) {
        badge.dataset.boundClick = '1';
        badge.addEventListener('click', () => {
            zmienZakladka('ustawienia');
            if (typeof zwrocUwageNaPrzyciskAktualizacji === 'function') {
                setTimeout(() => zwrocUwageNaPrzyciskAktualizacji(), 120);
            }
        });
    }
}


if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js')
            .then(reg => console.log('Service Worker zarejestrowany:', reg.scope))
            .catch(err => console.log('Błąd SW:', err));
    });
}

