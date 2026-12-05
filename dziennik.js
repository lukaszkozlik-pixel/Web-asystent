let wpisy = JSON.parse(localStorage.getItem('ksiegowosc_wpisy')) || [];

function otworzFormularzWpisu() {
    
    document.getElementById('edit-index').value = "-1";
    document.getElementById('form-title').innerText = "Nowy wpis";
    document.getElementById('adres').value = "";
    document.getElementById('przychod').value = "0,00";
    document.getElementById('koszt').value = "0,00";
    wyczyscEdytorOpisu();
    document.getElementById('data').valueAsDate = new Date();
    pokazWidok('widok-formularza');
}

function wyczyscEdytorOpisu() {
    const opisEl = document.getElementById('opis');
    if (opisEl) {
        opisEl.innerHTML = "";
    }
}

function zamknijFormularzWpisu() {
    pokazWidok('widok-dziennika');
}

function przywrocKursorZaWezlem(kontener, wezel) {
    const selection = window.getSelection();
    if (!selection || !kontener || !wezel) return;

    const range = document.createRange();
    range.setStartAfter(wezel);
    range.collapse(true);

    selection.removeAllRanges();
    selection.addRange(range);
    kontener.focus();
}

function formatText(command) {
    const opisEl = document.getElementById('opis');
    const selection = window.getSelection();
    if (!opisEl || !selection || !selection.rangeCount) {
        if (opisEl) opisEl.focus();
        return;
    }

    const range = selection.getRangeAt(0);
    if (!opisEl.contains(range.commonAncestorContainer)) {
        opisEl.focus();
        return;
    }

    const selectedText = range.toString();
    if (!selectedText) {
        opisEl.focus();
        return;
    }

    const styleMap = {
        bold: { prop: 'fontWeight', val: 'bold' },
        italic: { prop: 'fontStyle', val: 'italic' },
        underline: { prop: 'textDecoration', val: 'underline' }
    };

    const cfg = styleMap[command];
    if (!cfg) {
        opisEl.focus();
        return;
    }

    const parentEl = range.commonAncestorContainer.nodeType === Node.ELEMENT_NODE
        ? range.commonAncestorContainer
        : range.commonAncestorContainer.parentElement;

    const existingStyled = parentEl && opisEl.contains(parentEl) && parentEl !== opisEl
        ? parentEl.closest('span, strong, b, em, i, u')
        : null;

    if (existingStyled && existingStyled.style[cfg.prop] === cfg.val) {
        existingStyled.style[cfg.prop] = '';
        if (!existingStyled.getAttribute('style')) {
            existingStyled.removeAttribute('style');
        }
        przywrocKursorZaWezlem(opisEl, existingStyled);
        return;
    }

    const span = document.createElement('span');
    span.style[cfg.prop] = cfg.val;
    span.textContent = selectedText;

    range.deleteContents();
    range.insertNode(span);
    przywrocKursorZaWezlem(opisEl, span);
}

function wyczyscStyleZWezla(el) {
    if (!el || el.nodeType !== Node.ELEMENT_NODE) return;

    ['backgroundColor', 'color', 'padding', 'borderRadius', 'fontWeight', 'fontStyle', 'textDecoration']
        .forEach(prop => {
            el.style[prop] = '';
        });

    if (!el.getAttribute('style') || !el.getAttribute('style').trim()) {
        el.removeAttribute('style');
    }
}

function rozwinWezelDoTekstu(wezel) {
    if (!wezel || !wezel.parentNode) return null;
    const parent = wezel.parentNode;
    const frag = document.createDocumentFragment();
    let lastInserted = null;

    while (wezel.firstChild) {
        lastInserted = wezel.firstChild;
        frag.appendChild(lastInserted);
    }

    parent.replaceChild(frag, wezel);
    return lastInserted;
}

