let wizyty = JSON.parse(localStorage.getItem('ksiegowosc_wizyty')) || [];

let aktRok;
let aktMiesiac;
let wybranaData = "";
let trybPelnyKalendarz = false;
let rozwinietyWizytaIndex = null;
let podswietlonyWizytaIndex = null;

const nazwyMiesiecy = [
    "Styczeń", "Luty", "Marzec", "Kwiecień", "Maj", "Czerwiec",
    "Lipiec", "Sierpień", "Wrzesień", "Październik", "Listopad", "Grudzień"
];

function bezpiecznyTekstKalendarza(str) {
    if (typeof escapeNoteHTML === 'function') {
        return escapeNoteHTML(str);
    }
    return String(str ?? '').replace(/[&<>'"]/g, tag => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;'
    }[tag]));
}

async function bezpiecznyZapisKalendarzaSyncthing() {
    if (typeof zapiszDoSyncthing !== 'function') return;
    try {
        await zapiszDoSyncthing();
    } catch (err) {
        console.error("Błąd synchronizacji wizyt z Syncthing:", err);
    }
}

// --- IMPORT PLIKÓW ICS ---
function triggerICSImport() {
    const input = document.getElementById('ics-file-input');
    if (input) input.click();
}

function rozwinZawijaneLinieICS(tekst) {
    return String(tekst ?? '')
        .replace(/\r\n/g, '\n')
        .replace(/\r/g, '\n')
        .replace(/\n[ \t]/g, '');
}

function odkodujTekstICS(tekst) {
    return String(tekst ?? '')
        .replace(/\\n/gi, '\n')
        .replace(/\\,/g, ',')
        .replace(/\\;/g, ';')
        .replace(/\\\\/g, '\\')
        .trim();
}

function parsujDateIGodzineICS(surowaWartosc, parametry = '') {
    const czysta = String(surowaWartosc ?? '').trim();
    if (!czysta) return null;

    const czyDateOnly = /VALUE=DATE\b/i.test(parametry) || /^\d{8}$/.test(czysta);
    const dopasowanie = czysta.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/i);
    if (!dopasowanie) return null;

    const rok = dopasowanie[1];
    const miesiac = dopasowanie[2];
    const dzien = dopasowanie[3];

    if (czyDateOnly || !dopasowanie[4]) {
        return {
            data: `${rok}-${miesiac}-${dzien}`,
            calyDzien: true,
            godzina: ""
        };
    }

    const godz = parseInt(dopasowanie[4], 10);
    const min = parseInt(dopasowanie[5], 10);
    const sek = parseInt(dopasowanie[6] || '0', 10);
    const czyUTC = Boolean(dopasowanie[7]);

    if (czyUTC) {
        const dUtc = new Date(Date.UTC(
            parseInt(rok, 10),
            parseInt(miesiac, 10) - 1,
            parseInt(dzien, 10),
            godz,
            min,
            sek
        ));
        const y = dUtc.getFullYear();
        const m = String(dUtc.getMonth() + 1).padStart(2, '0');
        const day = String(dUtc.getDate()).padStart(2, '0');
        const h = String(dUtc.getHours()).padStart(2, '0');
        const mm = String(dUtc.getMinutes()).padStart(2, '0');
        return {
            data: `${y}-${m}-${day}`,
            calyDzien: false,
            godzina: `${h}:${mm}`
        };
    }

    return {
        data: `${rok}-${miesiac}-${dzien}`,
        calyDzien: false,
        godzina: `${String(godz).padStart(2, '0')}:${String(min).padStart(2, '0')}`
    };
}

function wyciagnijTelefonZNapisu(tekst) {
    const dopasowanie = String(tekst ?? '').match(/(?:\+?\d[\d\s\-()]{6,}\d)/);
    return dopasowanie ? dopasowanie[0].trim() : "";
}

