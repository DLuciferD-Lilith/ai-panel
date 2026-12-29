/* AI Assistant — Claude / ChatGPT / Gemini geçişi (sol üstteki üç halka)
   Claude modunda panel olduğu gibi çalışır. ChatGPT ya da Gemini seçilince sol menü, Claude paneli ve terminal
   gizlenir; tüm genişlik o yapay zekânın olur: CLI (Codex / Gemini CLI) ve Web sekmeleri, sağ üstte Resimler.
   Her bölüm kendi durumunu korur: geçişte terminal ve web sayfası kapanmaz. */

const AI = {
  gpt: {
    ad: 'ChatGPT', cli: 'Codex', cliUzun: 'Codex CLI', web: 'ChatGPT Web', ev: 'https://chatgpt.com/',
    bolum: 'persist:gptweb', paket: '@openai/codex', renk: '#3d8bfd',
    aciklama: 'OpenAI\'nin terminal ajanı. Bir klasör seç, Codex o klasörde çalışsın.',
  },
  gemini: {
    ad: 'Gemini', cli: 'Gemini CLI', cliUzun: 'Gemini CLI', web: 'Gemini Web', ev: 'https://gemini.google.com/app',
    bolum: 'persist:geminiweb', paket: '@google/gemini-cli', renk: '#22b36b',
    aciklama: 'Google\'ın terminal ajanı. Bir klasör seç, Gemini o klasörde çalışsın.',
  },
};

// Halkaların içindeki beyaz simgeler (marka logosu değil, sade çizimler)
const HALKA_LOGO = {
  claude: (n) => `<svg viewBox="0 0 24 24" width="${n}" height="${n}" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round">` +
    '<path d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6L5.6 18.4"/></svg>',
  gpt: (n) => `<svg viewBox="0 0 24 24" width="${n}" height="${n}" fill="none" stroke="#fff" stroke-width="1.7">` +
    [0, 60, 120, 180, 240, 300].map((a) => `<ellipse cx="12" cy="8.3" rx="3.1" ry="5" transform="rotate(${a} 12 12)"/>`).join('') + '</svg>',
  gemini: (n) => `<svg viewBox="0 0 24 24" width="${n}" height="${n}" fill="#fff">` +
    '<path d="M12 2.5c.6 5.2 4.3 8.9 9.5 9.5-5.2.6-8.9 4.3-9.5 9.5-.6-5.2-4.3-8.9-9.5-9.5 5.2-.6 8.9-4.3 9.5-9.5z"/></svg>',
};

const ai = { mod: 'claude' };
IKON.sihirli = '<path d="M15 4V2M15 16v-2M8 9h2M20 9h2M17.8 11.8 19 13M17.8 6.2 19 5M3 21l9-9M12.2 6.2 11 5"/>';
let arkaPlanVar = null;   // Arka Plan Silici kurulu mu (ilk Resimler açılışında sorulur)
for (const s of Object.keys(AI)) {
  ai[s] = { sekme: 'cli', resim: false, el: null, webview: null, term: null, fit: null, id: null, bitti: false,
    cwd: null, kur: false, kurulu: null, yeniResim: 0, yeniAdlar: new Set() };
}

function aiPtyMi(id) { return Object.keys(AI).some((s) => ai[s].id === id); }
function aiTermTema(s, tema) { return { ...TERM_TEMA[tema || durum.tema], cursor: AI[s].renk }; }
function aiTemaUygula(tema) {
  for (const s of Object.keys(AI)) if (ai[s].term) ai[s].term.options.theme = aiTermTema(s, tema);
}

// ============================================================ mod seçimi
function aiModSec(mod) {
  if (!AI[mod]) mod = 'claude';
  ai.mod = mod;
  document.documentElement.dataset.mod = mod;
  $$('#halkalar .halka').forEach((b) => {
    b.classList.toggle('secili', b.dataset.mod === mod);
    b.setAttribute('aria-selected', String(b.dataset.mod === mod));
  });
  arayuzGuncelle();   // ana sürece görünen sekmeyi bildirir
  if (mod === 'claude') {
    sigdir();
    if (durum.aktif && !$('#sag').classList.contains('web')) setTimeout(() => durum.aktif.term.focus(), 50);
    return;
  }
  aiGoster(mod);
}

