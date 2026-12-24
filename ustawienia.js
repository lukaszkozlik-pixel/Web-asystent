const USTAWIENIA_KOLOROW_KEY = 'sat_asystent_kolory';

const DOMYSLNE_KOLORY = {
    primary: '#e67e22',
    secondary: '#3498db',
    nav: '#34495e',
    bg: '#f0f2f5'
};

const GOTOWE_MOTYWY = {
    domyslny: { ...DOMYSLNE_KOLORY },
    szmaragd: {
        primary: '#16a085',
        secondary: '#2980b9',
        nav: '#1f4e46',
        bg: '#eef5f3'
    },
    granat: {
        primary: '#2563eb',
        secondary: '#0ea5e9',
        nav: '#1e293b',
        bg: '#eff3f8'
    },
    sliwka: {
        primary: '#9333ea',
        secondary: '#db2777',
        nav: '#3b1d5e',
        bg: '#f5f1f8'
    }
};

function pobierzZapisaneKolory() {
    try {
        const zapisane = JSON.parse(localStorage.getItem(USTAWIENIA_KOLOROW_KEY));
        return { ...DOMYSLNE_KOLORY, ...(zapisane || {}) };
    } catch {
        return { ...DOMYSLNE_KOLORY };
    }
}

function zastosujKoloryDoDokumentu(kolory) {
    const root = document.documentElement;
    root.style.setProperty('--accent-primary', kolory.primary || DOMYSLNE_KOLORY.primary);
    root.style.setProperty('--accent-secondary', kolory.secondary || DOMYSLNE_KOLORY.secondary);
    root.style.setProperty('--nav-active', kolory.nav || DOMYSLNE_KOLORY.nav);
    root.style.setProperty('--bg-app', kolory.bg || DOMYSLNE_KOLORY.bg);
}

function synchronizujPolaKolorow(kolory) {
    const p = document.getElementById('color-primary');
    const s = document.getElementById('color-secondary');
    const n = document.getElementById('color-nav');
    const b = document.getElementById('color-bg');

    if (p) p.value = kolory.primary;
    if (s) s.value = kolory.secondary;
    if (n) n.value = kolory.nav;
    if (b) b.value = kolory.bg;
}

function inicjalizujUstawieniaKolorow() {
    const kolory = pobierzZapisaneKolory();
    zastosujKoloryDoDokumentu(kolory);
    synchronizujPolaKolorow(kolory);
}

function podgladKolorowZFormularza() {
    const kolory = {
        primary: document.getElementById('color-primary')?.value || DOMYSLNE_KOLORY.primary,
        secondary: document.getElementById('color-secondary')?.value || DOMYSLNE_KOLORY.secondary,
        nav: document.getElementById('color-nav')?.value || DOMYSLNE_KOLORY.nav,
        bg: document.getElementById('color-bg')?.value || DOMYSLNE_KOLORY.bg
    };
    localStorage.setItem(USTAWIENIA_KOLOROW_KEY, JSON.stringify(kolory));
    zastosujKoloryDoDokumentu(kolory);
}

function zastosujGotowyMotyw(nazwaMotywu) {
    const motyw = GOTOWE_MOTYWY[nazwaMotywu] || DOMYSLNE_KOLORY;
    const kolory = { ...motyw };
    localStorage.setItem(USTAWIENIA_KOLOROW_KEY, JSON.stringify(kolory));
    zastosujKoloryDoDokumentu(kolory);
    synchronizujPolaKolorow(kolory);
}

function resetujKoloryAplikacji() {
    zastosujGotowyMotyw('domyslny');
}
function zwrocUwageNaPrzyciskSyncthing() {
    const btn = document.getElementById('btn-connect-syncthing')
        || Array.from(document.querySelectorAll('#backup-actions-container .btn-backup'))
            .find(b => /syncthing/i.test(b.textContent || ''));

    if (!btn) return;

    btn.classList.remove('syncthing-attention');
    // Wymuszenie reflow, aby ponowne wywołanie zawsze restartowało animację
    void btn.offsetWidth;
    btn.classList.add('syncthing-attention');

    btn.scrollIntoView({ behavior: 'smooth', block: 'center' });

    window.clearTimeout(btn._syncthingAttentionTimer);
    btn._syncthingAttentionTimer = window.setTimeout(() => {
        btn.classList.remove('syncthing-attention');
    }, 2700);
}

async function wymusAktualizacjeApki() {
    if (!confirm("Sprawdzić i pobrać najnowszą wersję aplikacji? Strona zostanie odświeżona.")) {
        return;
    }

    try {
        // Bez sieci nie czyścimy cache – aplikacja przestałaby się otwierać
        const test = await fetch('./manifest.json', { cache: 'no-store' });
        if (!test.ok) throw new Error(test.status);
    } catch {
        alert("Brak połączenia z serwerem. Spróbuj ponownie przy dostępie do internetu.");
        return;
    }

    try {
        if ('serviceWorker' in navigator) {
            const registrations = [await navigator.serviceWorker.getRegistration()].filter(Boolean);
            for (const reg of registrations) {
                try {
                    await reg.update();
                    if (reg.waiting) {
                        reg.waiting.postMessage({ type: 'SKIP_WAITING' });
                    }
                    await reg.unregister(); // świeża instalacja i pełny cache po przeładowaniu
                } catch (err) {
                    console.warn("Błąd aktualizacji Service Workera:", err);
                }
            }
        }

        if ('caches' in window) {
            const keys = await caches.keys();
            await Promise.all(keys.filter(k => k.startsWith('Sat-asystent-')).map(key => caches.delete(key)));
        }
    } catch (err) {
        console.warn("Błąd podczas czyszczenia cache:", err);
    }

    const url = new URL(window.location.href);
    url.searchParams.set('v', Date.now().toString());
    window.location.replace(url.toString());
}

function zwrocUwageNaPrzyciskAktualizacji() {
    const btn = document.getElementById('btn-force-update');
    if (!btn) return;

    btn.classList.remove('syncthing-attention');
    void btn.offsetWidth;
    btn.classList.add('syncthing-attention');

    btn.scrollIntoView({ behavior: 'smooth', block: 'center' });

    window.clearTimeout(btn._updateAttentionTimer);
    btn._updateAttentionTimer = window.setTimeout(() => {
        btn.classList.remove('syncthing-attention');
    }, 2700);
}