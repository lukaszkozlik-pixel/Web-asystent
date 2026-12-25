/* „Zapisz wynik do notatki” – korzysta z customAccs, STORAGE_KEY i renderujCustomAccs modułu */
document.querySelectorAll('.calc-panel').forEach(panel => {
    if (!panel.querySelector('.res-box')) return;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.textContent = '💾 Zapisz wynik do notatki';
    btn.style.cssText = 'width:100%; margin-top:10px; padding:12px; border:0; border-radius:8px; background:#34495e; color:#fff; font-weight:bold; cursor:pointer;';
    btn.addEventListener('click', () => zapiszWynik(panel));
    panel.appendChild(btn);
});

function zapiszWynik(panel) {
    const nazwa = prompt('Klient / obiekt:');
    if (nazwa === null) return;

    const widoczny = el => el.offsetParent !== null;
    const dane = [...panel.querySelectorAll('input, select')]
        .filter(el => widoczny(el) && !el.disabled && el.value.trim() !== '')
        .map(el => {
            const label = el.parentElement.querySelector('label')?.textContent.trim().replace(/:$/, '')
                || el.placeholder || 'Wartość';
            const wartosc = el.tagName === 'SELECT' ? el.options[el.selectedIndex].text : el.value;
            return `${label}: ${wartosc}`;
        });
    const wyniki = [...panel.querySelectorAll('.res-box, .calc-alert')]
        .filter(widoczny)
        .map(el => el.innerText.trim())
        .filter(Boolean);

    const data = new Date().toLocaleDateString('pl-PL');
    customAccs.push({
        tytul: `${nazwa.trim() || 'Wynik'} – ${data}`,
        tresc: [...dane, '', ...wyniki].join('\n')
    });
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(customAccs));
    } catch (err) {
        customAccs.pop();
        alert('Nie udało się zapisać: ' + err.message);
        return;
    }
    renderujCustomAccs();
    alert('Zapisano w notatkach tego działu.');
}