function bolme(s) {
  const d = ai[s];
  if (d.el) return d;
  d.el = document.createElement('div');
  d.el.className = 'ai-bolme';
  d.el.innerHTML = '<div class="ai-cli"></div><div class="ai-web"></div><div class="ai-resimler"></div>';
  $('#aiGovde').appendChild(d.el);
  d.cliEl = d.el.querySelector('.ai-cli');
  d.webEl = d.el.querySelector('.ai-web');
  d.resimEl = d.el.querySelector('.ai-resimler');
  d.cliEl.addEventListener('click', (e) => cliKarsilamaTik(s, e));
  d.resimEl.addEventListener('click', (e) => resimTik(s, e));
  // Dosya sürükle-bırak: yolları terminale yazar
  d.cliEl.addEventListener('dragover', (e) => { if (d.term) e.preventDefault(); });
  d.cliEl.addEventListener('drop', (e) => {
    if (!d.term || d.bitti) return;
    e.preventDefault();
    const yollar = [...e.dataTransfer.files].map((f) => window.panel.dosyaYolu(f)).filter(Boolean);
    if (yollar.length) d.term.paste(yollar.map((p) => (/\s/.test(p) ? `"${p}"` : p)).join(' ') + ' ');
    d.term.focus();
  });
  return d;
}

function aiGoster(s) {
  const a = AI[s], d = bolme(s);
  $$('#aiGovde .ai-bolme').forEach((x) => x.classList.toggle('aktif', x === d.el));
  $('#aiCliAd').textContent = a.cli;
  $('#aiWebAd').textContent = a.web;
  const gor = d.resim ? 'resimler' : d.sekme;
  $$('.ai-sekme').forEach((b) => b.classList.toggle('secili', !d.resim && b.dataset.ai === d.sekme));
  $('#resimBtn').classList.toggle('secili', d.resim);
  d.cliEl.classList.toggle('gorunur', gor === 'cli');
  d.webEl.classList.toggle('gorunur', gor === 'web');
  d.resimEl.classList.toggle('gorunur', gor === 'resimler');
  $('#aiWebArac').hidden = gor !== 'web';
  $('#aiCliArac').hidden = gor !== 'cli' || !d.term;
  $('#aiTarayici').hidden = gor !== 'web';
  rozetCiz(s);
  cliYolCiz(s);
  aipCiz();
  if (gor === 'web') webHazir(s);
  if (gor === 'cli') {
    if (d.term) { aiSigdir(s); setTimeout(() => d.term.focus(), 30); } else cliKarsilama(s);
  }
  if (gor === 'resimler') resimCiz(s);
}

// ============================================================ Web (chatgpt.com / gemini.google.com)
function webHazir(s) {
  const d = ai[s], a = AI[s];
  if (!d.webview) {
    const w = document.createElement('webview');
    w.setAttribute('partition', a.bolum);
    w.setAttribute('allowpopups', '');
    w.src = a.ev;
    const g = () => adresCiz(s);
    for (const ev of ['did-navigate', 'did-navigate-in-page', 'did-stop-loading']) w.addEventListener(ev, g);
    d.webEl.appendChild(w);
    d.webview = w;
  }
  adresCiz(s);
  setTimeout(() => d.webview.focus(), 50);
}

function adresCiz(s) {
  const w = ai[s].webview;
  if (ai.mod !== s) return;
  let adres = new URL(AI[s].ev).host;
  try { const u = new URL(w.getURL()); adres = u.host + u.pathname; } catch { /* henüz yüklenmedi */ }
  $('#aiAdres').textContent = adres;
  try { $('#aiGeri').disabled = !w.canGoBack(); $('#aiIleri').disabled = !w.canGoForward(); }
  catch { $('#aiGeri').disabled = $('#aiIleri').disabled = true; }
}

