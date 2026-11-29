# 🌐 Web-Asystent v3.4.3 — Dokumentacja Techniczna

Mobilna aplikacja webowa (PWA) zaprojektowana z myślą o instalatorach i technikach terenowych (zarządzanie antenami DVB-T/SAT, kalendarz wizyt i zleceń, dziennik prac i finansów, notatki ze zdjęciami oraz personalizacja kolorów).

---

## 🛠️ Architektura i Technologie

* **Platforma:** Czysty HTML5, CSS3 (zmienne `:root`), JavaScript (ES6+), Progressive Web App (PWA) z `Service Worker` (`sw.js`) ograniczającym cachowanie w locie do poprawnych żądań `GET`.
* **Modułowość:** Kod rozbity na dedykowane moduły (`main.js`, `kalendarz.js`, `dziennik.js`, `notatki.js`, `ustawienia.js`) z przewijanym górnym paskiem nawigacji (5 zakładek: *Narzędzia*, *Kalendarz*, *Dziennik*, *Notatki*, *Ustawienia*) oraz obsługą wyboru domyślnego modułu startowego po przytrzymaniu zakładki.
* **Motywy i kolorystyka:** Dynamiczne zmienne CSS (`--accent-primary`, `--accent-secondary`, `--nav-active`, `--bg-app`) zarządzane w `ustawienia.js`, z gotowymi motywami, własnym wyborem kolorów i zapisem w `localStorage`.
* **Mapy, lokalizacja i czujniki:** `Leaflet.js`, Geolocation API (`navigator.geolocation.watchPosition`) oraz `DeviceOrientationEvent` / `AbsoluteOrientationSensor` z kalibracją offsetu.
* **Przechowywanie i synchronizacja danych:**
  * `localStorage` — wizyty, wpisy dziennika, konfiguracja i motywy,
  * `IndexedDB` (`WebAsystentNotatkiDB`) — notatki oraz załączniki zdjęciowe w oryginalnej jakości,
  * `File System Access API` (`showDirectoryPicker`) — automatyczny zapis kopii/stanu do folderu lokalnego lub katalogu synchronizowanego przez `Syncthing` (`web_asystent_dane.json`) oraz eksport plików `.csv` z dziennika.

---

## 📂 Struktura Projektu

```text
├── index.html            # Główny interfejs i widoki formularzy
├── style.css             # Arkusz stylów, zmienne :root i motywy interfejsu
├── manifest.json         # Konfiguracja PWA (tryb standalone, ikony 192x192 i 512x512)
├── sw.js                 # Service Worker (obsługa offline i cache zasobów)
├── main.js               # Nawigacja, gesty, wyszukiwarka, kopia JSON i Syncthing
├── kalendarz.js          # Kalendarz, siatka dnia 07:00–19:00, dymki akcji i import ICS
├── dziennik.js           # Dziennik prac/finansów, formatowanie opisu i eksport CSV
├── notatki.js            # Notatki, załączniki zdjęciowe (IndexedDB) i podgląd lightbox
├── ustawienia.js         # Motywy kolorystyczne i konfiguracja wyglądu
└── tools-src/
    ├── dvbt.html / .js / .css
    ├── sat.html / .js / .css
    ├── jednostki.html / .js
    ├── internet.html / .js
    └── monitoring.html / .js

---

## 🧭 Kluczowe Funkcje i Moduły

### 1. Narzędzia Techniczne (`tools-src/`)
* Wyznaczanie kierunków i azymutów dla DVB-T oraz satelitów na mapie na podstawie bieżącej pozycji GPS.
* Wskaźnik kierunku / kompas z ręczną korektą offsetu (zapisywaną w `localStorage`) dopasowaną do specyfiki przeglądarek mobilnych.
* Narzędzia pomocnicze: przelicznik jednostek, poradnik sieci/kabli/LTE oraz materiały dotyczące monitoringu.

### 2. Kalendarz, Wizyty i Wyszukiwarka
* Przełącznik widoku kalendarza: 2 tygodnie lub pełny miesiąc.
* Rozróżnianie wizyt służbowych oraz prywatnych, a także zdarzeń całodniowych i godzinowych (siatka co 30 minut w zakresie 07:00–19:00 z podziałem na sekcje przed 07:00 i po 19:00 oraz linią bieżącej godziny).
* Import wizyt z plików kalendarza `.ics` z wykrywaniem numeru telefonu i ochroną przed duplikatami.
* Rozwijany panel szczegółów i akcji na wizycie:
  * bezpośrednie linki `tel:` oraz `geo:0,0?q=...`,
  * ✏️ Edycja wizyty,
  * 📋 Kopiowanie wizyty,
  * 📋 Przeniesienie danych wizyty do formularza Dziennika,
  * 🗑️ Usunięcie wizyty.
* Wyszukiwarka pod ikoną lupy pozwalająca przeszukiwać wizyty (po dacie, godzinie, adresie, numerze telefonu, opisie) oraz notatki i od razu przechodzić do znalezionego elementu.

### 3. Dziennik Prac i Finanse
* Rejestrowanie daty, adresu, przychodu oraz kosztu (z normalizacją formatu kwot).
* Edytor opisu z formatowaniem i predefiniowanymi schematami kolorystycznymi (m.in. Karta, Koszt, Przychód, Sklep, Opis, ZUS).
* Celowe zachowywanie formatowania HTML w polu opisu na potrzeby dalszego przetwarzania w zewnętrznym programie księgowym.
* Eksport pojedynczego wpisu do `.csv` (z usunięciem go z aktywnej listy) oraz masowy eksport wszystkich wpisów bezpośrednio do połączonego folderu `Syncthing`.

### 4. Notatki i Zdjęcia
* Tworzenie, edycja i usuwanie notatek przechowywanych w `IndexedDB` (z automatyczną migracją starszych notatek z `localStorage`).
* Dodawanie wielu zdjęć do notatki, podgląd listy załączników w formularzu oraz pełnoekranowy podgląd (`lightbox`) z obsługą gestów przesuwania i klawiatury.

### 5. Ustawienia, Kopia Zapasowa i Syncthing
* Zmiana motywów kolorystycznych aplikacji (gotowe motywy lub własne kolory w `Ustawieniach`).
* Pełny eksport bazy do pliku JSON (`ksiegowy_backup_RRRR-MM-DD.json`) obejmujący wizyty, wpisy dziennika, notatki, zdjęcia (w formacie base64) oraz zapisane w `localStorage` dane narzędzi — z możliwością przywrócenia stanu z pliku.
* Integracja z katalogiem lokalnym / `Syncthing` przez `showDirectoryPicker`: automatyczny zapis `web_asystent_dane.json` przy zmianach w wizytach i notatkach oraz eksport plików `.csv` z dziennika.

---

## ⚙️ Wskazówki i Utrzymanie

* **Uprawnienia do folderu:** Po ponownym uruchomieniu przeglądarki lub aplikacji system/przeglądarka może poprosić o ponowne potwierdzenie uprawnień (`readwrite`) do wybranego folderu `Syncthing`.
* **Uprawnienia czujników i lokalizacji:** W przeglądarkach mobilnych wymagana jest zgoda na dostęp do lokalizacji (GPS) oraz czujników orientacji urządzenia
* **Wersjonowanie cache:** Przy istotnych zmianach w plikach statycznych warto zaktualizować `CACHE_NAME` w `sw.js`, aby wymusić odświeżenie pamięci podręcznej u użytkowników.