function parsujPlikICS(zawartoscICS) {
    const rozwiniety = rozwinZawijaneLinieICS(zawartoscICS);
    const linie = rozwiniety.split('\n');

    const zaimportowane = [];
    let wZdarzeniu = false;
    let wAlarmie = false;
    let biezace = null;

    for (const linia of linie) {
        const trimmed = linia.trim();
        if (!trimmed) continue;

        if (/^BEGIN:VEVENT$/i.test(trimmed)) {
            wZdarzeniu = true;
            wAlarmie = false;
            biezace = {
                dtstartRaw: "",
                dtstartParams: "",
                summary: "",
                location: "",
                description: ""
            };
            continue;
        }

        if (/^BEGIN:VALARM$/i.test(trimmed)) {
            if (wZdarzeniu) wAlarmie = true;
            continue;
        }

        if (/^END:VALARM$/i.test(trimmed)) {
            wAlarmie = false;
            continue;
        }

        if (/^END:VEVENT$/i.test(trimmed)) {
            if (wZdarzeniu && biezace) {
                const czas = parsujDateIGodzineICS(biezace.dtstartRaw, biezace.dtstartParams);
                if (czas && czas.data) {
                    const summary = odkodujTekstICS(biezace.summary);
                    const location = odkodujTekstICS(biezace.location);
                    const description = odkodujTekstICS(biezace.description);

                    const adres = location || summary;
                    const wykrytyTelefon = wyciagnijTelefonZNapisu(description);

                    const czesciOpisu = [];
                    if (summary && summary.toLowerCase() !== adres.toLowerCase()) {
                        czesciOpisu.push(summary);
                    }
                    if (description && description !== wykrytyTelefon) {
                        czesciOpisu.push(description);
                    }

                    zaimportowane.push({
                        typ: 'sluzbowy',
                        data: czas.data,
                        calyDzien: czas.calyDzien,
                        godzina: czas.godzina,
                        klient: wykrytyTelefon || "Brak numeru",
                        adres: adres,
                        opis: czesciOpisu.join('\n')
                    });
                }
            }
            wZdarzeniu = false;
            wAlarmie = false;
            biezace = null;
            continue;
        }

        if (!wZdarzeniu || wAlarmie || !biezace) continue;

        const dwukropekIdx = linia.indexOf(':');
        if (dwukropekIdx === -1) continue;

        const lewaStrona = linia.slice(0, dwukropekIdx);
        const wartosc = linia.slice(dwukropekIdx + 1);
        const czesciLewa = lewaStrona.split(';');
        const nazwaWlasciwosci = czesciLewa[0].trim().toUpperCase();
        const parametry = czesciLewa.slice(1).join(';');

        if (nazwaWlasciwosci === 'DTSTART') {
            biezace.dtstartRaw = wartosc;
            biezace.dtstartParams = parametry;
        } else if (nazwaWlasciwosci === 'SUMMARY') {
            biezace.summary = wartosc;
        } else if (nazwaWlasciwosci === 'LOCATION') {
            biezace.location = wartosc;
        } else if (nazwaWlasciwosci === 'DESCRIPTION') {
            biezace.description = wartosc;
        }
    }

    return zaimportowane;
}

async function importujZPlikuICS(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;

    try {
        const tekst = await file.text();
        if (!/BEGIN:VCALENDAR/i.test(tekst) && !/BEGIN:VEVENT/i.test(tekst)) {
            alert("Wybrany plik nie wygląda na poprawny kalendarz ICS.");
            event.target.value = "";
            return;
        }

        const kandydaci = parsujPlikICS(tekst);
        if (kandydaci.length === 0) {
            alert("W pliku ICS nie znaleziono żadnych wizyt (VEVENT) z poprawną datą.");
            event.target.value = "";
            return;
        }

        const istniejaceKlucze = new Set(
            wizyty.map(w => `${w.data}|${w.godzina || ''}|${w.calyDzien ? '1' : '0'}|${(w.adres || '').trim().toLowerCase()}|${(w.klient || '').trim().toLowerCase()}`)
        );

        let dodano = 0;
        let pominietoDuplikaty = 0;

        for (const nowa of kandydaci) {
            const klucz = `${nowa.data}|${nowa.godzina || ''}|${nowa.calyDzien ? '1' : '0'}|${(nowa.adres || '').trim().toLowerCase()}|${(nowa.klient || '').trim().toLowerCase()}`;
            if (istniejaceKlucze.has(klucz)) {
                pominietoDuplikaty++;
                continue;
            }
            istniejaceKlucze.add(klucz);
            wizyty.push(nowa);
            dodano++;
        }

        if (dodano > 0) {
            wizyty.sort((a, b) => (a.data + (a.godzina || "00:00")).localeCompare(b.data + (b.godzina || "00:00")));
            localStorage.setItem('ksiegowosc_wizyty', JSON.stringify(wizyty));

            const pierwszaNowa = kandydaci[0];
            if (pierwszaNowa && pierwszaNowa.data) {
                wybranaData = pierwszaNowa.data;
                const czesci = pierwszaNowa.data.split('-');
                if (czesci.length === 3) {
                    aktRok = parseInt(czesci[0], 10);
                    aktMiesiac = parseInt(czesci[1], 10) - 1;
                }
            }

            rozwinietyWizytaIndex = null;
            podswietlonyWizytaIndex = null;
            generujKalendarz();
            renderujWizytyDnia({ przewinDoTeraz: true });
            await bezpiecznyZapisKalendarzaSyncthing();
        }

        const infoDuplikaty = pominietoDuplikaty > 0 ? `\nPominięto duplikatów: ${pominietoDuplikaty}` : "";
        alert(`📥 Zaimportowano wizyt: ${dodano}${infoDuplikaty}`);
    } catch (err) {
        alert("Błąd podczas importu pliku ICS: " + err.message);
    }

    event.target.value = "";
}