// ============================================================ CLI (Codex / Gemini CLI)
function kartHtml(is, ikonAd, baslik, alt) {
  return `<button class="buyuk-kart" data-is="${is}"><span class="bk-ikon">${ikon(ikonAd, 24)}</span>` +
    `<b>${kacir(baslik)}</b><small>${kacir(alt)}</small></button>`;
}

async function cliKarsilama(s) {
  const d = ai[s], a = AI[s];
  if (d.kurulu === null) {
    d.cliEl.innerHTML = `<div class="karsilama"><span class="karsilama-logo">${HALKA_LOGO[s](30)}</span><p>${t('Kontrol ediliyor…')}</p></div>`;
    d.kurulu = await window.panel.cliVar(s).catch(() => false);
    if (d.term) return;
  }
  const kartlar = d.kurulu
    ? kartHtml('sec', 'klasorAc', t('Klasör seç'), t('{0} o klasörde çalışır', a.cli)) +
      kartHtml('ev', 'ev', t('Ana klasörde'), t('Kullanıcı klasöründe başlat')) +
      kartHtml('web', 'kure', a.web, t('Tarayıcı açmadan burada'))
    : kartHtml('kur', 'arti', t('Kur'), 'npm install -g ' + a.paket) +
      kartHtml('kontrol', 'yenile', t('Yeniden kontrol et'), t('Kurduysan buraya tıkla')) +
      kartHtml('web', 'kure', a.web, t('Kurulum gerekmez'));
  const son = d.kurulu ? [...new Set([d.cwd, ...((durum.ayar.aiKlasor || {})[s] ? [durum.ayar.aiKlasor[s]] : []),
    ...(durum.ayar.sonProjeler || [])].filter(Boolean))].slice(0, 4) : [];
  d.cliEl.innerHTML = `<div class="karsilama">
    <span class="karsilama-logo">${HALKA_LOGO[s](30)}</span>
    <h1>${kacir(a.cliUzun)}</h1>
    <p>${kacir(t(a.aciklama))}</p>
    ${d.kurulu ? '' : `<div class="kur-not">${kacir(t('{0} bu bilgisayarda kurulu değil.', a.cliUzun))} ` +
      `${kacir(t('Kur düğmesi terminalde şu komutu çalıştırır:'))} <code>npm install -g ${kacir(a.paket)}</code></div>`}
    <div class="karsilama-kartlar">${kartlar}</div>
    <div class="karsilama-son">${son.length ? `<div class="ks-baslik">${t('Son klasörler')}</div>` : ''}${son.map((yol) =>
      `<button class="ks-oge" data-yol="${kacir(yol)}"><span class="ks-ikon">${ikon('klasor', 18)}</span>` +
      `<span class="ks-yazi"><b>${kacir(ad(yol))}</b><span class="ks-yol">${kacir(yol)}</span></span>` +
      `<span class="ks-baslat">${t('Başlat →')}</span></button>`).join('')}</div>
  </div>`;
}

async function cliKarsilamaTik(s, e) {
  const d = ai[s];
  if (d.term) return;
  const oge = e.target.closest('.ks-oge');
  if (oge) { cliBaslat(s, oge.dataset.yol); return; }
  const b = e.target.closest('[data-is]');
  if (!b) return;
  const is = b.dataset.is;
  if (is === 'sec') { const k = await window.panel.klasorSec(); if (k) cliBaslat(s, k); }
  else if (is === 'ev') cliBaslat(s, await window.panel.ev());
  else if (is === 'web') { d.sekme = 'web'; d.resim = false; aiGoster(s); }
  else if (is === 'kur') cliBaslat(s, await window.panel.ev(), true);
  else if (is === 'kontrol') { d.kurulu = null; cliKarsilama(s); }
}

