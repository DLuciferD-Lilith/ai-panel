/* Gereksinimler: Node.js, Git ya da Claude Code eksikse açılışta sağ altta uyarı kartı.
   "Kur" eksikleri sırayla kurar (Node ve Git winget ile, Claude Code resmi betikle); gerekirse panel yeniden başlar. */

(async function gereksinimKontrol() {
  const d = await window.panel.gereksinimDurum().catch(() => null);
  if (!d) return;
  const eksik = d.liste.filter((g) => !g.var);
  if (!eksik.length) return;

  const kart = document.createElement('div');
  kart.className = 'gereksinim-kart';
  kart.innerHTML = `
    <div class="gk-ust"><span class="gk-ikon">${ikon('bilgi', 18)}</span><b>${t('Gerekli araçlar eksik')}</b>
      <button class="ikon-btn kucuk" data-is="kapat" title="${t('Sonra')}">${ikon('kapat', 14)}</button></div>
    <p>${t('Panelin tam çalışması için bunların kurulması gerekiyor:')}</p>
    <div class="gk-liste">${eksik.map((g) => `<div class="gk-satir" data-id="${g.id}"><span class="gk-ad">${kacir(g.ad)}</span>` +
      `<span class="gk-durum">${t('Eksik')}</span></div>`).join('')}</div>
    <small class="gk-not">${d.mac ? t('Node.js için Mac şifren bir kez sorulur; Git için Apple\'ın penceresinde "Yükle"ye bas.') : d.winget ? t('Windows bir kez yönetici izni isteyebilir; "Evet" demen yeterli.')
      : t('Windows paket yöneticisi (winget) bulunamadı. Node.js ve Git\'i kendi sitelerinden kurabilirsin.')}</small>
    <div class="gk-dugmeler">
      <button class="btn kucuk" data-is="kapat">${t('Sonra')}</button>
      <button class="btn kucuk birincil" data-is="kur">${t('Kur')}</button>
    </div>`;
  document.body.appendChild(kart);
  requestAnimationFrame(() => kart.classList.add('goster'));

  const durumYaz = (id, metin, sinif) => {
    const el = kart.querySelector(`.gk-satir[data-id="${id}"] .gk-durum`);
    el.textContent = metin;
    el.className = 'gk-durum' + (sinif ? ' ' + sinif : '');
  };
  const kapat = () => { kart.classList.remove('goster'); setTimeout(() => kart.remove(), 250); };

  let calisiyor = false;
  kart.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-is]');
    if (!b || calisiyor) return;
    if (b.dataset.is === 'kapat') { kapat(); return; }
    if (b.dataset.is === 'yeniden') { window.panel.yenidenBaslat(); return; }
    if (b.dataset.is === 'site') {
      window.panel.disari('https://nodejs.org/');
      window.panel.disari(d.mac ? 'https://git-scm.com/download/mac' : 'https://git-scm.com/download/win');
      return;
    }
    // Kur: winget yoksa Node.js ve Git atlanır (siteler açılır), Claude Code betikle kurulabilir
    calisiyor = true;
    kart.classList.add('calisiyor');
    kart.querySelectorAll('.gk-dugmeler button').forEach((x) => { x.disabled = true; });
    let yeniden = false, hata = false;
    for (const g of eksik) {
      if (!d.winget && !d.mac && g.id !== 'claude') { durumYaz(g.id, t('Siteden kur'), 'hata'); hata = true; continue; }
      durumYaz(g.id, t('Kuruluyor…'), 'suruyor');
      const r = await window.panel.gereksinimKur(g.id).catch((err) => ({ ok: false, hata: String(err) }));
      if (r.ok) durumYaz(g.id, '✓ ' + t('Kuruldu'), 'tamam');
      else if (r.apple) { durumYaz(g.id, t("Apple penceresinde süren kurulum"), 'suruyor'); yeniden = true; }
      else if (r.yenidenBaslat) { durumYaz(g.id, t('Yeniden başlatınca hazır'), 'tamam'); yeniden = true; }
      else { durumYaz(g.id, '✗ ' + t('Kurulamadı'), 'hata'); kart.querySelector(`.gk-satir[data-id="${g.id}"]`).title = r.hata || ''; hata = true; }
    }
    calisiyor = false;
    kart.classList.remove('calisiyor');
    const dugmeler = kart.querySelector('.gk-dugmeler');
    const not = kart.querySelector('.gk-not');
    if (yeniden) {
      not.textContent = t('Kurulum bitti. Değişikliklerin geçerli olması için panelin yeniden başlaması gerekiyor.');
      dugmeler.innerHTML = `<button class="btn kucuk" data-is="kapat">${t('Sonra')}</button>` +
        `<button class="btn kucuk birincil" data-is="yeniden">${t('Yeniden başlat')}</button>`;
    } else if (hata) {
      not.textContent = t('Bazıları kurulamadı. Panel bir sonraki açılışta yeniden soracak.');
      dugmeler.innerHTML = (!d.winget ? `<button class="btn kucuk" data-is="site">${t('Siteleri aç')}</button>` : '') +
        `<button class="btn kucuk birincil" data-is="kapat">${t('Tamam')}</button>`;
    } else {
      not.textContent = t('Hepsi kuruldu, yeniden başlatmaya gerek yok.');
      dugmeler.innerHTML = '';
      hesapYukle();
      modelleriYukle(true);
      setTimeout(kapat, 3500);
    }
  });
})();