function usunFormatowanie() {
    const opisEl = document.getElementById('opis');
    const selection = window.getSelection();
    if (!opisEl || !selection || !selection.rangeCount) {
        if (opisEl) opisEl.focus();
        return;
    }

    const range = selection.getRangeAt(0);
    if (!opisEl.contains(range.commonAncestorContainer)) {
        opisEl.focus();
        return;
    }

    const selectedText = range.toString();
    if (!selectedText) {
        opisEl.focus();
        return;
    }

    // 1. Sprawdź, czy zaznaczenie znajduje się wewnątrz elementu ze stylem (np. tło typu Opis / Koszt)
    const startEl = range.startContainer.nodeType === Node.ELEMENT_NODE
        ? range.startContainer
        : range.startContainer.parentElement;

    const styledAncestor = startEl && opisEl.contains(startEl) && startEl !== opisEl
        ? startEl.closest('span, strong, b, em, i, u')
        : null;

    if (styledAncestor) {
        wyczyscStyleZWezla(styledAncestor);
        if (styledAncestor.tagName === 'SPAN' && !styledAncestor.hasAttributes()) {
            const lastNode = rozwinWezelDoTekstu(styledAncestor);
            if (lastNode) {
                przywrocKursorZaWezlem(opisEl, lastNode);
                return;
            }
        }
    }

    // 2. Wyczyść style we wszystkich elementach wewnątrz zaznaczonego zakresu
    const allElements = Array.from(opisEl.querySelectorAll('span, strong, b, em, i, u'));
    const insideElements = allElements.filter(el => {
        try {
            return range.intersectsNode(el);
        } catch {
            return false;
        }
    });

    let lastCleared = null;
    insideElements.forEach(el => {
        wyczyscStyleZWezla(el);
        if (el.tagName === 'SPAN' && !el.hasAttributes()) {
            const rozwiniety = rozwinWezelDoTekstu(el);
            if (rozwiniety) lastCleared = rozwiniety;
        } else {
            lastCleared = el;
        }
    });

    if (lastCleared) {
        przywrocKursorZaWezlem(opisEl, lastCleared);
        return;
    }

    // 3. Fallback dla czystego tekstu / prostego zakresu
    const textNode = document.createTextNode(selectedText);
    range.deleteContents();
    range.insertNode(textNode);
    przywrocKursorZaWezlem(opisEl, textNode);
}

function zastosujSchemat(bgColor, textColor) {
    const opisEl = document.getElementById('opis');
    const selection = window.getSelection();
    if (!selection || !selection.rangeCount) {
        if (opisEl) opisEl.focus();
        return;
    }

    const range = selection.getRangeAt(0);
    if (opisEl && !opisEl.contains(range.commonAncestorContainer)) {
        opisEl.focus();
        return;
    }

    const selectedText = range.toString();
    if (!selectedText) {
        alert("Zaznacz tekst w polu Opis!");
        if (opisEl) opisEl.focus();
        return;
    }

    const span = document.createElement('span');
    span.style.backgroundColor = bgColor;
    span.style.color = textColor;
    span.style.padding = "2px 4px";
    span.style.borderRadius = "3px";
    span.textContent = selectedText;

    range.deleteContents();
    range.insertNode(span);
    przywrocKursorZaWezlem(opisEl, span);
}

function sformatujKwote(value) {
    const raw = String(value ?? '').trim();
    if (!raw) return '0,00';

    const bezSpacji = raw.replace(/\s+/g, '');
    const ostatniaPrzecinek = bezSpacji.lastIndexOf(',');
    const ostatniaKropka = bezSpacji.lastIndexOf('.');

    let liczbaDoParsowania = bezSpacji;
    if (ostatniaPrzecinek !== -1 || ostatniaKropka !== -1) {
        const separator = ostatniaPrzecinek > ostatniaKropka ? ',' : '.';
        if (separator === ',') {
            liczbaDoParsowania = bezSpacji.replace(/\./g, '').replace(',', '.');
        } else {
            liczbaDoParsowania = bezSpacji.replace(/,/g, '');
        }
    }

    const parsed = Number(liczbaDoParsowania);
    if (!Number.isFinite(parsed)) return '0,00';

    return parsed.toFixed(2).replace('.', ',');
}