function cliTerminal(s) {
  const d = ai[s];
  if (d.term) return;
  d.cliEl.innerHTML = '';
  const el = document.createElement('div');
  el.className = 'ai-term';
  d.cliEl.appendChild(el);
  const term = new window.Terminal({
    fontFamily: '"Cascadia Mono", "Cascadia Code", Consolas, monospace',
    fontSize: durum.ayar.yaziBoyutu || 14,
    lineHeight: 1.15,
    cursorBlink: true,
    scrollback: 10000,
    theme: aiTermTema(s),
    windowsPty: { backend: 'conpty', buildNumber: 26200 },
  });
  const fit = new window.FitAddon.FitAddon();
  term.loadAddon(fit);
  term.loadAddon(new window.WebLinksAddon.WebLinksAddon((_e, url) => window.panel.disari(url)));
  term.open(el);
  yolBagla(term, () => d.cwd);
  term.onData((v) => {
    if (d.bitti) { if (v === '\r') cliBaslat(s, d.cwd); return; }
    if (d.id) window.panel.ptyYaz(d.id, v);
  });
  term.onResize(() => {
    clearTimeout(d.boyutT);
    d.boyutT = setTimeout(() => { if (d.id && !d.bitti) window.panel.ptyBoyut(d.id, term.cols, term.rows); }, 150);
  });
  term.attachCustomKeyEventHandler((e) => {
    if (e.type !== 'keydown' || !e.ctrlKey || e.shiftKey || e.altKey) return true;
    const k = e.key.toLowerCase();
    if (k === 'c' && term.hasSelection()) {
      e.preventDefault(); window.panel.panoYaz(term.getSelection()); term.clearSelection(); return false;
    }
    if (k === 'v') { e.preventDefault(); cliYapistir(s); return false; }
    return true;
  });
  el.addEventListener('contextmenu', async (e) => {
    e.preventDefault();
    if (term.hasSelection()) { await window.panel.panoYaz(term.getSelection()); term.clearSelection(); bildir(t('Kopyalandı')); }
    else cliYapistir(s);
  });
  new ResizeObserver(() => aiSigdir(s)).observe(el);
  d.term = term;
  d.fit = fit;
}

async function cliYapistir(s) {
  const d = ai[s];
  if (!d.term || d.bitti) return;
  const metin = await window.panel.panoOku();
  if (metin) { d.term.paste(metin); return; }
  const resim = await window.panel.panoResim();   // panodaki resim geçici bir png'ye yazılır, yolu yapıştırılır
  if (resim) d.term.paste(/\s/.test(resim) ? `"${resim}"` : resim);
}

async function cliBaslat(s, cwd, kur = false) {
  const d = ai[s];
  if (d.id && !d.bitti) window.panel.ptyKapat(d.id);
  const yeni = !d.term;
  cliTerminal(s);
  if (!yeni) d.term.reset();
  d.id = null;
  d.bitti = false;
  d.kur = kur;
  if (ai.mod === s) aiGoster(s);
  await new Promise((r) => requestAnimationFrame(r));
  const o = d.fit.proposeDimensions();
  if (o && o.cols && o.rows) d.term.resize(o.cols, o.rows);
  const r = await window.panel.cliAc({ saglayici: s, cwd, cols: d.term.cols, rows: d.term.rows, kur });
  d.id = r.id;
  d.cwd = r.cwd;
  if (!kur) {
    const son = [r.cwd, ...(((durum.ayar.aiSon || {})[s]) || []).filter((x) => !ayni(x, r.cwd))].slice(0, 6);
    kaydet({ aiKlasor: { ...(durum.ayar.aiKlasor || {}), [s]: r.cwd }, aiSon: { ...(durum.ayar.aiSon || {}), [s]: son } });
    aipCiz();
  }
  if (ai.mod === s) { cliYolCiz(s); $('#aiCliArac').hidden = !(d.sekme === 'cli' && !d.resim); }
  d.term.focus();
}

function cliYolCiz(s) {
  if (ai.mod !== s) return;
  const d = ai[s];
  $('#aiCliYol').textContent = d.term ? (d.kur ? t('Kurulum: {0}', AI[s].paket) : d.cwd || '') : '';
}