// --- SIATKA KALENDARZA ---
function toggleKalendarzTryb() {
    trybPelnyKalendarz = !trybPelnyKalendarz;
    const btn = document.getElementById('btn-toggle-cal');
    const btnPrev = document.getElementById('cal-btn-prev');
    const btnNext = document.getElementById('cal-btn-next');

    if (trybPelnyKalendarz) {
        btn.innerText = "▲ Zwiń do 2 tygodni";
        btnPrev.style.display = "block";
        btnNext.style.display = "block";
    } else {
        btn.innerText = "▼ Rozwiń pełny miesiąc";
        btnPrev.style.display = "none";
        btnNext.style.display = "none";
    }
    generujKalendarz();
}

function zmienMiesiac(kierunek) {
    if (!trybPelnyKalendarz) return;
    aktMiesiac += kierunek;
    if (aktMiesiac > 11) { aktMiesiac = 0; aktRok++; }
    if (aktMiesiac < 0) { aktMiesiac = 11; aktRok--; }
    generujKalendarz();
}

function renderujeKomorkeKalendarza(dataFmt, dzienNum, dObj) {
    const dzisiajStr = pobierzDzisiejszaDateStr();
    const wizytyDnia = wizyty.filter(w => w.data === dataFmt);

    let klasy = "cal-cell";
    if (dataFmt === wybranaData) klasy += " selected";
    if (dataFmt === dzisiajStr) klasy += " today";

    const maAllDaySluzbowy = wizytyDnia.some(w => w.calyDzien && (w.typ !== 'prywatny'));
    const maAllDayPrywatny = wizytyDnia.some(w => w.calyDzien && (w.typ === 'prywatny'));

    if (maAllDaySluzbowy && maAllDayPrywatny) {
        klasy += " allday-both";
    } else if (maAllDaySluzbowy) {
        klasy += " allday-sluzbowy";
    } else if (maAllDayPrywatny) {
        klasy += " allday-prywatny";
    }

    const wizytyGodzinowe = wizytyDnia.filter(w => !w.calyDzien);
    let kropkiHTML = "";

    if (wizytyGodzinowe.length > 0) {
        const ileKropek = Math.min(wizytyGodzinowe.length, 4);
        kropkiHTML = `<div class="dots-container">`;
        for (let k = 0; k < ileKropek; k++) {
            const isPriv = wizytyGodzinowe[k].typ === 'prywatny';
            kropkiHTML += `<div class="dot ${isPriv ? 'private' : ''}"></div>`;
        }
        kropkiHTML += `</div>`;
    }

    return `
        <div class="${klasy}" onclick="wybierzDzien('${dataFmt}')">
            <span style="font-weight: 600; ${wizytyGodzinowe.length > 0 ? 'margin-bottom: 4px;' : ''}">${dzienNum}</span>
            ${kropkiHTML}
        </div>
    `;
}