function zapiszWpis() {
    const editIndex = parseInt(document.getElementById('edit-index').value, 10);
    const wpis = {
        data: document.getElementById('data').value,
        adres: document.getElementById('adres').value,
        przychod: sformatujKwote(document.getElementById('przychod').value),
        koszt: sformatujKwote(document.getElementById('koszt').value),
        // Celowo zapisujemy innerHTML, ponieważ formatowanie (pogrubienia, kolory typów)
        // jest dalej wykorzystywane przez zewnętrzny program księgowy.
        opis: document.getElementById('opis').innerHTML
    };

    if (!wpis.data) {
        alert("Podaj datę!");
        return;
    }

    if (editIndex === -1) {
        wpisy.push(wpis);
    } else {
        wpisy[editIndex] = wpis;
    }

    localStorage.setItem('ksiegowosc_wpisy', JSON.stringify(wpisy));
    renderujListe();
    pokazWidok('widok-dziennika');
}

function zbudujDaneCSVWpisu(w) {
    const naglowek = "Data;Adres;Przychod;Koszt;Opis\n";
    // Celowo eksportujemy surowy HTML z pola opis (bez wycinania tagów) dla programu księgowego.
    const opisCSV = String(w.opis || '').replace(/"/g, '""');
    const wiersz = `"${w.data}";"${w.adres || ''}";"${w.przychod}";"${w.koszt}";"${opisCSV}"\n`;
    const zawartosc = "\uFEFF" + naglowek + wiersz;

    const bezpiecznyAdres = String(w.adres || 'brak_adresu')
        .replace(/[\/\\?%*:|"<>]/g, '_')
        .trim();
    const nazwaPliku = `${w.data}_${bezpiecznyAdres}.csv`;

    return { zawartosc, nazwaPliku };
}

async function eksportujWszystkieWpisyDoSyncthing() {
    if (!syncthingDirHandle) {
        alert("⚠️ Najpierw połącz aplikację z folderem Syncthing!\nPrzejdę teraz do zakładki Ustawienia (Opcje) ➡️ Kopia zapasowa i Syncthing.");
        zmienZakladka('ustawienia');
        if (typeof zwrocUwageNaPrzyciskSyncthing === 'function') {
        setTimeout(() => zwrocUwageNaPrzyciskSyncthing(), 120);
    }
        return;
    }

    if (!wpisy || wpisy.length === 0) {
        alert("Brak wpisów w dzienniku do wyeksportowania.");
        return;
    }

    if (!confirm(`Czy na pewno chcesz wyeksportować wszystkie wpisy (${wpisy.length}) do Syncthing i usunąć je z aktywnej listy w aplikacji?`)) {
        return;
    }

    try {
        const options = { mode: 'readwrite' };
        if ((await syncthingDirHandle.queryPermission(options)) !== 'granted') {
            if ((await syncthingDirHandle.requestPermission(options)) !== 'granted') {
                alert("Brak uprawnień do zapisu w wskazanym folderze.");
                return;
            }
        }

        let licznik = 0;
        const indeksyDoUsuniecia = [];

        for (let i = 0; i < wpisy.length; i++) {
            const w = wpisy[i];
            try {
                const { zawartosc, nazwaPliku } = zbudujDaneCSVWpisu(w);
                const fileHandle = await syncthingDirHandle.getFileHandle(nazwaPliku, { create: true });
                const writable = await fileHandle.createWritable();
                await writable.write(zawartosc);
                await writable.close();

                licznik++;
                indeksyDoUsuniecia.push(i);
            } catch (fileErr) {
                console.error(`Błąd przy eksporcie wpisu ${w.data}:`, fileErr);
            }
        }

        indeksyDoUsuniecia.sort((a, b) => b - a).forEach(idx => {
            wpisy.splice(idx, 1);
        });

        localStorage.setItem('ksiegowosc_wpisy', JSON.stringify(wpisy));
        renderujListe();

        setTimeout(() => {
            alert(`✅ Pomyślnie wyeksportowano ${licznik} plików do Syncthing i usunięto je z listy!`);
        }, 50);
    } catch (err) {
        console.error("Błąd podczas masowego eksportu:", err);
        setTimeout(() => {
            alert("Wystąpił błąd podczas masowego eksportu: " + err.message);
        }, 50);
    }
}

function renderujListe() {
    const kontener = document.getElementById('lista-zdarzen');
    kontener.innerHTML = "";
    if (wpisy.length === 0) {
        kontener.innerHTML = "<p style='text-align:center; color: #777;'>Brak zapisanych zdarzeń.</p>";
        return;
    }

    const pogrupowane = {};
    wpisy.forEach((w, index) => {
        if (!pogrupowane[w.data]) pogrupowane[w.data] = [];
        pogrupowane[w.data].push({ wpis: w, index });
    });

    Object.keys(pogrupowane).sort().reverse().forEach(data => {
        let htmlGrupy = `<div class="day-group"><div class="day-title">📅 ${data}</div>`;
        pogrupowane[data].forEach(({ wpis: w, index }) => {
            // Celowo renderujemy w.opis jako HTML, aby zachować formatowanie z edytora.
            htmlGrupy += `
                <div class="event-item">
                    <div class="event-info">
                        <strong style="font-size: 1.05rem; color: #2c3e50;">${w.adres || 'Brak adresu'}</strong><br>
                        Przychód: ${w.przychod} zł | Koszt: ${w.koszt} zł<br>
                        <small style="font-size: 0.9rem;">Opis: ${w.opis}</small>
                    </div>
                    <div class="event-actions" style="margin-top: 8px;">
                        <button class="btn-export" onclick="eksportujIUsun(${index})">Eksport CSV</button>
                        <button class="btn-edit" onclick="edytujWpis(${index})">Edytuj</button>
                        <button class="btn-delete" onclick="usunWpis(${index})">Usuń</button>
                    </div>
                </div>
            `;
        });
        htmlGrupy += `</div>`;
        kontener.innerHTML += htmlGrupy;
    });
}

function eksportujIUsun(index) {
    const w = wpisy[index];
    if (!w) return;

    const { zawartosc, nazwaPliku } = zbudujDaneCSVWpisu(w);
    const blob = new Blob([zawartosc], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = nazwaPliku;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1500);

    wpisy.splice(index, 1);
    localStorage.setItem('ksiegowosc_wpisy', JSON.stringify(wpisy));
    renderujListe();
}

function edytujWpis(index) {
    const w = wpisy[index];
    if (!w) return;

    document.getElementById('data').value = w.data;
    document.getElementById('adres').value = w.adres;
    document.getElementById('przychod').value = w.przychod;
    document.getElementById('koszt').value = w.koszt;
    // Celowo odtwarzamy innerHTML dla zachowania sformatowanego tekstu w edytorze.
    document.getElementById('opis').innerHTML = w.opis;
    document.getElementById('edit-index').value = index;
    document.getElementById('form-title').innerText = "Edycja wpisu";
    pokazWidok('widok-formularza');
}

function usunWpis(index) {
    if (confirm("Czy na pewno chcesz bezpowrotnie usunąć ten wpis?")) {
        wpisy.splice(index, 1);
        localStorage.setItem('ksiegowosc_wpisy', JSON.stringify(wpisy));
        renderujListe();
    }
}

function czyKwotaJestZerowa(val) {
    const trimmed = String(val ?? '').trim();
    if (!trimmed) return true;

    const normalized = trimmed.replace(/\s+/g, '').replace(',', '.');
    const num = Number(normalized);
    return Number.isFinite(num) && num === 0;
}

function inicjalizujCzyszczenieZerowychKwot() {
    ['przychod', 'koszt'].forEach(id => {
        const el = document.getElementById(id);
        if (!el) return;

        el.addEventListener('focus', () => {
            if (czyKwotaJestZerowa(el.value)) {
                el.value = '';
            }
        });
    });
}