function aiSigdir(s) {
  const d = ai[s];
  clearTimeout(d.sigT);
  d.sigT = setTimeout(() => {
    if (!d.term || ai.mod !== s || d.resim || d.sekme !== 'cli') return;
    const o = d.fit.proposeDimensions();
    if (o && o.cols && o.rows && (o.cols !== d.term.cols || o.rows !== d.term.rows)) d.term.resize(o.cols, o.rows);
  }, 120);
}

window.panel.ptyVeri((id, v) => {
  for (const s of Object.keys(AI)) if (ai[s].id === id) ai[s].term.write(v);
});

window.panel.ptyBitti((id) => {
  const s = Object.keys(AI).find((x) => ai[x].id === id);
  if (!s) return;
  const d = ai[s];
  d.bitti = true;
  if (d.kur) {
    d.kur = false;
    d.kurulu = null;
    window.panel.cliVar(s).then((v) => {
      d.kurulu = v;
      d.term.write('\r\n\x1b[1m' + (v ? t('── Kurulum bitti. {0} başlatmak için terminale tıklayıp Enter\'a bas. ──', AI[s].cli)
        : t('── {0} hâlâ bulunamadı. Hata varsa yukarıda yazıyor; Node.js kurulu olmalı. ──', AI[s].cli)) + '\x1b[0m\r\n');
    });
    cliYolCiz(s);
    return;
  }
  if (ai.mod === s) aipCiz();
  d.term.write('\r\n\x1b[2m' + t('── Oturum kapandı. Yeniden başlatmak için terminale tıklayıp Enter\'a bas. ──') + '\x1b[0m\r\n');
});

// ============================================================ Projeler (sol panel)
// Üstte bu yapay zekâyla son açılan klasörler, altta projeler klasörünün alt klasörleri. Tıklanan klasörde CLI başlar.
let aipKlasorler = null;
async function aipCiz(yenile) {
  const s = ai.mod;
  if (!AI[s]) return;
  const kok = durum.ayar.projeKoku;
  $('#aipKok').textContent = kok || t('Projeler klasörü seçilmedi');
  $('#aipKok').title = kok || '';
  if (yenile || !aipKlasorler || aipKlasorler.kok !== kok) {
    const liste = kok ? await window.panel.projeKlasorleri(kok).catch(() => []) : [];
    liste.sort((x, y) => ad(x).localeCompare(ad(y), 'tr'));
    aipKlasorler = { kok, liste };
  }
  const q = $('#aipAra').value.trim().toLocaleLowerCase('tr');
  const uy = (p) => !q || ad(p).toLocaleLowerCase('tr').includes(q);
  const d = ai[s];
  const acik = d.term && !d.bitti && !d.kur ? d.cwd : null;
  const son = (((durum.ayar.aiSon || {})[s]) || []).filter(uy);
  const tum = aipKlasorler.liste.filter(uy);
  const kutu = $('#aipListe');
  kutu.innerHTML = '';
  const grup = (baslik, yollar) => {
    if (!yollar.length) return;
    kutu.insertAdjacentHTML('beforeend', `<div class="grup-baslik">${kacir(baslik)}</div>`);
    for (const yol of yollar) {
      const b = document.createElement('button');
      b.className = 'son-oge' + (ayni(yol, acik) ? ' aktif' : '');
      b.title = `${yol}\n${t('Tıkla: {0} bu klasörde başlat', AI[s].cli)}`;
      b.innerHTML = `${ikon('klasor', 16)}<span class="ad"></span>${ayni(yol, acik) ? '<span class="canli"></span>' : ''}`;
      b.querySelector('.ad').textContent = ad(yol);
      b.onclick = () => aipAc(s, yol);
      kutu.appendChild(b);
    }
  };
  grup(t('Son kullanılanlar'), son);
  grup(t('Tüm projeler'), tum);
  if (!kutu.children.length) {
    kutu.innerHTML = `<div class="aip-bos">${kacir(q ? t('Eşleşen proje yok') : kok ? t('Bu klasörde proje yok') : t('Sağ üstteki düğmeyle bir klasör seç ya da Claude bölümünde projeler klasörünü belirle.'))}</div>`;
  }
}