function generujKalendarz() {
    const grid = document.getElementById('calendar-grid');
    const title = document.getElementById('cal-month-title');
    grid.innerHTML = "";

    title.innerText = `${nazwyMiesiecy[aktMiesiac]} ${aktRok}`;

    const dniTygodnia = ["Pn", "Wt", "Śr", "Cz", "Pt", "So", "Nd"];
    dniTygodnia.forEach(d => {
        grid.innerHTML += `<div class="cal-day-name">${d}</div>`;
    });

    const dzisiaj = new Date();

    if (!trybPelnyKalendarz) {
        let startOfWeek = new Date(dzisiaj);
        let day = startOfWeek.getDay() - 1;
        if (day === -1) day = 6;
        startOfWeek.setDate(startOfWeek.getDate() - day);

        for (let i = 0; i < 14; i++) {
            let dObj = new Date(startOfWeek);
            dObj.setDate(dObj.getDate() + i);

            const mStr = String(dObj.getMonth() + 1).padStart(2, '0');
            const dStr = String(dObj.getDate()).padStart(2, '0');
            const dataFmt = `${dObj.getFullYear()}-${mStr}-${dStr}`;

            grid.innerHTML += renderujeKomorkeKalendarza(dataFmt, dObj.getDate(), dObj);
        }
    } else {
        const pierwszyDzenMiesiaca = new Date(aktRok, aktMiesiac, 1);
        const ostatniDzienMiesiaca = new Date(aktRok, aktMiesiac + 1, 0);

        let startDay = pierwszyDzenMiesiaca.getDay() - 1;
        if (startDay === -1) startDay = 6;

        const liczbaDni = ostatniDzienMiesiaca.getDate();

        for (let i = 0; i < startDay; i++) {
            grid.innerHTML += `<div class="cal-cell empty"></div>`;
        }

        for (let d = 1; d <= liczbaDni; d++) {
            const mStr = String(aktMiesiac + 1).padStart(2, '0');
            const dStr = String(d).padStart(2, '0');
            const dataFmt = `${aktRok}-${mStr}-${dStr}`;
            const dObj = new Date(aktRok, aktMiesiac, d);

            grid.innerHTML += renderujeKomorkeKalendarza(dataFmt, d, dObj);
        }
    }
}

function wybierzDzien(dataStr) {
    wybranaData = dataStr;
    const czesci = String(dataStr || '').split('-');
    if (czesci.length === 3) {
        aktRok = parseInt(czesci[0], 10);
        aktMiesiac = parseInt(czesci[1], 10) - 1;
    }
    rozwinietyWizytaIndex = null;
    podswietlonyWizytaIndex = null;
    generujKalendarz();
    renderujWizytyDnia({ przewinDoTeraz: true });
}

function przesunDzienKalendarza(deltaDni) {
    const bazowa = wybranaData || pobierzDzisiejszaDateStr();
    const czesci = bazowa.split('-').map(Number);
    if (czesci.length !== 3 || czesci.some(Number.isNaN)) return;

    const d = new Date(czesci[0], czesci[1] - 1, czesci[2]);
    d.setDate(d.getDate() + deltaDni);

    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    wybierzDzien(`${y}-${m}-${day}`);
}

function przejdzDoDzisiaj() {
    const dzisiajStr = pobierzDzisiejszaDateStr();
    wybierzDzien(dzisiajStr);
}

function inicjalizujGestyKalendarza() {
    const kartaDnia = document.querySelector('#widok-kalendarza .day-schedule-card');
    if (!kartaDnia) return;

    let startX = 0;
    let startY = 0;

    kartaDnia.addEventListener('touchstart', e => {
        if (e.touches.length !== 1) return;
        startX = e.changedTouches[0].screenX;
        startY = e.changedTouches[0].screenY;
    }, { passive: true });

    kartaDnia.addEventListener('touchend', e => {
        if (aktualnyEkran !== 'kalendarz') return;
        if (e.changedTouches.length !== 1) return;

        const lightbox = document.getElementById('note-photo-lightbox');
        if (lightbox && lightbox.classList.contains('active')) return;

        const deltaX = e.changedTouches[0].screenX - startX;
        const deltaY = e.changedTouches[0].screenY - startY;

        if (Math.abs(deltaX) < 65 || Math.abs(deltaX) <= Math.abs(deltaY) * 1.2) {
            return;
        }

        if (deltaX < 0) {
            przesunDzienKalendarza(1);
        } else {
            przesunDzienKalendarza(-1);
        }
    }, { passive: true });
}

