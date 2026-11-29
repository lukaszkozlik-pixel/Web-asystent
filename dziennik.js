let wpisy = JSON.parse(localStorage.getItem('ksiegowosc_wpisy')) || [];

function otworzFormularzWpisu() {
    document.getElementById('edit-index').value = "-1";
    document.getElementById('form-title').innerText = "Nowy wpis";
    document.getElementById('adres').value = "";
    document.getElementById('przychod').value = "0,00";
    document.getElementById('koszt').value = "0,00";
    document.getElementById('opis').innerHTML = "";
    document.getElementById('data').valueAsDate = new Date();
    pokazWidok('widok-formularza');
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
    const editIndex = parseInt(document.getElementById('edit-index').value);
    const wpis = {
        data: document.getElementById('data').value,
        adres: document.getElementById('adres').value,
        przychod: sformatujKwote(document.getElementById('przychod').value),
        koszt: sformatujKwote(document.getElementById('koszt').value),
        opis: document.getElementById('opis').innerHTML
    };

    if (!wpis.data) { alert("Podaj datę!"); return; }

    if (editIndex === -1) { wpisy.push(wpis); }
    else { wpisy[editIndex] = wpis; }

    localStorage.setItem('ksiegowosc_wpisy', JSON.stringify(wpisy));
    renderujListe();
    pokazWidok('widok-dziennika');
}

async function eksportujWszystkieWpisyDoSyncthing() {
    if (!syncthingDirHandle) {
        alert("⚠️ Najpierw połącz aplikację z folderem Syncthing!\nPrzejdź do zakładki Kalendarz ➡️ Kopia zapasowa ➡️ Połącz z folderem Syncthing.");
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
        let indeksyDoUsuniecia = [];

        for (let i = 0; i < wpisy.length; i++) {
            const w = wpisy[i];
            try {
                const naglowek = "Data;Adres;Przychod;Koszt;Opis\n";
                const czystyOpis = (w.opis || '').replace(/"/g, '""');
                const wiersz = `"${w.data}";"${w.adres || ''}";"${w.przychod}";"${w.koszt}";"${czystyOpis}"\n`;
                const zawartoscPliku = "\uFEFF" + naglowek + wiersz;

                const bezpiecznyAdres = (w.adres || 'brak_adresu').replace(/[\/\\?%*:|"<>]/g, '_').trim();
                const nazwaPliku = `${w.data}_${bezpiecznyAdres}.csv`;

                const fileHandle = await syncthingDirHandle.getFileHandle(nazwaPliku, { create: true });
                const writable = await fileHandle.createWritable();
                await writable.write(zawartoscPliku);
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
    if (wpisy.length === 0) { kontener.innerHTML = "<p style='text-align:center; color: #777;'>Brak zapisanych zdarzeń.</p>"; return; }

    const pogrupowane = {};
    wpisy.forEach((w, index) => {
        w.oryginalnyIndex = index;
        if (!pogrupowane[w.data]) pogrupowane[w.data] = [];
        pogrupowane[w.data].push(w);
    });

    Object.keys(pogrupowane).sort().reverse().forEach(data => {
        let htmlGrupy = `<div class="day-group"><div class="day-title">📅 ${data}</div>`;
        pogrupowane[data].forEach(w => {
            htmlGrupy += `
                <div class="event-item">
                    <div class="event-info">
                        <strong style="font-size: 1.05rem; color: #2c3e50;">${w.adres || 'Brak adresu'}</strong><br>
                        Przychód: ${w.przychod} zł | Koszt: ${w.koszt} zł<br>
                        <small style="font-size: 0.9rem;">Opis: ${w.opis}</small>
                    </div>
                    <div class="event-actions" style="margin-top: 8px;">
                        <button class="btn-export" onclick="eksportujIUsun(${w.oryginalnyIndex})">Eksport CSV</button>
                        <button class="btn-edit" onclick="edytujWpis(${w.oryginalnyIndex})">Edytuj</button>
                        <button class="btn-delete" onclick="usunWpis(${w.oryginalnyIndex})">Usuń</button>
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
    const naglowek = "Data;Adres;Przychod;Koszt;Opis\n";
    const wiersz = `"${w.data}";"${w.adres}";"${w.przychod}";"${w.koszt}";"${w.opis.replace(/"/g, '""')}"\n`;
    const zawartoscPliku = "\uFEFF" + naglowek + wiersz;
    const blob = new Blob([zawartoscPliku], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const bezpiecznyAdres = (w.adres || 'brak_adresu').replace(/[\/\\?%*:|"<>]/g, '_');
    link.download = `${w.data}_${bezpiecznyAdres}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    wpisy.splice(index, 1);
    localStorage.setItem('ksiegowosc_wpisy', JSON.stringify(wpisy));
    renderujListe();
}

function edytujWpis(index) {
    const w = wpisy[index];
    document.getElementById('data').value = w.data;
    document.getElementById('adres').value = w.adres;
    document.getElementById('przychod').value = w.przychod;
    document.getElementById('koszt').value = w.koszt;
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