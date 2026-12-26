/* Pasek diagnostyczny: pokazuje, czy telefon w ogóle przysyła dane kompasu */
document.addEventListener('DOMContentLoaded', () => {
    const miejsce = document.querySelector('.compass-calibration');
    if (!miejsce) return;
    const pasek = document.createElement('div');
    pasek.style.cssText = 'font-size:.75rem; margin:4px 0 8px; color:#64748b;';
    pasek.textContent = 'Czujnik: czekam na sygnał…';
    miejsce.after(pasek);

    let absolutny = 0, wzgledny = 0, kat = null;
    const czytaj = e => {
        const ios = typeof e.webkitCompassHeading === 'number';
        if (!ios && typeof e.alpha !== 'number') return;
        if (ios || e.absolute || e.type === 'deviceorientationabsolute') absolutny = Date.now();
        else wzgledny = Date.now();
        kat = Math.round(ios ? e.webkitCompassHeading : (360 - e.alpha) % 360);
    };
    window.addEventListener('deviceorientationabsolute', czytaj);
    window.addEventListener('deviceorientation', czytaj);

    setInterval(() => {
        const teraz = Date.now();
        pasek.textContent = teraz - absolutny < 2000 ? `Czujnik: kompas ✓ (${kat}°)`
            : teraz - wzgledny < 2000 ? `⚠️ Czujnik bez północy (${kat}°) – igła się obraca, ale ustaw ją suwakiem korekty`
            : '⚠️ Brak sygnału czujnika – sprawdź w przeglądarce uprawnienie „Czujniki ruchu”';
    }, 500);
});