// --- WIDOK DNIA ---
function godzinaNaMinuty(godzStr) {
    if (!godzStr || typeof godzStr !== 'string') return null;
    const match = godzStr.trim().match(/^(\d{1,2}):(\d{2})$/);
    if (!match) return null;
    const h = parseInt(match[1], 10);
    const m = parseInt(match[2], 10);
    if (h < 0 || h > 23 || m < 0 || m > 59) return null;
    return h * 60 + m;
}

function minutyNaKluczSlotu30(minuty) {
    const slotStart = Math.floor(minuty / 30) * 30;
    const h = String(Math.floor(slotStart / 60)).padStart(2, '0');
    const m = String(slotStart % 60).padStart(2, '0');
    return `${h}:${m}`;
}

function przelaczDymekWizyty(globalIndex, event) {
    if (event) event.stopPropagation();
    rozwinietyWizytaIndex = (rozwinietyWizytaIndex === globalIndex) ? null : globalIndex;
    renderujWizytyDnia({ przewinDoTeraz: false });
}

function zbudujKafelekWizyty(w, globalIndex, pokazGodzine = true) {
    const isPriv = w.typ === 'prywatny';
    const isOpen = rozwinietyWizytaIndex === globalIndex;
    const isHighlighted = podswietlonyWizytaIndex === globalIndex;
    const adresTekst = w.adres ? bezpiecznyTekstKalendarza(w.adres) : 'Brak adresu';
    const godzTekst = w.calyDzien ? 'Cały dzień' : bezpiecznyTekstKalendarza(w.godzina || '');
    const opisPodglad = (w.opis || '').trim()
        ? `<div class="visit-chip-desc">${bezpiecznyTekstKalendarza(w.opis.trim())}</div>`
        : '';

    return `
        <div id="wizyta-kafelek-${globalIndex}"
             class="visit-chip ${isPriv ? 'prywatny' : ''} ${w.calyDzien ? 'calydzien-chip' : ''} ${isOpen ? 'is-open' : ''} ${isHighlighted ? 'is-highlighted' : ''}"
             onclick="przelaczDymekWizyty(${globalIndex}, event)">
            ${pokazGodzine && godzTekst ? `<div class="visit-chip-head">🕒 ${godzTekst}</div>` : ''}
            <div class="visit-chip-address">${adresTekst}</div>
            ${opisPodglad}
        </div>
    `;
}

function zbudujDymekSzczegolow(w, globalIndex) {
    const isPriv = w.typ === 'prywatny';
    const czasInfo = w.calyDzien ? '📅 Cały dzień' : `🕒 ${bezpiecznyTekstKalendarza(w.godzina || '')}`;
    const klientSafe = bezpiecznyTekstKalendarza(w.klient || 'Brak numeru');
    const telHref = encodeURIComponent((w.klient || '').trim());

    const adresHTML = w.adres
        ? `<div class="visit-address-row">📍 <a href="geo:0,0?q=${encodeURIComponent(w.adres)}" style="color: #2980b9; text-decoration: underline; font-weight: 500;" onclick="event.stopPropagation()">${bezpiecznyTekstKalendarza(w.adres)}</a></div>`
        : '';

    const opisHTML = w.opis
        ? `<div class="visit-desc-row">${bezpiecznyTekstKalendarza(w.opis)}</div>`
        : '';

    return `
        <div class="visit-popover-card ${isPriv ? 'prywatny' : ''}" onclick="event.stopPropagation()">
            <div class="visit-popover-header">
                <strong style="font-size: 1rem; color: ${isPriv ? '#2980b9' : '#d35400'};">${czasInfo}</strong>
                <button type="button" class="visit-popover-close" onclick="przelaczDymekWizyty(${globalIndex}, event)">✕</button>
            </div>

            <div class="visit-phone-row">
                📞 <a href="tel:${telHref}" style="color: #2980b9; text-decoration: underline;" onclick="event.stopPropagation()">${klientSafe}</a>
            </div>

            ${adresHTML}
            ${opisHTML}

            <div class="visit-dropdown-menu">
                <button style="background-color: #f39c12; color: white;" onclick="edytujWizyte(${globalIndex})">✏️ Edytuj wizytę</button>
                <button style="background-color: #16a085; color: white;" onclick="kopiujWizyte(${globalIndex})">📋 Kopiuj wizytę</button>
                <button style="background-color: #8e44ad; color: white;" onclick="przeniesDoDziennikaZwizyty(${globalIndex})">📋 Przenieś do Dziennika</button>
                <button style="background-color: #e74c3c; color: white;" onclick="usunWizyte(${globalIndex})">🗑️ Usuń wizytę</button>
            </div>
        </div>
    `;
}