async function aipAc(s, yol) {
  const d = ai[s];
  d.sekme = 'cli';
  d.resim = false;
  if (d.kurulu === null) d.kurulu = await window.panel.cliVar(s).catch(() => false);
  if (!d.kurulu && !d.term) { aiGoster(s); bildir(t('Önce {0} kurulmalı', AI[s].cliUzun), true); return; }
  if (d.term && !d.bitti && !d.kur && ayni(d.cwd, yol)) { aiGoster(s); return; }
  cliBaslat(s, yol);
}

$('#aipAra').oninput = () => aipCiz();
$('#aipSec').onclick = async () => { const k = await window.panel.klasorSec(); if (k && AI[ai.mod]) aipAc(ai.mod, k); };

// ============================================================ Resimler
function rozetCiz(s) {
  if (ai.mod !== s) return;
  const n = ai[s].yeniResim;
  $('#resimSayi').hidden = !n;
  $('#resimSayi').textContent = n || '';
}

async function resimCiz(s) {
  const d = ai[s];
  const r = await window.panel.resimler(s).catch(() => ({ klasor: '', toplam: 0, liste: [] }));
  if (arkaPlanVar === null) arkaPlanVar = await window.panel.arkaPlanVar().catch(() => false);
  d.yeniResim = 0;
  rozetCiz(s);
  const el = d.resimEl;
  el.innerHTML = `<div class="resim-ust">
      <div><div class="gorunum-baslik">${t('Resimler')} · ${kacir(AI[s].ad)}</div>
      <div class="gorunum-alt">${kacir(r.klasor)} · ${t('{0} resim', r.toplam || 0)}</div></div>
      <div class="bosluk"></div>
      <button class="btn kucuk" data-is="yenile">${ikon('yenile', 15)}${t('Yenile')}</button>
      <button class="btn kucuk" data-is="klasor">${ikon('klasorAc', 15)}${t('Klasörü aç')}</button>
    </div>`;
  if (!r.liste.length) {
    el.insertAdjacentHTML('beforeend', `<div class="resim-bos"><span class="bk-ikon">${ikon('resim', 28)}</span>` +
      `<b>${t('Henüz resim yok')}</b><span>${kacir(t('{0} Web\'de bir resmi indirdiğinde kendiliğinden buraya kaydedilir.', AI[s].ad))}</span></div>`);
    return;
  }
  const izgara = document.createElement('div');
  izgara.className = 'resim-izgara';
  for (const x of r.liste) {
    const k = document.createElement('div');
    k.className = 'resim-kart' + (d.yeniAdlar.has(x.ad) ? ' yeni' : '');
    k.dataset.yol = x.yol;
    k.title = `${x.ad}${x.en ? `\n${x.en} × ${x.boy}` : ''}\n${boyut(x.boyut)} · ${zaman(x.zaman)}`;
    const img = document.createElement('img');
    img.alt = '';
    img.loading = 'lazy';
    if (x.onizleme) img.src = x.onizleme;
    k.appendChild(img);
    const alt = document.createElement('div');
    alt.className = 'resim-alt';
    alt.innerHTML = `<span class="ad"></span>` +
      (arkaPlanVar ? `<button class="ikon-btn kucuk" data-is="arkaplan" title="${t('Arka planı sil')}">${ikon('sihirli', 15)}</button>` : '') +
      `<button class="ikon-btn kucuk" data-is="kopyala" title="${t('Kopyala')}">${ikon('kopya', 15)}</button>` +
      `<button class="ikon-btn kucuk" data-is="goster" title="${t('Klasöründe göster')}">${ikon('klasor', 15)}</button>` +
      `<button class="ikon-btn kucuk" data-is="sil" title="${t('Çöp kutusuna taşı')}">${ikon('sil', 15)}</button>`;
    alt.querySelector('.ad').textContent = x.ad;
    k.appendChild(alt);
    izgara.appendChild(k);
  }
  el.appendChild(izgara);
  d.yeniAdlar.clear();
}