function renderujWizytyDnia(opcje = {}) {
    const { przewinDoTeraz = false, docelowyWizytaIndex = null } = opcje;

    const stickyCalodniowe = document.getElementById('wizyty-calodniowe-sticky');
    const kontener = document.getElementById('lista-wizyt-dnia');
    const tytulDnia = document.getElementById('selected-day-title');
    const btnToday = document.getElementById('btn-go-today');

    stickyCalodniowe.innerHTML = "";
    kontener.innerHTML = "";

    tytulDnia.innerHTML = `<span style="font-size: 1.15rem; color: #e67e22;">${bezpiecznyTekstKalendarza(wybranaData)}</span>`;

    const wizytyDnia = wizyty.filter(w => w.data === wybranaData);
    wizytyDnia.sort((a, b) => (a.godzina || "").localeCompare(b.godzina || ""));

    if (rozwinietyWizytaIndex !== null && !wizyty[rozwinietyWizytaIndex]) {
        rozwinietyWizytaIndex = null;
    }

    const calodniowe = [];
    const wczesniejsze = [];
    const glowneSloty = new Map();
    const pozniejsze = [];

    const startMin = 7 * 60;
    const koniecMin = 19 * 60;
    const kluczeGlowne = [];
    for (let m = startMin; m <= koniecMin; m += 30) {
        const klucz = minutyNaKluczSlotu30(m);
        kluczeGlowne.push(klucz);
        glowneSloty.set(klucz, []);
    }

    wizytyDnia.forEach(w => {
        const globalIndex = wizyty.indexOf(w);
        if (w.calyDzien) {
            calodniowe.push({ w, globalIndex });
            return;
        }

        const minuty = godzinaNaMinuty(w.godzina);
        if (minuty === null) {
            wczesniejsze.push({ w, globalIndex });
            return;
        }

        if (minuty < startMin) {
            wczesniejsze.push({ w, globalIndex });
        } else if (minuty > koniecMin) {
            pozniejsze.push({ w, globalIndex });
        } else {
            const kluczSlotu = minutyNaKluczSlotu30(minuty);
            glowneSloty.get(kluczSlotu).push({ w, globalIndex });
        }
    });

    const terazObj = new Date();
    const dzisiajStr = pobierzDzisiejszaDateStr();
    const jestDzis = wybranaData === dzisiajStr;
    if (btnToday) {
        btnToday.style.display = jestDzis ? 'none' : '';
    }

    const terazMinuty = terazObj.getHours() * 60 + terazObj.getMinutes();
    const aktywnySlotTeraz = (jestDzis && terazMinuty >= startMin && terazMinuty <= koniecMin)
        ? minutyNaKluczSlotu30(terazMinuty)
        : null;

    if (calodniowe.length > 0) {
        let stickyHTML = `<div class="allday-label">📅 Cały dzień</div>`;
        calodniowe.forEach(({ w, globalIndex }) => {
            stickyHTML += zbudujKafelekWizyty(w, globalIndex, false);
            if (rozwinietyWizytaIndex === globalIndex) {
                stickyHTML += zbudujDymekSzczegolow(w, globalIndex);
            }
        });
        stickyCalodniowe.innerHTML = stickyHTML;
    }

    let html = "";
    if (wczesniejsze.length > 0) {
        html += `<div class="extra-band"><div class="extra-band-title">⏫ Przed 07:00</div><div class="extra-band-row">`;
        wczesniejsze.forEach(({ w, globalIndex }) => {
            html += zbudujKafelekWizyty(w, globalIndex, true);
        });
        html += `</div>`;
        wczesniejsze.forEach(({ w, globalIndex }) => {
            if (rozwinietyWizytaIndex === globalIndex) {
                html += zbudujDymekSzczegolow(w, globalIndex);
            }
        });
        html += `</div>`;
    }

    kluczeGlowne.forEach(klucz => {
        const isHour = klucz.endsWith(":00");
        const listaWSlot = glowneSloty.get(klucz) || [];
        const slotStartMin = godzinaNaMinuty(klucz);

        let liniaTerazHTML = "";
        if (aktywnySlotTeraz === klucz && slotStartMin !== null) {
            const przesuniecieProcent = Math.max(0, Math.min(100, ((terazMinuty - slotStartMin) / 30) * 100));
            liniaTerazHTML = `<div id="linia-teraz" class="now-indicator-line" style="top: ${przesuniecieProcent}%;"></div>`;
        }

        const kafelkiHTML = listaWSlot.length > 0
            ? listaWSlot.map(({ w, globalIndex }) => zbudujKafelekWizyty(w, globalIndex, true)).join('')
            : `<div class="slot-empty-hint"></div>`;

        html += `
            <div id="slot-${klucz.replace(':', '-')}" class="slot-row ${isHour ? 'is-hour' : ''}">
                ${liniaTerazHTML}
                <div class="slot-time-col" onclick="otworzFormularzWizytyDlaGodziny('${klucz}')">${isHour ? klucz : ''}</div>
                <div class="slot-events-col" onclick="otworzFormularzWizytyDlaGodziny('${klucz}')">${kafelkiHTML}</div>
            </div>
        `;

        listaWSlot.forEach(({ w, globalIndex }) => {
            if (rozwinietyWizytaIndex === globalIndex) {
                html += zbudujDymekSzczegolow(w, globalIndex);
            }
        });
    });

    if (pozniejsze.length > 0) {
        html += `<div class="extra-band extra-band-bottom"><div class="extra-band-title">⏬ Po 19:00</div><div class="extra-band-row">`;
        pozniejsze.forEach(({ w, globalIndex }) => {
            html += zbudujKafelekWizyty(w, globalIndex, true);
        });
        html += `</div>`;
        pozniejsze.forEach(({ w, globalIndex }) => {
            if (rozwinietyWizytaIndex === globalIndex) {
                html += zbudujDymekSzczegolow(w, globalIndex);
            }
        });
        html += `</div>`;
    }

    kontener.innerHTML = html;

    requestAnimationFrame(() => {
        if (docelowyWizytaIndex !== null) {
            const kafelek = document.getElementById(`wizyta-kafelek-${docelowyWizytaIndex}`);
            if (kafelek) {
                kafelek.scrollIntoView({ behavior: 'smooth', block: 'center' });
                return;
            }
        }

        if (przewinDoTeraz && jestDzis) {
            const liniaTeraz = document.getElementById('linia-teraz');
            if (liniaTeraz) {
                liniaTeraz.scrollIntoView({ behavior: 'smooth', block: 'center' });
            } else if (terazMinuty > koniecMin) {
                kontener.scrollTop = kontener.scrollHeight;
            } else {
                kontener.scrollTop = 0;
            }
        }
    });
}

function uruchomOdswiezanieWskaznikaTeraz() {
    setInterval(() => {
        if (aktualnyEkran === 'kalendarz' && wybranaData === pobierzDzisiejszaDateStr() && rozwinietyWizytaIndex === null) {
            renderujWizytyDnia({ przewinDoTeraz: false });
        }
    }, 60000);
}

// --- FORMULARZ I AKCJE WIZYTY ---
function przeniesDoDziennikaZwizyty(index) {
    const w = wizyty[index];
    if (!w) return;

    zmienZakladka('dziennik');

    const opisEl = document.getElementById('opis');
    if (opisEl) {
        opisEl.innerHTML = "";
    }

    document.getElementById('edit-index').value = "-1";
    document.getElementById('form-title').innerText = "Nowy wpis (z wizyty)";

    document.getElementById('data').value = w.data || wybranaData;
    document.getElementById('adres').value = w.adres || "";
    document.getElementById('przychod').value = "0,00";
    document.getElementById('koszt').value = "0,00";

    pokazWidok('widok-formularza');
}

function kopiujWizyte(index) {
    const w = wizyty[index];
    if (!w) return;

    document.getElementById('edit-visit-index').value = "-1";
    document.getElementById('visit-form-title').innerText = "Kopiuj wizytę";

    document.getElementById('visit-type').value = w.typ || 'sluzbowy';
    document.getElementById('visit-all-day').checked = w.calyDzien || false;
    document.getElementById('container-godzina').style.display = w.calyDzien ? 'none' : 'block';
    document.getElementById('visit-time').value = w.godzina || "10:00";
    document.getElementById('visit-client').value = w.klient || "";
    document.getElementById('visit-address').value = w.adres || "";
    document.getElementById('visit-desc').value = w.opis || "";
    document.getElementById('visit-date').value = wybranaData || pobierzDzisiejszaDateStr();

    pokazWidok('widok-formularza-wizyty');
}