async function resimTik(s, e) {
  const b = e.target.closest('[data-is]');
  const kart = e.target.closest('.resim-kart');
  const is = b && b.dataset.is;
  if (is === 'yenile') { resimCiz(s); return; }
  if (is === 'klasor') { window.panel.resimKlasor(s); return; }
  if (!kart) return;
  const yol = kart.dataset.yol;
  if (is === 'arkaplan') { if (await window.panel.arkaPlanSil(yol)) bildir(t('Arka Plan Silici açılıyor…')); else bildir(t('Arka Plan Silici bulunamadı'), true); return; }
  if (is === 'kopyala') { await window.panel.resimKopyala(yol); bildir(t('Resim panoya kopyalandı')); }
  else if (is === 'goster') window.panel.resimGoster(yol);
  else if (is === 'sil') { await window.panel.resimSil(yol); kart.remove(); bildir(t('Çöp kutusuna taşındı')); }
  else window.panel.resimAc(yol);
}

window.panel.resimYeni((r) => {
  const d = ai[r.saglayici];
  if (!d) return;
  d.yeniAdlar.add(r.ad);
  if (ai.mod === r.saglayici && d.resim) { resimCiz(r.saglayici); return; }
  d.yeniResim++;
  rozetCiz(r.saglayici);
  bildir(t('Resim indirildi → Resimler: {0}', r.ad));
});

// Bildirime tıklanınca (ör. arka planda resim indi) ilgili bölüme gidilir
window.panel.git((h) => {
  if (!h.ai || !AI[h.ai]) return;
  if (h.resimler) ai[h.ai].resim = true;
  aiModSec(h.ai);
});

// ============================================================ düğmeler
$$('#halkalar .halka').forEach((b) => {
  b.innerHTML = HALKA_LOGO[b.dataset.mod](b.dataset.mod === 'gemini' ? 19 : 17);
  b.onclick = () => aiModSec(b.dataset.mod);
});
$$('.ai-sekme').forEach((b) => {
  b.onclick = () => { const d = ai[ai.mod]; if (!d) return; d.sekme = b.dataset.ai; d.resim = false; aiGoster(ai.mod); };
});
$('#resimBtn').onclick = () => { const d = ai[ai.mod]; if (!d) return; d.resim = !d.resim; aiGoster(ai.mod); };
const aiWeb = () => ai[ai.mod] && ai[ai.mod].webview;
$('#aiGeri').onclick = () => { const w = aiWeb(); if (w && w.canGoBack()) w.goBack(); };
$('#aiIleri').onclick = () => { const w = aiWeb(); if (w && w.canGoForward()) w.goForward(); };
$('#aiYenile').onclick = () => { const w = aiWeb(); if (w) w.reload(); };
$('#aiEv').onclick = () => { const w = aiWeb(); if (w) w.loadURL(AI[ai.mod].ev); };
$('#aiTarayici').onclick = () => {
  const w = aiWeb();
  let u = AI[ai.mod].ev;
  try { if (w) u = w.getURL() || u; } catch { /* henüz yüklenmedi */ }
  window.panel.disari(u);
};
$('#aiCliKlasor').onclick = async () => { const k = await window.panel.klasorSec(); if (k) cliBaslat(ai.mod, k); };
$('#aiCliYeniden').onclick = () => { const d = ai[ai.mod]; if (d) cliBaslat(ai.mod, d.cwd); };

// Ctrl+1 / 2 / 3: Claude / ChatGPT / Gemini
document.addEventListener('keydown', (e) => {
  if (!e.ctrlKey || e.shiftKey || e.altKey) return;
  const mod = { 1: 'claude', 2: 'gpt', 3: 'gemini' }[e.key];
  if (!mod) return;
  e.preventDefault();
  e.stopPropagation();
  aiModSec(mod);
}, true);
document.documentElement.dataset.mod = 'claude';