function toggleCałyDzień() {
    const chk = document.getElementById('visit-all-day').checked;
    const container = document.getElementById('container-godzina');
    container.style.display = chk ? 'none' : 'block';
}

function otworzFormularzWizytyDlaGodziny(godzinaStr = "10:00") {
    document.getElementById('edit-visit-index').value = "-1";
    document.getElementById('visit-form-title').innerText = "Nowa wizyta";
    document.getElementById('visit-type').value = "sluzbowy";
    document.getElementById('visit-client').value = "";
    document.getElementById('visit-address').value = "";
    document.getElementById('visit-desc').value = "";
    document.getElementById('visit-time').value = godzinaStr || "10:00";
    document.getElementById('visit-all-day').checked = false;
    document.getElementById('container-godzina').style.display = 'block';
    document.getElementById('visit-date').value = wybranaData || pobierzDzisiejszaDateStr();

    pokazWidok('widok-formularza-wizyty');
}

function otworzFormularzWizytyDlaWybranegoDnia() {
    otworzFormularzWizytyDlaGodziny("10:00");
}

function zamknijFormularzWizyty() {
    pokazWidok('widok-kalendarza');
}

async function zapiszWizyte() {
    const editIndex = parseInt(document.getElementById('edit-visit-index').value, 10);
    const calyDzien = document.getElementById('visit-all-day').checked;

    const wizyta = {
        typ: document.getElementById('visit-type').value,
        data: document.getElementById('visit-date').value,
        calyDzien: calyDzien,
        godzina: calyDzien ? "" : document.getElementById('visit-time').value,
        klient: document.getElementById('visit-client').value.trim() || "Brak numeru",
        adres: document.getElementById('visit-address').value.trim(),
        opis: document.getElementById('visit-desc').value.trim()
    };

    if (!wizyta.data) {
        alert("Podaj datę wizyty!");
        return;
    }

    if (editIndex === -1) {
        wizyty.push(wizyta);
    } else {
        wizyty[editIndex] = wizyta;
    }

    wizyty.sort((a, b) => (a.data + (a.godzina || "00:00")).localeCompare(b.data + (b.godzina || "00:00")));
    localStorage.setItem('ksiegowosc_wizyty', JSON.stringify(wizyty));

    wybranaData = wizyta.data;
    const czesciDaty = wybranaData.split('-');
    if (czesciDaty.length === 3) {
        aktRok = parseInt(czesciDaty[0], 10);
        aktMiesiac = parseInt(czesciDaty[1], 10) - 1;
    }
    rozwinietyWizytaIndex = null;
    podswietlonyWizytaIndex = null;

    generujKalendarz();
    renderujWizytyDnia({ przewinDoTeraz: true });
    pokazWidok('widok-kalendarza');
    await bezpiecznyZapisKalendarzaSyncthing();
}

function edytujWizyte(index) {
    const w = wizyty[index];
    if (!w) return;

    document.getElementById('visit-type').value = w.typ || 'sluzbowy';
    document.getElementById('visit-date').value = w.data;
    document.getElementById('visit-all-day').checked = w.calyDzien || false;
    document.getElementById('container-godzina').style.display = w.calyDzien ? 'none' : 'block';
    document.getElementById('visit-time').value = w.godzina || "";
    document.getElementById('visit-client').value = w.klient;
    document.getElementById('visit-address').value = w.adres || "";
    document.getElementById('visit-desc').value = w.opis || "";
    document.getElementById('edit-visit-index').value = index;

    document.getElementById('visit-form-title').innerText = "Edycja wizyty";
    pokazWidok('widok-formularza-wizyty');
}

async function usunWizyte(index) {
    if (!confirm("Czy na pewno chcesz usunąć tę wizytę?")) return;

    wizyty.splice(index, 1);
    rozwinietyWizytaIndex = null;
    podswietlonyWizytaIndex = null;
    localStorage.setItem('ksiegowosc_wizyty', JSON.stringify(wizyty));
    generujKalendarz();
    renderujWizytyDnia({ przewinDoTeraz: false });
    await bezpiecznyZapisKalendarzaSyncthing();
}