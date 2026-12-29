/* AI Panel — arayüz */
const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];

// Liste açılışta kurulu Claude Code'dan okunur (modelleriYukle); bu, okunamazsa kalan başlangıç listesi
const AILE_ALT = { opus: 'En güçlü · karmaşık işler', sonnet: 'Hızlı, güçlü, dengeli', fable: 'Yeni model',
  haiku: 'En hızlı · hafif işler' };
const VARSAYILAN_MODEL = { id: '', ad: 'Hesabın varsayılanı', alt: 'Claude Code ayarındaki model' };
let MODELLER = [
  { id: 'claude-opus-5-5', ad: 'Claude Opus 5.5', alt: AILE_ALT.opus },
  { id: 'claude-sonnet-5-5', ad: 'Claude Sonnet 5.5', alt: AILE_ALT.sonnet },
  { id: 'claude-fable-5-1', ad: 'Claude Fable 5.1', alt: AILE_ALT.fable },
  { id: 'claude-haiku-5-5', ad: 'Claude Haiku 5.5', alt: AILE_ALT.haiku },
  VARSAYILAN_MODEL,
];
const HIZLI = ['clear', 'compact', 'resume', 'rewind', 'context', 'usage'];
const IPUCLARI = [
  'Dosyaları terminalin üstüne sürükleyip bırak; yolları mesajına eklenir.',
  'Ekran görüntüsünü kopyalayıp mesaj kutusuna yapıştır, Claude resmi görür.',
  'Mesaj kutusu boşken ok tuşları, Esc ve Enter doğrudan Claude\'a gider.',
  'Uzun konuşmalarda /compact bağlamı özetler, Claude hızlı kalır.',
  'Projeler klasörünü bir kez seç; sonra oradan yeni proje açmak iki tık.',
  'Ctrl+Shift+T yeni sekme açar; aynı projede iki Claude birden çalışabilir.',
  'Terminalde seçip Ctrl+C kopyalar, sağ tık yapıştırır.',
  '/resume ile eski bir konuşmaya kaldığın yerden devam edebilirsin.',
];
const PLAN = { claude_pro: 'Pro', claude_max: 'Max', claude_team: 'Team', claude_enterprise: 'Enterprise', pro: 'Pro', max: 'Max' };

const TERM_TEMA = {
  koyu: {
    background: '#0e0d0c', foreground: '#ece6e0', cursor: '#f27a2e', cursorAccent: '#0e0d0c',
    selectionBackground: 'rgba(242,122,46,0.32)', selectionInactiveBackground: 'rgba(242,122,46,0.18)',
    black: '#1c1a19', red: '#f0655a', green: '#7cc57a', yellow: '#e8b64c', blue: '#6aa7f0', magenta: '#c28bf0',
    cyan: '#58c5c9', white: '#d8d1ca', brightBlack: '#6d655e', brightRed: '#ff7b70', brightGreen: '#98dd94',
    brightYellow: '#ffcf6a', brightBlue: '#8dc0ff', brightMagenta: '#d7a8ff', brightCyan: '#7ddde0',
    brightWhite: '#ffffff',
  },
  acik: {
    background: '#fffdfb', foreground: '#2b2520', cursor: '#e4631a', cursorAccent: '#fffdfb',
    selectionBackground: 'rgba(228,99,26,0.22)', selectionInactiveBackground: 'rgba(228,99,26,0.12)',
    black: '#2b2520', red: '#c8372d', green: '#2f8a3a', yellow: '#9a6a00', blue: '#2563c9', magenta: '#8a3fc2',
    cyan: '#107f86', white: '#8a8178', brightBlack: '#6b625a', brightRed: '#e04a3f', brightGreen: '#3aa047',
    brightYellow: '#b67d00', brightBlue: '#2f74e0', brightMagenta: '#9d4fd6', brightCyan: '#169aa2',
    brightWhite: '#3a332d',
  },
};

const durum = {
  ayar: {},
  tema: 'koyu',
  model: '',
  sekmeler: [],            // { id, term, fit, el, cwd, bitti }
  aktif: null,
  komutlar: [],
  secim: -1,
  ekler: [],               // mesaja eklenecek dosya yolları
  proje: { yol: null, yeni: false, gecmis: [] },
  dosya: { kok: null, yol: null, gecmis: [] },
  gorunum: 'ana',
};

// ============================================================ yardımcılar
function kaydet(a) {
  Object.assign(durum.ayar, a);
  return window.panel.ayarYaz(a);
}

function bildir(metin, hata = false) {
  let el = $('.bildirim');
  if (!el) { el = document.createElement('div'); el.className = 'bildirim'; document.body.appendChild(el); }
  el.textContent = metin;
  el.classList.toggle('hata', hata);
  el.classList.add('goster');
  clearTimeout(bildir.t);
  bildir.t = setTimeout(() => el.classList.remove('goster'), hata ? 3200 : 1900);
}

function ad(p) {
  if (!p) return '';
  const s = p.replace(/[\\/]+$/, '');
  return s.split(/[\\/]/).pop() || s;
}

function birlestir(ust, alt) {
  return ust.replace(/[\\/]+$/, '') + '\\' + alt;
}

function ayni(a, b) {
  return !!a && !!b && a.replace(/[\\/]+$/, '').toLowerCase() === b.replace(/[\\/]+$/, '').toLowerCase();
}

function kacir(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function zaman(ms) {
  const g = (Date.now() - ms) / 86400000;
  if (g < 1) return t('bugün');
  if (g < 2) return t('dün');
  if (g < 30) return t('{0} gün önce', Math.floor(g));
  return new Date(ms).toLocaleDateString(yerel());
}

function boyut(b) {
  if (b < 1024) return `${b} B`;
  if (b < 1048576) return `${(b / 1024).toFixed(0)} KB`;
  return `${(b / 1048576).toFixed(1).replace('.', dil === 'en' ? '.' : ',')} MB`;
}

const RESIM = /\.(png|jpe?g|gif|webp|bmp)$/i;

// ============================================================ açılır menü
function menuAc(x, y, ogeler, kaynak, yukari = false) {
  const m = $('#acilir');
  m.innerHTML = '';
  for (const o of ogeler) {
    if (o === '-') { m.insertAdjacentHTML('beforeend', '<div class="ayrac"></div>'); continue; }
    if (o.baslik) { m.insertAdjacentHTML('beforeend', `<div class="baslik">${kacir(t(o.baslik))}</div>`); continue; }
    const b = document.createElement('button');
    b.disabled = !!o.pasif;
    b.innerHTML = `${o.ikon ? ikon(o.ikon, 15) : '<span style="width:15px"></span>'}<span>${kacir(t(o.etiket))}</span>` +
      (o.kisayol ? `<span class="kisayol">${kacir(o.kisayol)}</span>` : '');
    b.onclick = () => { menuKapat(); o.fn(); };
    m.appendChild(b);
  }
  m.hidden = false;
  const r = m.getBoundingClientRect();
  m.style.left = Math.max(8, Math.min(x, innerWidth - r.width - 8)) + 'px';
  m.style.top = Math.max(8, yukari ? y - r.height - 8 : Math.min(y, innerHeight - r.height - 8)) + 'px';
  menuAc.kaynak = kaynak || null;
  if (kaynak) kaynak.classList.add('acik');
}

function menuKapat() {
  $('#acilir').hidden = true;
  if (menuAc.kaynak) menuAc.kaynak.classList.remove('acik');
  menuAc.kaynak = null;
}

document.addEventListener('mousedown', (e) => { if (!e.target.closest('#acilir') && !e.target.closest('[data-menu]')) menuKapat(); });
window.addEventListener('blur', menuKapat);

// ============================================================ tema
function temaUygula(secim) {
  const t = secim === 'sistem' ? (matchMedia('(prefers-color-scheme: light)').matches ? 'acik' : 'koyu') : secim;
  durum.tema = t;
  document.documentElement.dataset.tema = t;
  $('#temaBtn').innerHTML = ikon(t === 'koyu' ? 'gunes' : 'ay', 17);
  for (const s of durum.sekmeler) s.term.options.theme = TERM_TEMA[t];
  if (window.aiTemaUygula) aiTemaUygula(t);
  $$('#temaSegment button').forEach((b) => b.classList.toggle('secili', b.dataset.t === (secim || 'sistem')));
  window.panel.tema(t);
}

function temaSec(secim) {
  kaydet({ tema: secim });
  temaUygula(secim);
}

matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => {
  if ((durum.ayar.tema || 'sistem') === 'sistem') temaUygula('sistem');
});

// ============================================================ görünümler (sol menü)
function gorunumSec(g) {
  durum.gorunum = g;
  $$('.nav-oge').forEach((b) => b.classList.toggle('aktif', b.dataset.gorunum === g));
  $$('.gorunum').forEach((v) => v.classList.toggle('aktif', v.id === 'g-' + g));
  if (g === 'projeler') projeCiz();
  if (g === 'dosyalar') dosyaCiz();
  if (g === 'ayarlar') ayarlariCiz();
  if (g === 'ciktilar') ciktilariTara();
}

// ============================================================ hesap
async function hesapYukle() {
  try { durum.hesaplar = await window.panel.hesaplar(); } catch { durum.hesaplar = { aktif: '', liste: [] }; }
  const h = await window.panel.hesap();
  durum.hesap = h;
  if (h) {
    const isim = h.ad || h.eposta.split('@')[0];
    $('#avatar').textContent = isim.trim().split(/\s+/).map((x) => x[0]).slice(0, 2).join('').toLocaleUpperCase(yerel());
    $('#hesapAd').textContent = isim;
    const plan = PLAN[String(h.tur).toLowerCase()] || '';
    // Giriş süresi dolduysa (terminalde "Login expired" görüldü) ya da çıkış yapıldıysa "Bağlı" denmez
    const gerekli = !h.girisli || !!durum.girisGerekli;
    $('#hesapDurum').textContent = (plan ? plan + ' · ' : '') + t(gerekli ? 'Giriş gerekli' : 'Bağlı');
    $('#hesapNokta').classList.toggle('bagli', !gerekli);
    $('#hesapNokta').classList.toggle('uyari', gerekli);
    $('#hesap').title = h.eposta;
  } else {
    $('#avatar').innerHTML = ikon('kullanici', 18);
    $('#hesapAd').textContent = t('Giriş yapılmadı');
    $('#hesapDurum').textContent = t('Tıkla ve bağlan');
    $('#hesapNokta').classList.remove('bagli', 'uyari');
    $('#hesap').title = '';
  }
}

// Claude Code üyelik tarihini vermez; kullanıcı bir kez seçer (ayarlar.yenilemeTarihi). Üyelik sürüyorsa her ay
// aynı gün yenilenir (ay kısaysa ayın son günü); iptal edildiyse (ayarlar.uyelikIptal) o gün biter.
function yenilemeCiz() {
  const b = durum.ayar.yenilemeTarihi ? new Date(durum.ayar.yenilemeTarihi + 'T00:00') : null;
  const iptal = !!durum.ayar.uyelikIptal;
  $('#yenileme').classList.toggle('iptal', iptal);
  $('.yenileme-baslik').textContent = t(iptal ? 'Üyelik bitişi' : 'Üyelik yenileme');
  if (!b || isNaN(b)) {
    $('#yenilemeGun').textContent = '–';
    $('#yenilemeTarih').textContent = t('Tarihi seçmek için tıkla');
    $('#yenilemeCubuk').style.width = '0%';
    $('#yenileme').title = t('Tarihi claude.ai > Ayarlar > Fatura sayfasında görebilirsin');
    return;
  }
  const gunlu = (y, a) => new Date(y, a, Math.min(b.getDate(), new Date(y, a + 1, 0).getDate()));
  const bugun = new Date(); bugun.setHours(0, 0, 0, 0);
  let sonraki = iptal ? b : gunlu(bugun.getFullYear(), bugun.getMonth());
  if (!iptal && sonraki <= bugun) sonraki = gunlu(bugun.getFullYear(), bugun.getMonth() + 1);
  const onceki = gunlu(sonraki.getFullYear(), sonraki.getMonth() - 1);
  const kalan = Math.round((sonraki - bugun) / 86400000);
  const tarih = sonraki.toLocaleDateString(yerel(), { day: 'numeric', month: 'long', weekday: 'short' });
  if (kalan < 0) {
    $('#yenilemeGun').textContent = '0';
    $('#yenilemeTarih').textContent = t('Bitti · {0}', tarih);
    $('#yenilemeCubuk').style.width = '100%';
  } else {
    $('#yenilemeGun').textContent = kalan;
    $('#yenilemeTarih').textContent = kalan === 0 ? t('Bugün') : kalan === 1 ? t('Yarın') : tarih;
    $('#yenilemeCubuk').style.width = `${Math.round(100 * Math.max(0, bugun - onceki) / (sonraki - onceki))}%`;
  }
  $('#yenileme').title = sonraki.toLocaleDateString(yerel(), { dateStyle: 'full' }) +
    (iptal ? t(' · üyelik iptal edildi, bu gün biter') : t(' · her ayın {0}. günü yenilenir', b.getDate())) + '\n' + t('Değiştirmek için tıkla');
}

function yenilemeSec() {
  const g = $('#yenilemeSec');
  g.value = durum.ayar.yenilemeTarihi || '';
  try { g.showPicker(); } catch { g.focus(); }
}

function yenilemeMenusu() {
  const r = $('#yenileme').getBoundingClientRect();
  const iptal = !!durum.ayar.uyelikIptal;
  menuAc(r.left, r.top, [
    { etiket: t(durum.ayar.yenilemeTarihi ? 'Tarihi değiştir' : 'Tarihi seç'), ikon: 'saat', fn: yenilemeSec },
    { etiket: t(iptal ? 'Üyelik devam ediyor (her ay yenilenir)' : 'Üyelik iptal edildi (o gün biter)'), ikon: 'yenile',
      fn: async () => { await kaydet({ uyelikIptal: !iptal }); yenilemeCiz(); } },
  ], null, true);
}

// ============================================================ sistem kartı
// İşlemci ve ekran kartı tüm bilgisayarın kullanımıdır; Claude Code satırı yalnızca paneldeki oturumların ve
// onların başlattığı süreçlerin (derleme, sunucu, test…) RAM'i ve işlemci payıdır. Pencere gizliyken sorulmaz.
let gpuDenemesi = 0;
function boyutYaz(b) {
  return b >= 1024 ** 3 ? `${(b / 1024 ** 3).toLocaleString(yerel(), { maximumFractionDigits: 1 })} GB`
    : `${Math.round(b / 1024 ** 2).toLocaleString(yerel())} MB`;
}
function cubuk(el, n) { el.style.width = `${n == null ? 0 : Math.min(100, n)}%`; el.classList.toggle('yuksek', n >= 90); }

async function sistemYukle() {
  if (document.hidden) return;
  let s;
  try { s = await window.panel.sistem(); } catch { return; }
  $('#sCpu').textContent = s.cpu == null ? '–' : yuzde(s.cpu);
  cubuk($('#sCpuCubuk'), s.cpu);
  $('#sistem').title = t('Bilgisayarın toplam belleği: {0} / {1} kullanımda', boyutYaz(s.ram.top - s.ram.bos), boyutYaz(s.ram.top));

  const g = s.gpu;
  gpuDenemesi = g ? 0 : gpuDenemesi + 1;
  $('#sistem').classList.toggle('gpu-yok', !g && gpuDenemesi > 3);   // NVIDIA kartı / nvidia-smi yok
  $('#sGpu').textContent = g ? yuzde(Math.round(g.kullanim)) : '–';
  $('#sGpuGuc').textContent = g && g.guc != null ? `${Math.round(g.guc)} W` : '';
  cubuk($('#sGpuCubuk'), g && g.kullanim);
  $$('#sistem .gpu').forEach((el) => {
    el.title = g ? t('Ekran kartı: {0} · {1} W / {2} W · {3}°C · VRAM {4} / {5}', yuzde(Math.round(g.kullanim)),
      Math.round(g.guc || 0), Math.round(g.gucSinir || 0), Math.round(g.sicaklik), boyutYaz(g.vram * 1024 ** 2), boyutYaz(g.vramTop * 1024 ** 2)) : '';
  });

  const c = s.claude;
  if (!c || !c.oturum) {
    $('#sClaudeRam').textContent = '–';
    $('#sClaudeAlt').textContent = c ? t('Açık oturum yok') : t('Ölçülüyor…');
  } else {
    $('#sClaudeRam').textContent = boyutYaz(c.ram);
    $('#sClaudeAlt').textContent = t('İşlemci {0} · {1} süreç', c.cpu == null ? '–' : yuzde(c.cpu.toLocaleString(yerel())), c.adet);
  }
  $('#sClaudeAlt').title = t('Paneldeki {0} Claude oturumu ve başlattığı her şey (derleme, sunucu, test…)', c ? c.oturum : 0);
}

// ============================================================ kullanım
// Limitler claude.ai'deki kullanım sayfası gibi gösterilir: kullanılan yüzde ve sıfırlanma zamanı.
// Claude kalan token sayısını vermez, yalnızca yüzde verir; veri Claude Web'de giriş yapılmışsa claude.ai'den
// (dakikada bir ve her yanıttan sonra), yoksa panelde açık bir Claude oturumunun durum satırından okunur.
// Bugünkü token, bilgisayardaki konuşma kayıtlarından sayılır. İki sayı ayrı gösterilir: sohbette harcanan
// (giriş + çıkış, Claude Code'un iş sırasında gösterdiği türden) ve önbellekte harcanan (önbelleğe yazılan bağlam;
// gerçek kullanımdır, limitten düşer). Önbellekten okunan çok ucuz olduğundan yalnızca ipucunda yazar.
function tokenSayisi(x) { return (x.giris || 0) + (x.cikis || 0); }

// Sohbet tokeni ipucu ve kısa yazısı (Code sekmesi ya da Claude Web)
function sohbetTokenCiz(el, x, yaklasik) {
  el.hidden = !x;
  if (!x) return;
  const sayi = (n) => n.toLocaleString(yerel());
  el.innerHTML = `${yaklasik ? '≈ ' : ''}${kacir(t('Bu sohbet'))}: <b>${kisaSayi(tokenSayisi(x))}</b> token` +
    (yaklasik ? '' : ` · ${kacir(t('önbellek'))}: <b>${kisaSayi(x.onbellekYazma || 0)}</b>`);
  el.title = [t(yaklasik ? 'Bu sohbet (yaklaşık): {0} token ({1} yanıt)' : 'Bu sohbet: {0} token ({1} yanıt)', sayi(tokenSayisi(x)), x.mesaj),
    t('  giriş {0} · çıkış {1}', sayi(x.giris), sayi(x.cikis)),
    ...(yaklasik ? [t('claude.ai token vermez; mesajların uzunluğundan hesaplandı.')]
      : [t('Önbellekte harcanan: {0} token', sayi(x.onbellekYazma)),
        t('  önbellekten okunan {0} (çok ucuz, sayılara katılmadı)', sayi(x.onbellekOkuma))])].join('\n');
}
function kisaSayi(n) {
  if (n >= 1e6) return `${(n / 1e6).toLocaleString(yerel(), { maximumFractionDigits: n >= 1e7 ? 0 : 1 })}M`;
  if (n >= 1e3) return `${(n / 1e3).toLocaleString(yerel(), { maximumFractionDigits: n >= 1e4 ? 0 : 1 })}${dil === 'tr' ? 'B' : 'K'}`;
  return String(n);
}

// Sıfırlanma zamanı: bugünse "23:50", yarınsa "yarın 16:00", değilse "Çar 16:00"
function sifirlanma(sn) {
  const d = new Date(sn * 1000);
  const saat = d.toLocaleTimeString(yerel(), { hour: '2-digit', minute: '2-digit' });
  const gun = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const fark = Math.round((gun(d) - gun(new Date())) / 86400000);
  if (fark === 0) return saat;
  if (fark === 1) return t('yarın {0}', saat);
  return `${d.toLocaleDateString(yerel(), { weekday: 'short' })} ${saat}`;
}

// Kullanılan yüzde; sıfırlanma zamanı geçtiyse 0
function kullanilan(v) {
  if (!v || typeof v.used_percentage !== 'number') return null;
  if (v.resets_at && v.resets_at * 1000 < Date.now()) return 0;
  return Math.max(0, Math.min(100, Math.round(v.used_percentage)));
}

function olcerCiz(el, v) {
  const y = kullanilan(v);
  el.querySelector('b').textContent = y === null ? '—' : yuzde(y);
  el.querySelector('em').textContent = y !== null && y > 0 && v.resets_at ? `· ${sifirlanma(v.resets_at)}` : '';
  el.querySelector('i').style.width = `${y ?? 0}%`;
  el.classList.toggle('seviye-iyi', y !== null && y < 50);
  el.classList.toggle('seviye-orta', y !== null && y >= 50 && y < 80);
  el.classList.toggle('seviye-az', y !== null && y >= 80);
  return y;
}

async function kullanimYukle() {
  const k = await window.panel.kullanim().catch(() => null);
  durum.kullanim = k;
  limitUyarisi(k);
  const satirlar = [];
  const bg = k && k.bugun;
  const sayi = (n) => n.toLocaleString(yerel());
  if (bg) {
    $('#gunlukToken').textContent = kisaSayi(tokenSayisi(bg));
    $('#gunlukOnbellek').textContent = kisaSayi(bg.onbellekYazma);
    satirlar.push(t('Bugün: {0} token ({1} yanıt)', sayi(tokenSayisi(bg)), bg.mesaj),
      t('  giriş {0} · çıkış {1}', sayi(bg.giris), sayi(bg.cikis)),
      t('Önbellekte harcanan: {0} token', sayi(bg.onbellekYazma)),
      t('  önbellekten okunan {0} (çok ucuz, sayılara katılmadı)', sayi(bg.onbellekOkuma)));
  }
  const satir = (ad, v, y) => satirlar.push(t('{0}: %{1} kullanıldı, %{2} kaldı', ad, y, 100 - y) +
    (y > 0 && v.resets_at ? t(' · {0} sıfırlanır', sifirlanma(v.resets_at)) : ''));
  const oturum = olcerCiz($('#olcerOturum'), k && k.bes);
  const hafta = olcerCiz($('#olcerHafta'), k && k.hafta);
  if (oturum !== null || hafta !== null) satirlar.push('');
  if (oturum !== null) satir(t('Oturum (5 saat)'), k.bes, oturum);
  if (hafta !== null) satir(t('Bu hafta'), k.hafta, hafta);
  if (!k || !k.limit) satirlar.push('', t(k && k.hesap ? 'Bu hesabın limitleri, bu hesapla ilk mesaj gönderilince gelir.'
    : 'Limitler, panelde bir Claude oturumu açılınca gelir.'));
  else satirlar.push(t('Son güncelleme: {0}', new Date(k.zaman).toLocaleString(yerel(), { dateStyle: 'short', timeStyle: 'short' })));
  $('#kullanim').title = satirlar.join('\n') + '\n' + t('Tıkla: /usage');
}

// Oturum limiti %90'ı geçince (başka hesap ekliyse ve açık sohbet varsa) diğer hesaba geçmek önerilir.
// Her hesap ve her 5 saatlik dönem için bir kez sorulur.
function limitUyarisi(k) {
  const y = kullanilan(k && k.bes);
  const diger = ((durum.hesaplar && durum.hesaplar.liste) || []).filter((x) => x.id !== aktifHesapId() && x.eposta);
  if (y === null || y < 90 || !diger.length || !aktifOturum() || !$('#acilir').hidden) return;
  const anahtar = `${aktifHesapId()}:${k.bes.resets_at || ''}`;
  if (durum.limitUyarildi === anahtar) return;
  durum.limitUyarildi = anahtar;
  const r = $('#hesap').getBoundingClientRect();
  menuAc(r.left, r.top, [
    { baslik: t('Oturum limiti {0} doldu', yuzde(y)) },
    { baslik: t('Limit dolmadan özetleyip diğer hesaba geçebilirsin') }, '-',
    ...diger.map((x) => ({ etiket: t('{0} hesabına geç', x.eposta), ikon: 'kullanici', fn: () => hesapDegistir(x.id) })),
    { etiket: t('Şimdi değil'), ikon: 'kapat', fn: () => {} },
  ], null, true);
}

function hesapMenusu() {
  const r = $('#hesap').getBoundingClientRect();
  const h = durum.hesap;
  const oturum = aktifOturum();
  const gerekli = !!h && (!h.girisli || !!durum.girisGerekli);
  // Giriş ve çıkış oturum gerektirmez (`claude auth …`); durum ve kullanım açık bir oturumda çalışır
  const hl = (durum.hesaplar && durum.hesaplar.liste) || [];
  const aktif = aktifHesapId();
  // Hesaplar: her biri kendi girişini saklar; tıklanınca açık sohbetler o hesapla kaldığı yerden sürer
  const hesapOgeleri = hl.length > 1 || (hl.length === 1 && aktif) ? [{ baslik: t('Hesaplar') },
    ...hl.map((x) => ({ etiket: (x.eposta || t('Giriş yapılmamış hesap')) + (x.id === aktif ? '  ✓' : ''), ikon: 'kullanici',
      fn: () => (x.id === aktif ? null : hesapDegistir(x.id)) })), '-'] : [];
  const ogeler = h
    ? [{ baslik: h.eposta }, '-',
      ...(gerekli ? [{ etiket: t('Yeniden giriş yap'), ikon: 'giris', fn: () => girisBaslat(aktif) }, '-'] : []),
      { etiket: t('Hesap durumu'), ikon: 'bilgi', fn: () => komutCalistir('status'), pasif: !oturum },
      { etiket: t('Kullanım ve limitler'), ikon: 'saat', fn: () => komutCalistir('usage'), pasif: !oturum },
      '-', ...hesapOgeleri,
      { etiket: t('Hesap ekle'), ikon: 'arti', fn: hesapEkle },
      ...(aktif ? [{ etiket: t('Bu hesabı listeden kaldır'), ikon: 'sil', fn: () => hesapKaldir(aktif) }]
        : [{ etiket: t('Çıkış yap'), ikon: 'cikis', fn: cikisYap }]),
      '-',
      { etiket: t('Bilgiyi yenile'), ikon: 'yenile', fn: hesapYukle }]
    : [{ baslik: t('Claude Code hesabına bağlı değil') },
      { etiket: t('Giriş yap'), ikon: 'giris', fn: () => girisBaslat(aktif) },
      '-', ...hesapOgeleri,
      ...(aktif ? [{ etiket: t('Bu hesabı listeden kaldır'), ikon: 'sil', fn: () => hesapKaldir(aktif) }] : []),
      { etiket: t('Bilgiyi yenile'), ikon: 'yenile', fn: hesapYukle }];
  menuAc(r.left, r.top, ogeler, null, true);
}

function aktifHesapId() { return (durum.hesaplar && durum.hesaplar.aktif) || ''; }

async function girisBaslat(hesap, yeni = false) {
  // Önce hangi tarayıcıda giriş yapılacağı sorulur (bilgisayarda kurulu olanlar; varsayılana kendiliğinden gidilmez)
  let liste = [];
  try { liste = await window.panel.tarayicilar(); } catch { /* bulunamadı */ }
  if (!liste.length) { girisYap('', hesap, yeni); return; }
  const r = $('#hesap').getBoundingClientRect();
  menuAc(r.left, r.top, [{ baslik: t('Hangi tarayıcıda giriş yapılsın?') },
    ...liste.map((b) => ({ etiket: b.varsayilan ? t('{0} (varsayılan)', b.ad) : b.ad, ikon: 'kure', fn: () => girisYap(b.exe, hesap, yeni) }))], null, true);
}

async function girisYap(tarayici, hesap = '', yeni = false) {
  // Giriş ayrı bir sekmede `claude auth login` ile yapılır; seçilen tarayıcı açılır, bitince sekme kapanır
  await oturumAc(await window.panel.ev(), { giris: true, tarayici, hesap, yeniHesap: yeni });
  bildir(t(yeni ? 'Tarayıcıda yeni hesapla giriş yap' : 'Tarayıcıda giriş yap; bitince açık oturumları yeniden başlat'));
}

// ============================================================ hesap ekleme / değiştirme
async function hesapEkle() {
  const id = await window.panel.hesapEkle();
  await hesapYukle();
  girisBaslat(id, true);
}

// Yeni hesabın giriş sekmesi bitti: giriş olduysa o hesaba geçmek istenip istenmediği sorulur, olmadıysa kaldırılır
async function yeniHesapGirisi(id) {
  await hesapYukle();
  const x = ((durum.hesaplar && durum.hesaplar.liste) || []).find((y) => y.id === id);
  if (!x || !x.eposta) {
    await window.panel.hesapKaldir(id);
    await hesapYukle();
    bildir(t('Giriş yapılmadı, hesap eklenmedi'), true);
    return;
  }
  hesapDegistir(id, t('{0} eklendi', x.eposta));
}

async function hesapKaldir(id) {
  const x = ((durum.hesaplar && durum.hesaplar.liste) || []).find((y) => y.id === id);
  await window.panel.hesapKaldir(id);
  await kaydet({ aktifHesap: '' });
  await hesapYukle();
  kullanimYukle();
  bildir(t('{0} listeden kaldırıldı', (x && x.eposta) || t('Hesap')));
}

// Hesap değiştirme: açık sohbet yoksa yalnızca seçilir. Varsa sorulur: önce /compact ile özetlenip mi
// (yeni hesapta önbellek yoktur, ilk mesajda tüm bağlam yeniden işlenir; özet bunu küçültür) yoksa olduğu gibi mi.
async function hesapDegistir(id, baslik) {
  const x = ((durum.hesaplar && durum.hesaplar.liste) || []).find((y) => y.id === id);
  const etiket = (x && x.eposta) || t('Hesap');
  const acik = durum.sekmeler.filter((s) => s.id && !s.bitti && !s.giris);
  if (!acik.length) {
    await kaydet({ aktifHesap: id });
    await hesapYukle();
    kullanimYukle();
    bildir(t('{0} hesabına geçildi', etiket));
    return;
  }
  let bilgi = [];
  try { bilgi = await window.panel.sekmeDurum(); } catch { /* yok */ }
  const mesgul = acik.some((s) => (bilgi.find((b) => b.id === s.id) || {}).mesgul);
  const limit = kullanilan(durum.kullanim && durum.kullanim.bes);
  const r = $('#hesap').getBoundingClientRect();
  menuAc(r.left, r.top, [
    ...(baslik ? [{ baslik }] : []),
    { baslik: t('{0} hesabına geç', etiket) },
    { baslik: t('{0} açık sohbet yeni hesapla kaldığı yerden sürecek', acik.length) },
    ...(mesgul ? [{ baslik: t('⚠ Çalışan bir iş var, yarıda kalacak') }] : []),
    '-',
    { etiket: t('Özetleyip geç (/compact)'), ikon: 'kivilcim', fn: () => hesabaGec(id, true), pasif: limit !== null && limit >= 99 },
    { etiket: t('Olduğu gibi geç'), ikon: 'ok', fn: () => hesabaGec(id, false) },
    { etiket: t('Vazgeç'), ikon: 'kapat', fn: () => {} },
  ], null, true);
}

async function hesabaGec(id, ozetle) {
  const acik = durum.sekmeler.filter((s) => s.id && !s.bitti && !s.giris);
  if (ozetle) {
    bildir(t('Sohbetler özetleniyor…'));
    await Promise.all(acik.map((s) => ozetBekle(s)));
  }
  let bilgi = [];
  try { bilgi = await window.panel.sekmeDurum(); } catch { /* yok */ }
  await kaydet({ aktifHesap: id });
  await hesapYukle();
  for (const s of acik) {
    if (!s.id || s.bitti) continue;
    const b = bilgi.find((y) => y.id === s.id) || {};
    await hesaplaYenidenBaslat(s, b.kayitVar ? b.oturum : '');
  }
  kullanimYukle();
  const x = ((durum.hesaplar && durum.hesaplar.liste) || []).find((y) => y.id === id);
  bildir(t('{0} hesabına geçildi', (x && x.eposta) || t('Hesap')));
}

// /compact gönderilir; Claude özeti bitirince SessionStart (compact) olayı gelir. Gelmezse (ör. limit dolu) 2 dk sonra geçilir.
function ozetBekle(s) {
  return new Promise((coz) => {
    const bitir = () => { clearTimeout(s.ozetT); s.ozetBitti = null; coz(); };
    s.ozetBitti = bitir;
    s.ozetT = setTimeout(bitir, 120000);
    window.panel.ptyYaz(s.id, '\x15');
    setTimeout(() => {
      window.panel.ptyYaz(s.id, '/compact');
      setTimeout(() => window.panel.ptyYaz(s.id, '\r'), 120);
    }, 30);
  });
}

// Sekmedeki Claude kapatılıp seçili hesapla aynı sohbete (--resume) dönülür
async function hesaplaYenidenBaslat(s, oturum) {
  const eski = s.id;
  s.id = null;                 // eski oturumun çıktısı ve kapanışı bu sekmeye yazılmasın
  window.panel.ptyKapat(eski);
  s.term.reset();
  s.term.write('\x1b[2m' + t('── Hesap değişti, sohbet kaldığı yerden sürüyor ──') + '\x1b[0m\r\n');
  await baslat(s, oturum);
}

async function cikisYap() {
  bildir(t('Çıkış yapılıyor…'));
  const ok = await window.panel.hesapCikis();
  durum.girisGerekli = false;
  await hesapYukle();
  bildir(t(ok ? 'Çıkış yapıldı' : 'Çıkış yapılamadı (hata.log)'), !ok);
}

// Terminal çıktısında giriş hatası görülürse hesap kartı "Giriş gerekli" olur
const GIRIS_HATASI = /Login expired(?:\x1b\[[0-9;]*m|[^\w\r\n])+Please run \/login|Not logged in(?:\x1b\[[0-9;]*m|[^\w\r\n])+Run \/login/i;
const GIRIS_TAMAM = /Login successful/i;
function girisIzle(d) {
  if (GIRIS_HATASI.test(d)) { if (!durum.girisGerekli) { durum.girisGerekli = true; hesapYukle(); } }
  else if (GIRIS_TAMAM.test(d) && durum.girisGerekli) { durum.girisGerekli = false; hesapYukle(); }
}

// ============================================================ son projeler
function sonEkle(p) {
  const son = [p, ...(durum.ayar.sonProjeler || []).filter((x) => !ayni(x, p))].slice(0, 8);
  kaydet({ sonProjeler: son });
  sonCiz();
}

// Yalnızca listeden çıkarır; klasöre ve sohbet geçmişine dokunmaz
function sonSil(p) {
  kaydet({ sonProjeler: (durum.ayar.sonProjeler || []).filter((x) => !ayni(x, p)) });
  sonCiz();
}

function sonCiz() {
  const son = durum.ayar.sonProjeler || [];
  const kutu = $('#sonProjeler');
  kutu.innerHTML = son.length ? '' : `<div class="son-bos">${t('Henüz proje açılmadı')}</div>`;
  for (const yol of son.slice(0, 6)) {
    const acik = durum.sekmeler.some((s) => ayni(s.cwd, yol) && !s.bitti);
    const b = document.createElement('button');
    b.className = 'son-oge';
    b.title = `${yol}\n${t("Tıkla: Claude'u bu klasörde başlat")}`;
    b.innerHTML = `${ikon('klasor', 16)}<span class="ad">${kacir(ad(yol))}</span>${acik ? '<span class="canli"></span>' : ''}` +
      `<span class="son-sil" title="${t('Listeden kaldır (klasör silinmez)')}">${ikon('kapat', 12)}</span>`;
    b.onclick = (e) => { if (e.target.closest('.son-sil')) sonSil(yol); else oturumAc(yol); };
    kutu.appendChild(b);
  }
  const ks = $('#karsilamaSon');
  ks.innerHTML = son.length ? `<div class="ks-baslik">${t('Son projeler')}</div>` : '';
  for (const yol of son.slice(0, 4)) {
    const b = document.createElement('button');
    b.className = 'ks-oge';
    b.innerHTML = `<span class="ks-ikon">${ikon('klasor', 18)}</span><span class="ks-yazi"><b>${kacir(ad(yol))}</b>` +
      `<span class="ks-yol">${kacir(yol)}</span></span><span class="ks-baslat">${t('Başlat →')}</span>`;
    b.onclick = () => oturumAc(yol);
    ks.appendChild(b);
  }
}

// ============================================================ modeller
function modelleriCiz() {
  const kutu = $('#modeller');
  kutu.innerHTML = '';
  for (const m of MODELLER) {
    const b = document.createElement('button');
    const secili = durum.model === m.id;
    b.className = 'model' + (secili ? ' secili' : '');
    b.innerHTML = `<span class="m-ikon">${ikon(m.id ? 'kivilcim' : 'ayar', 15)}</span>` +
      `<span class="m-yazi"><b>${kacir(m.id ? m.ad : t(m.ad))}</b><small>${kacir(t(m.alt))}</small></span>` +
      (secili ? `<span class="m-rozet">${t('Seçili')}</span>` : '');
    b.title = m.id ? `/model ${m.id}` : '/model default';
    b.onclick = () => modelSec(m);
    kutu.appendChild(b);
  }
  const m = MODELLER.find((x) => x.id === durum.model);
  $('#modelAdi').textContent = m && m.id ? m.ad.replace('Claude ', '') : t('Varsayılan');
  $('#durumModel').textContent = m && m.id ? m.ad : t('Varsayılan model');
}

// zorla: yenile düğmesi (önbelleği atlar). Seçili model eski bir sürümse aynı ailenin yenisine geçilir.
async function modelleriYukle(zorla) {
  const dugme = $('#modelYenile');
  dugme.disabled = true;
  dugme.classList.add('donuyor');
  try {
    const eski = new Set(MODELLER.map((m) => m.id));
    const liste = await window.panel.modeller(zorla);
    MODELLER = [...liste.map((m) => ({ id: m.id, ad: m.ad, alt: AILE_ALT[m.aile] || 'Yeni model' })), VARSAYILAN_MODEL];
    const aile = /^claude-([a-z]+)-/.exec(durum.model || '');
    if (aile && !MODELLER.some((m) => m.id === durum.model)) {
      const yeni = MODELLER.find((m) => m.id.startsWith(`claude-${aile[1]}-`));
      durum.model = yeni ? yeni.id : '';
      kaydet({ model: durum.model });
    }
    modelleriCiz();
    if (zorla) {
      const yeniler = MODELLER.filter((m) => m.id && !eski.has(m.id));
      bildir(yeniler.length ? t('Yeni model: {0}', yeniler.map((m) => m.ad).join(', ')) : t('Modeller güncel'));
    }
  } catch {
    if (zorla) bildir(t('Modeller okunamadı'));
  } finally {
    dugme.disabled = false;
    dugme.classList.remove('donuyor');
  }
}

function modelSec(m) {
  durum.model = m.id;
  kaydet({ model: m.id });
  modelleriCiz();
  if (aktifOturum()) {
    komutGonder({ ad: 'model', parametre: false }, m.id || 'default');
    bildir(t('Model değiştirildi: {0}', m.id ? m.ad : t(m.ad)));
  } else {
    bildir(t('Yeni oturumlar {0} ile başlayacak', m.id ? m.ad : t(m.ad)));
  }
}

// ============================================================ projeler gezgini
async function kokSec() {
  const p = await window.panel.klasorSec();
  if (!p) return false;
  if (/onedrive/i.test(p)) { bildir(t('OneDrive klasörü seçilemez; yerel bir klasör seç.'), true); return false; }
  kaydet({ projeKoku: p });
  durum.proje.yol = p;
  projeCiz();
  ayarlariCiz();
  return true;
}

async function projeCiz() {
  const kutu = $('#projeGezgin');
  const kok = durum.ayar.projeKoku;
  $('#kokYazi').textContent = kok || t('Projeler klasörünü seç');
  if (!kok || !(await window.panel.klasorVar(kok))) {
    kutu.innerHTML = `<div class="bos-durum"><span class="bd-ikon">${ikon('projeler', 26)}</span>` +
      `<b>${t('Projeler klasörünü seç')}</b><span>${kacir(t('Projelerini tuttuğun ana klasörü göster (ör. E:\\Projeler). '))}` +
      `${t("Sonra buradan klasörlere girip yeni proje oluşturabilir, Claude'u başlatabilirsin.")}</span>` +
      `<button class="btn birincil" id="kokSecBtn">${ikon('klasorAc', 16)}${t('Klasörü seç')}</button></div>`;
    $('#kokSecBtn').onclick = kokSec;
    return;
  }
  if (!durum.proje.yol || !durum.proje.yol.toLowerCase().startsWith(kok.toLowerCase()) || !(await window.panel.klasorVar(durum.proje.yol))) {
    durum.proje.yol = kok;
  }
  gezginCiz(kutu, 'proje', kok, durum.proje.yol);
}

async function dosyaCiz() {
  const kutu = $('#dosyaGezgin');
  const s = aktifOturum() || durum.aktif;
  const kok = s && s.cwd;
  if (!kok) {
    kutu.innerHTML = `<div class="bos-durum"><span class="bd-ikon">${ikon('dosyalar', 26)}</span>` +
      `<b>${t('Açık proje yok')}</b><span>${t('Bir proje açınca klasördeki dosyalar burada listelenir; tıklayarak mesajına eklersin.')}</span></div>`;
    return;
  }
  if (!ayni(durum.dosya.kok, kok)) durum.dosya = { kok, yol: kok, gecmis: [] };
  gezginCiz(kutu, 'dosya', kok, durum.dosya.yol);
}

async function gezginCiz(kutu, mod, kok, yol) {
  const veri = await window.panel.klasorListele(yol);
  if (!veri) { bildir(t('Klasör açılamadı'), true); return; }
  const gizli = !!durum.ayar.gizliGoster;
  const ogeler = veri.ogeler.filter((o) => gizli || !o.gizli);
  const klasorler = ogeler.filter((o) => o.klasor);
  const dosyalar = ogeler.filter((o) => !o.klasor);
  kutu.innerHTML = '';

  // yol çubuğu (geri · kök → şu anki klasör)
  const cubuk = document.createElement('div');
  cubuk.className = 'yol-cubugu';
  const st = mod === 'proje' ? durum.proje : durum.dosya;
  const git = (p, geriDon) => {
    if (!geriDon && !ayni(p, st.yol)) { st.gecmis.push(st.yol); if (st.gecmis.length > 50) st.gecmis.shift(); }
    st.yol = p;
    (mod === 'proje' ? projeCiz : dosyaCiz)();
  };
  const geriBtn = document.createElement('button');
  geriBtn.className = 'yc-dug';
  geriBtn.innerHTML = ikon('geri', 14);
  geriBtn.title = t('Geri');
  geriBtn.disabled = !st.gecmis.length;
  geriBtn.onclick = () => { if (st.gecmis.length) git(st.gecmis.pop(), true); };
  cubuk.appendChild(geriBtn);
  // Dosyalar'da proje klasörünün dışına çıkılabilir; o zaman yol sürücü kökünden gösterilir
  const icinde = yol.toLowerCase().startsWith(kok.replace(/[\\/]+$/, '').toLowerCase());
  const taban = icinde ? kok : yol.split(/[\\/]/)[0] + '\\';
  if (!icinde) {
    const evBtn = document.createElement('button');
    evBtn.className = 'yc-dug';
    evBtn.innerHTML = ikon('ev', 14);
    evBtn.title = t('Proje klasörüne dön:\n{0}', kok);
    evBtn.onclick = () => git(kok);
    cubuk.appendChild(evBtn);
  }
  const parcalar = yol.slice(taban.replace(/[\\/]+$/, '').length).split(/[\\/]/).filter(Boolean);
  const kokBtn = document.createElement('button');
  kokBtn.textContent = ad(taban);
  kokBtn.title = taban;
  kokBtn.onclick = () => git(taban);
  cubuk.appendChild(kokBtn);
  let birikim = taban;
  for (const p of parcalar) {
    birikim = birlestir(birikim, p);
    cubuk.insertAdjacentHTML('beforeend', '<span class="ayirici">›</span>');
    const b = document.createElement('button');
    b.textContent = p;
    const hedef = birikim;
    b.onclick = () => git(hedef);
    cubuk.appendChild(b);
  }
  kutu.appendChild(cubuk);

  const liste = document.createElement('div');
  liste.className = 'gez-liste';
  kutu.appendChild(liste);

  if (mod === 'proje' && durum.proje.yeni) {
    const y = document.createElement('div');
    y.className = 'gez-yeni';
    y.innerHTML = `<span class="g-ikon">${ikon('klasorArti', 17)}</span><input placeholder="${t('Yeni proje klasörünün adı')}" maxlength="120">`;
    liste.appendChild(y);
    const inp = y.querySelector('input');
    setTimeout(() => inp.focus(), 0);
    inp.onkeydown = async (e) => {
      if (e.key === 'Escape') { durum.proje.yeni = false; projeCiz(); }
      if (e.key === 'Enter' && inp.value.trim()) {
        try {
          const p = await window.panel.klasorOlustur(yol, inp.value.trim());
          durum.proje.yeni = false;
          durum.proje.yol = p;
          bildir(t('"{0}" oluşturuldu — Claude\'u burada başlatabilirsin', ad(p)));
          projeCiz();
        } catch (err) {
          bildir(String(err.message || err).replace(/^Error invoking remote method '[^']+': (Error: )?/, ''), true);
        }
      }
    };
  }

  if (veri.ust && (mod === 'dosya' || !ayni(yol, kok))) {
    const b = document.createElement('button');
    b.className = 'gez-oge klasor';
    b.innerHTML = `<span class="g-ikon">${ikon('geri', 17)}</span><span class="g-ad">${t('Üst klasör')}</span>`;
    b.onclick = () => git(veri.ust);
    liste.appendChild(b);
  }

  for (const o of klasorler) {
    const p = birlestir(yol, o.ad);
    const b = document.createElement('div');
    b.className = 'gez-oge klasor' + (o.gizli ? ' gizli' : '');
    b.setAttribute('role', 'button');
    b.innerHTML = `<span class="g-ikon">${ikon('klasor', 17)}</span><span class="g-ad">${kacir(o.ad)}</span>` +
      `<span class="g-bilgi">${zaman(o.zaman)}</span>` +
      `<button class="g-gezgin" title="${kacir(t("Gezgin'de aç"))}">${ikon('klasorAc', 14)}</button>` +
      (mod === 'proje' ? `<button class="g-baslat" title="${kacir(t("Claude'u bu klasörde başlat"))}">${ikon('oynat', 11)}${t('Başlat')}</button>`
        : `<button class="g-baslat" title="${t('Klasörü mesaja ekle')}">${ikon('atac', 11)}${t('Ekle')}</button>`);
    b.onclick = (e) => {
      if (e.target.closest('.g-gezgin')) { window.panel.klasorAc(p); return; }
      if (e.target.closest('.g-baslat')) { if (mod === 'proje') oturumAc(p); else ekle([p]); return; }
      git(p);
    };
    if (mod === 'dosya') suruklenebilir(b, p);
    liste.appendChild(b);
  }

  if (mod === 'dosya') {
    for (const o of dosyalar) {
      const p = birlestir(yol, o.ad);
      const b = document.createElement('div');
      b.className = 'gez-oge' + (o.gizli ? ' gizli' : '');
      b.setAttribute('role', 'button');
      b.title = t('Tıkla: mesaja ekle');
      b.innerHTML = `<span class="g-ikon">${ikon(RESIM.test(o.ad) ? 'resim' : 'dosya', 17)}</span>` +
        `<span class="g-ad">${kacir(o.ad)}</span><span class="g-bilgi">${boyut(o.boyut)}</span>` +
        `<button class="g-baslat">${ikon('atac', 11)}${t('Ekle')}</button>`;
      b.onclick = () => ekle([p]);
      suruklenebilir(b, p);
      liste.appendChild(b);
    }
  } else if (dosyalar.length) {
    liste.insertAdjacentHTML('beforeend', `<div class="bos">${t('{0} dosya · proje klasörleri üstte', dosyalar.length)}</div>`);
  }
  if (!klasorler.length && !(mod === 'dosya' && dosyalar.length) && !(mod === 'proje' && durum.proje.yeni)) {
    liste.insertAdjacentHTML('beforeend', `<div class="bos">${t(mod === 'proje' ? 'Bu klasörde alt klasör yok.' : 'Klasör boş.')}</div>`);
  }

  if (mod === 'proje') {
    const alt = document.createElement('div');
    alt.className = 'gez-alt';
    alt.innerHTML = `<button class="btn" id="gYeni">${ikon('klasorArti', 16)}${t('Yeni klasör')}</button>` +
      `<button class="btn birincil" id="gBaslat">${ikon('oynat', 14)}${t('Burada başlat')}</button>`;
    kutu.appendChild(alt);
    alt.querySelector('#gYeni').onclick = () => { durum.proje.yeni = true; projeCiz(); };
    alt.querySelector('#gBaslat').onclick = () => oturumAc(yol);
    alt.querySelector('#gBaslat').title = t("Claude'u bu klasörde başlat:\n{0}", yol);
  } else {
    const alt = document.createElement('div');
    alt.className = 'gez-alt';
    alt.innerHTML = `<button class="btn" id="dGezgin">${ikon('klasorAc', 16)}${t("Gezgin'de aç")}</button>` +
      `<button class="btn" id="dSec">${ikon('atac', 16)}${t('Başka dosya ekle…')}</button>`;
    kutu.appendChild(alt);
    alt.querySelector('#dGezgin').onclick = () => window.panel.klasorAc(yol);
    alt.querySelector('#dSec').onclick = dosyaEkleDiyalog;
  }
}

function suruklenebilir(el, p) {
  el.draggable = true;
  el.addEventListener('dragstart', (e) => {
    e.dataTransfer.setData('application/x-claude-panel-yol', p);
    e.dataTransfer.effectAllowed = 'copy';
  });
}

function yeniProje() {
  gorunumSec('projeler');
  if (!durum.ayar.projeKoku) { kokSec().then((ok) => { if (ok) { durum.proje.yeni = true; projeCiz(); } }); return; }
  durum.proje.yeni = true;
  projeCiz();
}

function projeAc() {
  gorunumSec('projeler');
}

async function baskaKlasor() {
  const p = await window.panel.klasorSec();
  if (p) oturumAc(p);
}

// ============================================================ çıktılar (apk, exe, kurulum dosyaları)
const KURULUM = /(setup|kurulum|installer|install)/i;

async function ciktilariTara() {
  if (ciktilariTara.suruyor) return;
  ciktilariTara.suruyor = true;
  if (!durum.ciktilar) $('#ciktiListe').innerHTML = `<div class="bos">${t('Projeler taranıyor…')}</div>`;
  try {
    const kok = durum.ayar.projeKoku;
    const projeler = [...(kok ? await window.panel.projeKlasorleri(kok) : []), ...(durum.ayar.sonProjeler || [])];
    durum.ciktilar = await window.panel.ciktilar(projeler);
    $('#ciktiSayi').textContent = durum.ciktilar.length || '';
    ciktilariCiz();
  } finally {
    ciktilariTara.suruyor = false;
  }
}

function ciktiUygun(c) {
  const f = durum.ciktiFiltre || '';
  if (!f) return true;
  if (f === 'APK') return c.tur === 'APK' || c.tur === 'AAB';
  if (f === 'kurulum') return /^MSIX?$/.test(c.tur) || KURULUM.test(c.ad);
  return c.tur === f;
}

function ciktilariCiz() {
  const kutu = $('#ciktiListe');
  kutu.innerHTML = '';
  // İlk 6 proje kartı gösterilir; kalanlar son kartın altındaki "Diğer çıktıları göster" düğmesiyle açılır.
  const uygun = (durum.ciktilar || []).map((p) => ({ p, cs: p.ciktilar.filter(ciktiUygun) })).filter((x) => x.cs.length);
  const gosterilen = durum.ciktiHepsi ? uygun : uygun.slice(0, 6);
  for (const { p, cs } of gosterilen) {
    const en = cs[0];
    const kart = document.createElement('div');
    kart.className = 'cikti-kart';
    const ust = document.createElement('button');
    ust.className = 'cikti-ust';
    ust.title = t('{0}\nTıkla: klasörünü aç', en.yol);
    ust.innerHTML = `<span class="c-ikon">${ikon(/^(APK|AAB)$/.test(en.tur) ? 'android' : en.tur === 'PDF' ? 'dosya' : 'paket', 17)}</span>` +
      `<span class="c-yazi"><span class="c-proje">${kacir(ad(p.proje))}</span>` +
      `<span class="c-alt">${kacir(en.ad)} · ${zaman(en.zaman)}</span></span><span class="c-ac">${t('Klasörü aç →')}</span>`;
    ust.onclick = () => window.panel.dosyaGoster(en.yol);
    kart.appendChild(ust);
    for (const c of cs.slice(0, 4)) {
      // Satır: ada tıklayınca klasörü açılır; yanındaki "Yükle" kurar (exe/msi çalışır, apk telefona adb ile)
      const satir = document.createElement('div');
      satir.className = 'cikti-oge';
      const b = document.createElement('button');
      b.className = 'co-ac';
      b.title = t('{0}\nTıkla: klasörünü aç', c.yol);
      b.innerHTML = `<span class="tur ${c.tur}">${c.tur}</span><span class="co-ad">${kacir(c.ad)}` +
        `<span class="co-klasor"> · ${kacir(c.klasor)}</span></span>` +
        `<span class="co-bilgi">${boyut(c.boyut)} · ${zaman(c.zaman)}</span>`;
      b.onclick = () => window.panel.dosyaGoster(c.yol);
      satir.appendChild(b);
      if (/^(EXE|MSI|MSIX|APPX|APK|PDF)$/.test(c.tur)) {
        // PDF varsayılan görüntüleyicide açılır; diğerleri kurulur
        const pdf = c.tur === 'PDF';
        const etiket = t(pdf ? 'Aç' : 'Yükle');
        const y = document.createElement('button');
        y.className = 'co-yukle';
        y.textContent = etiket;
        y.title = pdf ? t('PDF\'i aç') : c.tur === 'APK' ? t('Bağlı Android telefona yükle (adb)') : t('Kurulumu / uygulamayı çalıştır');
        y.onclick = async () => {
          y.disabled = true;
          if (!pdf) y.textContent = t('Yükleniyor…');
          try {
            const r = await window.panel.ciktiYukle(c.yol);
            if (!pdf || !r.ok) bildir(`${c.ad}: ${r.mesaj}`, !r.ok);
          } finally { y.disabled = false; y.textContent = etiket; }
        };
        satir.appendChild(y);
      }
      kart.appendChild(satir);
    }
    kutu.appendChild(kart);
  }
  if (uygun.length > 6) {
    const d = document.createElement('button');
    d.className = 'cikti-daha cikti-diger';
    d.textContent = durum.ciktiHepsi ? t('Daha az göster') : t('Diğer çıktıları göster ({0})', uygun.length - 6);
    d.onclick = () => { durum.ciktiHepsi = !durum.ciktiHepsi; ciktilariCiz(); };
    kutu.appendChild(d);
  }
  if (!kutu.children.length) {
    kutu.innerHTML = `<div class="bos-durum"><span class="bd-ikon">${ikon('paket', 26)}</span><b>${t('Çıktı bulunamadı')}</b>` +
      `<span>${t('Bir projeyi derleyince (apk, exe, kurulum) ya da PDF hazırlatınca burada görünür. Projeler klasöründeki ve son açılan projeler taranır.')}</span></div>`;
  }
}

// ============================================================ komutlar
async function komutlariYukle() {
  const s = durum.aktif;
  try { durum.komutlar = await window.panel.komutlar(s && s.cwd); } catch { durum.komutlar = []; }
  $('#komutSayi').textContent = durum.komutlar.length || '';
  const kutu = $('#hizli');
  kutu.innerHTML = '';
  for (const a of HIZLI) {
    const k = durum.komutlar.find((x) => x.ad === a) || { ad: a, parametre: false, aciklama: '' };
    const b = document.createElement('button');
    b.className = 'cip';
    b.textContent = '/' + a;
    b.title = komutAciklama(k);
    b.onclick = () => komutGonder(k);
    kutu.appendChild(b);
  }
  listeCiz();
}

function gorunenler() {
  const q = $('#ara').value.trim().toLocaleLowerCase('tr').replace(/^\//, '');
  if (!q) return durum.komutlar;
  return durum.komutlar.filter((k) => k.ad.toLocaleLowerCase('tr').includes(q) ||
    komutAciklama(k).toLocaleLowerCase(yerel()).includes(q));
}

function listeCiz() {
  const kutu = $('#liste');
  const liste = gorunenler();
  const arama = !!$('#ara').value.trim();
  const kapali = new Set(durum.ayar.kapaliGruplar || []);
  kutu.innerHTML = '';
  if (!liste.length) {
    kutu.innerHTML = `<div class="bos">${t(durum.komutlar.length ? 'Eşleşen komut yok.' : 'Komut bulunamadı. Claude Code kurulu mu?')}</div>`;
    return;
  }
  if (durum.secim >= liste.length) durum.secim = liste.length - 1;
  let grup = null;
  let govde = null;
  liste.forEach((k, i) => {
    if (k.grup !== grup) {
      grup = k.grup;
      const adet = liste.filter((x) => x.grup === grup).length;
      const kapaliMi = !arama && kapali.has(grup);
      const b = document.createElement('button');
      b.className = 'grup-baslik' + (kapaliMi ? ' kapali' : '');
      b.innerHTML = `${ikon('ok', 12)}<span>${kacir(t(grup))}</span><span class="adet">${adet}</span>`;
      const g = grup;
      b.onclick = () => {
        const set = new Set(durum.ayar.kapaliGruplar || []);
        if (set.has(g)) set.delete(g); else set.add(g);
        kaydet({ kapaliGruplar: [...set] });
        listeCiz();
      };
      kutu.appendChild(b);
      govde = document.createElement('div');
      if (kapaliMi) govde.hidden = true;
      kutu.appendChild(govde);
    }
    const b = document.createElement('button');
    b.className = 'komut' + (i === durum.secim ? ' aktif' : '');
    b.title = t(k.parametre ? 'Terminale yazılır; devamını yazıp Enter\'a bas' : 'Tıkla: terminale yaz ve gönder');
    b.innerHTML = `<span class="kad">/${kacir(k.ad)}${k.parametre ? `<span class="etiket">${t('parametre')}</span>` : ''}</span>` +
      `<span class="kac">${kacir(komutAciklama(k))}</span>`;
    b.onclick = () => komutGonder(k);
    govde.appendChild(b);
  });
}

function komutCalistir(ad2) {
  const k = durum.komutlar.find((x) => x.ad === ad2) || { ad: ad2, parametre: false };
  komutGonder(k);
}

function komutGonder(k, arguman) {
  const s = aktifOturum();
  if (!s) { bildir(t('Önce bir proje açıp Claude\'u başlat')); return; }
  const metin = '/' + k.ad + (arguman ? ' ' + arguman : k.parametre ? ' ' : '');
  // Önce Claude'un istem satırını temizle (Ctrl+U), sonra yaz; Enter ayrı gider ki yapıştırma sanılmasın
  window.panel.ptyYaz(s.id, '\x15');
  setTimeout(() => {
    window.panel.ptyYaz(s.id, metin);
    if (!k.parametre || arguman) setTimeout(() => window.panel.ptyYaz(s.id, '\r'), 90);
  }, 30);
  if (k.parametre && !arguman) s.term.focus(); else $('#mesaj').focus();
}

// ============================================================ ayarlar
function ayarlariCiz() {
  $('#yaziBoyu').textContent = durum.ayar.yaziBoyutu || 14;
  $('#ayarKok').textContent = durum.ayar.projeKoku || t('Seçilmedi');
  $$('#dilSegment button').forEach((b) => b.classList.toggle('secili', b.dataset.d === dil));
  $('#gizliAnahtar').classList.toggle('acik', !!durum.ayar.gizliGoster);
  $('#bildirimAnahtar').classList.toggle('acik', durum.ayar.bildirimler !== false);
  window.panel.resimKoku().then((k) => { $('#ayarResim').textContent = k; });
  $$('#temaSegment button').forEach((b) => b.classList.toggle('secili', b.dataset.t === (durum.ayar.tema || 'sistem')));
}

function yaziBoyutu(fark) {
  const yeni = Math.min(24, Math.max(10, (durum.ayar.yaziBoyutu || 14) + fark));
  kaydet({ yaziBoyutu: yeni });
  $('#yaziBoyu').textContent = yeni;
  for (const s of durum.sekmeler) s.term.options.fontSize = yeni;
  sigdir();
}

// ============================================================ sekmeler / terminal
function aktifOturum() {
  const s = durum.aktif;
  return s && s.id && !s.bitti ? s : null;
}

async function oturumAc(cwd, { giris = false, tarayici = '', hesap = '', yeniHesap = false } = {}) {
  if (!cwd || !(await window.panel.klasorVar(cwd))) { bildir(t('Klasör bulunamadı'), true); return; }
  sonEkle(cwd);
  const el = document.createElement('div');
  el.className = 'term';
  $('#terminaller').appendChild(el);
  const term = new window.Terminal({
    fontFamily: '"Cascadia Mono", "Cascadia Code", Consolas, "SF Mono", Menlo, monospace',
    fontSize: durum.ayar.yaziBoyutu || 14,
    lineHeight: 1.15,
    cursorBlink: true,
    scrollback: 10000,
    theme: TERM_TEMA[durum.tema],
    windowsPty: { backend: 'conpty', buildNumber: 26200 },
  });
  const fit = new window.FitAddon.FitAddon();
  term.loadAddon(fit);
  term.loadAddon(new window.WebLinksAddon.WebLinksAddon((_e, url) => window.panel.disari(url, tarayici)));
  term.open(el);
  yolBagla(term, () => s.cwd);

  // giriş sekmesi belirtilen hesap için açılır; normal sekmeler her başlatıldığında seçili hesabı kullanır
  const s = { id: null, term, fit, el, cwd, bitti: false, giris, tarayici, girisHesap: hesap, yeniHesap };
  durum.sekmeler.push(s);
  sekmeGoster(s);
  await baslat(s);

  term.onData((d) => {
    if (s.bitti) { if (d === '\r') baslat(s); return; }
    window.panel.ptyYaz(s.id, d);
  });
  term.onResize(() => ptyBoyutla(s));
  term.attachCustomKeyEventHandler((e) => terminalTusu(e, s));
  el.addEventListener('contextmenu', async (e) => {
    e.preventDefault();
    if (term.hasSelection()) {
      await window.panel.panoYaz(term.getSelection());
      term.clearSelection();
      bildir(t('Kopyalandı'));
    } else {
      terminaleYapistir(s);
    }
  });
  komutlariYukle();
  $('#mesaj').focus();
}

async function baslat(s, devam = '') {
  // Açılmadan önce terminalin gerçek boyutunu al: Claude ilk çizimi doğru ölçüyle yapsın
  const olcu = s.fit.proposeDimensions();
  if (olcu && olcu.cols && olcu.rows) s.term.resize(olcu.cols, olcu.rows);
  if (s.id) s.term.write('\r\n');
  const hesap = s.giris ? s.girisHesap || '' : aktifHesapId();
  const r = await window.panel.ptyAc({ cwd: s.cwd, model: durum.model, cols: s.term.cols, rows: s.term.rows, tema: durum.tema,
    giris: !!s.giris, tarayici: s.tarayici || '', hesap, devam });
  s.ptyCols = s.term.cols;
  s.ptyRows = s.term.rows;
  s.id = r.id;
  s.cwd = r.cwd;
  s.hesap = r.hesap;
  s.bitti = false;
  arayuzGuncelle();
}

// Ana süreç, hangi sekmenin görünür olduğunu bilir; görünen sekme için Windows bildirimi gösterilmez
function aktifBildir() {
  // ChatGPT / Gemini bölümündeyken Claude'un hiçbir sekmesi görünmez
  if ((document.documentElement.dataset.mod || 'claude') !== 'claude') { window.panel.aktifSekme(0); window.panel.webGorunur(false); return; }
  const web = $('#sag').classList.contains('web');
  window.panel.aktifSekme(!web && durum.aktif && durum.aktif.id ? durum.aktif.id : 0);
  window.panel.webGorunur(web);
}

function sekmeGoster(s) {
  durum.aktif = s;
  for (const x of durum.sekmeler) x.el.classList.toggle('aktif', x === s);
  sigdir();
  arayuzGuncelle();
  if (durum.gorunum === 'dosyalar') dosyaCiz();
}

function sekmeKapat(s) {
  if (s.id) window.panel.ptyKapat(s.id);
  s.term.dispose();
  s.el.remove();
  const i = durum.sekmeler.indexOf(s);
  durum.sekmeler.splice(i, 1);
  if (durum.aktif === s) {
    durum.aktif = durum.sekmeler[Math.max(0, i - 1)] || null;
    if (durum.aktif) sekmeGoster(durum.aktif);
  }
  arayuzGuncelle();
}

function yeniSekme() {
  const s = durum.aktif;
  if (s && s.cwd) oturumAc(s.cwd);
  else projeAc();
}

// Boyut değişiklikleri birleştirilir: ConPTY'ye arka arkaya boyut gitmesi Claude'un tam ekran çizimini bozar
function sigdir() {
  clearTimeout(sigdir.t);
  sigdir.t = setTimeout(() => {
    const s = durum.aktif;
    if (!s) return;
    const olcu = s.fit.proposeDimensions();
    if (!olcu || !olcu.cols || !olcu.rows) return;
    if (olcu.cols !== s.term.cols || olcu.rows !== s.term.rows) s.term.resize(olcu.cols, olcu.rows);
  }, 120);
}

function ptyBoyutla(s) {
  clearTimeout(s.boyutT);
  s.boyutT = setTimeout(() => {
    if (!s.id || s.bitti) return;
    if (s.ptyCols === s.term.cols && s.ptyRows === s.term.rows) return;
    s.ptyCols = s.term.cols;
    s.ptyRows = s.term.rows;
    window.panel.ptyBoyut(s.id, s.term.cols, s.term.rows);
  }, 150);
}

function arayuzGuncelle() {
  // sekmeler
  const kutu = $('#sekmeler');
  kutu.innerHTML = '';
  aktifBildir();
  for (const s of durum.sekmeler) {
    if (s === durum.aktif && !$('#sag').classList.contains('web')) s.isaret = null;
    const b = document.createElement('div');
    b.className = 'sekme' + (s === durum.aktif ? ' aktif' : '') + (s.bitti ? ' bitti' : '') + (s.isaret ? ' isaret-' + s.isaret : '');
    const he = ((durum.hesaplar && durum.hesaplar.liste) || []).find((x) => x.id === (s.hesap || ''));
    b.title = (s.cwd || '') + (he && he.eposta && durum.hesaplar.liste.length > 1 ? '\n' + he.eposta : '');
    b.innerHTML = `<span class="s-ikon">${ikon('terminal', 15)}</span><span class="sad">${kacir(ad(s.cwd) || 'Terminal')}</span>` +
      `<span class="skapat" title="${t('Kapat (Ctrl+Shift+W)')}">${ikon('kapat', 13)}</span>`;
    b.onclick = (e) => { if (e.target.closest('.skapat')) sekmeKapat(s); else sekmeGoster(s); };
    b.onauxclick = (e) => { if (e.button === 1) sekmeKapat(s); };
    kutu.appendChild(b);
  }
  // karşılama / mesaj kutusu
  const s = durum.aktif;
  const canli = aktifOturum();
  $('#karsilama').hidden = durum.sekmeler.length > 0;
  $('#mesaj').disabled = !canli;
  $('#gonderBtn').disabled = !canli;
  $('#ekleBtn').disabled = !canli;
  $('#mesaj').placeholder = t(canli ? 'Claude\'a bir şey sor…'
    : s && s.bitti ? 'Oturum kapandı — terminalde Enter ile yeniden başlat' : 'Önce bir proje açıp Claude\'u başlat');
  $('#durumNokta').classList.toggle('canli', !!canli);
  $('#durumYazi').textContent = t(!s ? 'Oturum yok' : s.bitti ? 'Oturum kapandı' : 'Claude Code çalışıyor');
  $('#durumYol').textContent = s && s.cwd ? s.cwd : '';
  sohbetTokenCiz($('#durumToken'), s && s.token, false);
  sonCiz();
}

async function terminaleYapistir(s) {
  const metin = await window.panel.panoOku();
  if (metin) { s.term.paste(metin); return; }
  const resim = await window.panel.panoResim();
  if (resim) { ekle([resim]); bildir(t('Panodaki resim mesaja eklendi')); }
}

function terminalTusu(e, s) {
  if (e.type !== 'keydown') return true;
  const k = e.key.toLowerCase();
  if (genelKisayol(e)) return false;
  if ((e.ctrlKey || (MAC_TUS && e.metaKey)) && !e.shiftKey && !e.altKey) {   // macOS: Cmd+C / Cmd+V
    if (k === 'c' && s.term.hasSelection()) {
      e.preventDefault();
      window.panel.panoYaz(s.term.getSelection());
      s.term.clearSelection();
      return false;
    }
    if (k === 'v') { e.preventDefault(); terminaleYapistir(s); return false; }
  }
  return true;
}

// ============================================================ mesaj kutusu
const mesaj = $('#mesaj');

function yukseklik() {
  mesaj.style.height = 'auto';
  mesaj.style.height = Math.min(220, mesaj.scrollHeight) + 'px';
}

function ekle(yollar) {
  if (!aktifOturum()) { bildir(t('Önce bir proje açıp Claude\'u başlat')); return; }
  for (const p of yollar) if (p && !durum.ekler.some((x) => ayni(x, p))) durum.ekler.push(p);
  eklerCiz();
  mesaj.focus();
}

function eklerCiz() {
  const kutu = $('#ekler');
  kutu.innerHTML = '';
  durum.ekler.forEach((p, i) => {
    const e = document.createElement('span');
    e.className = 'ek';
    e.title = p;
    e.innerHTML = `<span class="e-ikon">${ikon(RESIM.test(p) ? 'resim' : 'dosya', 14)}</span><span class="e-ad">${kacir(ad(p))}</span>` +
      `<button title="${t('Kaldır')}">${ikon('kapat', 12)}</button>`;
    e.querySelector('button').onclick = () => { durum.ekler.splice(i, 1); eklerCiz(); };
    kutu.appendChild(e);
  });
}

async function dosyaEkleDiyalog() {
  if (!aktifOturum()) { bildir(t('Önce bir proje açıp Claude\'u başlat')); return; }
  const s = durum.aktif;
  const yollar = await window.panel.dosyaSec(durum.dosya.yol || (s && s.cwd));
  if (yollar.length) ekle(yollar);
}

function gonder() {
  const s = aktifOturum();
  if (!s) return;
  const metin = mesaj.value.replace(/\s+$/, '');
  const yollar = durum.ekler.map((p) => (/\s/.test(p) ? `"${p}"` : p));
  const tam = [yollar.join(' '), metin].filter(Boolean).join(' ');
  if (!tam) { window.panel.ptyYaz(s.id, '\r'); return; }  // boş Enter: Claude'daki seçimi onayla
  if (/^\/\S/.test(tam) && !tam.includes('\n')) {
    window.panel.ptyYaz(s.id, tam);                        // komut: yazılmış gibi
  } else {
    s.term.paste(tam);                                     // metin: yapıştırma olarak (çok satır bozulmaz)
  }
  setTimeout(() => window.panel.ptyYaz(s.id, '\r'), 120);
  mesaj.value = '';
  durum.ekler = [];
  eklerCiz();
  yukseklik();
}

const YON = { ArrowUp: '\x1b[A', ArrowDown: '\x1b[B', ArrowRight: '\x1b[C', ArrowLeft: '\x1b[D', Escape: '\x1b' };

mesaj.addEventListener('input', yukseklik);
let ctrlXZaman = 0;
mesaj.addEventListener('keydown', (e) => {
  if (genelKisayol(e)) return;
  const s = aktifOturum();
  // Ctrl+X akorları (ör. "ctrl+x s send"): seçim yoksa Ctrl+X ve sonraki tuş doğrudan Claude'a gider
  if (s && Date.now() - ctrlXZaman < 2000 && e.key.length === 1 && !e.altKey) {
    ctrlXZaman = 0;
    e.preventDefault();
    const k = e.key.toLowerCase();
    window.panel.ptyYaz(s.id, e.ctrlKey && k >= 'a' && k <= 'z' ? String.fromCharCode(k.charCodeAt(0) - 96) : e.key);
    return;
  }
  if (s && e.ctrlKey && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'x' && mesaj.selectionStart === mesaj.selectionEnd) {
    e.preventDefault();
    ctrlXZaman = Date.now();
    window.panel.ptyYaz(s.id, '\x18');
    return;
  }
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); gonder(); return; }
  // Kutu boşken yön tuşları, Esc ve Tab doğrudan Claude'a gider (menü seçimi, geçmiş, iptal)
  if (s && !mesaj.value && !durum.ekler.length) {
    if (YON[e.key] && !e.ctrlKey && !e.altKey) { e.preventDefault(); window.panel.ptyYaz(s.id, YON[e.key]); return; }
    if (e.key === 'Tab') { e.preventDefault(); window.panel.ptyYaz(s.id, e.shiftKey ? '\x1b[Z' : '\t'); }
  }
});

mesaj.addEventListener('paste', async (e) => {
  const dosyalar = [...(e.clipboardData && e.clipboardData.files || [])];
  if (!dosyalar.length) return;                           // düz metin: normal yapıştırma
  e.preventDefault();
  const yollar = dosyalar.map((f) => window.panel.dosyaYolu(f)).filter(Boolean);
  if (yollar.length) { ekle(yollar); return; }
  const resim = await window.panel.panoResim();           // ekran görüntüsü gibi dosyası olmayan resim
  if (resim) { ekle([resim]); bildir(t('Resim mesaja eklendi')); }
});

// Sağ tık: seçili metin varsa menü, yoksa doğrudan yapıştır
mesaj.addEventListener('contextmenu', async (e) => {
  e.preventDefault();
  if (mesaj.disabled) return;
  const secili = mesaj.selectionStart !== mesaj.selectionEnd;
  if (secili) {
    menuAc(e.clientX, e.clientY, [
      { etiket: 'Kes', ikon: 'kopya', kisayol: 'Ctrl+X', fn: () => { kopyala(true); } },
      { etiket: 'Kopyala', ikon: 'kopya', kisayol: 'Ctrl+C', fn: () => kopyala(false) },
      { etiket: 'Yapıştır', ikon: 'pano', kisayol: 'Ctrl+V', fn: kutuyaYapistir },
      '-',
      { etiket: 'Tümünü seç', ikon: 'kivilcim', kisayol: 'Ctrl+A', fn: () => { mesaj.focus(); mesaj.select(); } },
      { etiket: 'Sil', ikon: 'sil', fn: () => { mesaj.setRangeText('', mesaj.selectionStart, mesaj.selectionEnd, 'end'); yukseklik(); } },
    ]);
  } else {
    kutuyaYapistir();
  }
});

async function kopyala(kes) {
  const t = mesaj.value.slice(mesaj.selectionStart, mesaj.selectionEnd);
  await window.panel.panoYaz(t);
  if (kes) { mesaj.setRangeText('', mesaj.selectionStart, mesaj.selectionEnd, 'end'); yukseklik(); }
}

async function kutuyaYapistir() {
  if (mesaj.disabled) return;
  const metin = await window.panel.panoOku();
  mesaj.focus();
  if (metin) {
    mesaj.setRangeText(metin, mesaj.selectionStart, mesaj.selectionEnd, 'end');
    yukseklik();
    return;
  }
  const resim = await window.panel.panoResim();
  if (resim) { ekle([resim]); bildir(t('Resim mesaja eklendi')); } else bildir(t('Pano boş'));
}

// sürükle-bırak: bilgisayardan veya Dosyalar listesinden
(() => {
  const kart = $('.terminal-kart');
  let sayac = 0;
  const uygun = (e) => e.dataTransfer && [...e.dataTransfer.types].some((t) => t === 'Files' || t === 'application/x-claude-panel-yol');
  kart.addEventListener('dragenter', (e) => { if (!uygun(e)) return; e.preventDefault(); sayac++; kart.classList.add('suruklu'); });
  kart.addEventListener('dragover', (e) => { if (uygun(e)) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } });
  kart.addEventListener('dragleave', () => { if (--sayac <= 0) { sayac = 0; kart.classList.remove('suruklu'); } });
  kart.addEventListener('drop', (e) => {
    e.preventDefault();
    sayac = 0;
    kart.classList.remove('suruklu');
    const ic = e.dataTransfer.getData('application/x-claude-panel-yol');
    const yollar = ic ? [ic] : [...e.dataTransfer.files].map((f) => window.panel.dosyaYolu(f)).filter(Boolean);
    if (yollar.length) ekle(yollar);
  });
  // pencerenin başka yerine bırakılan dosya sayfayı açmaya çalışmasın
  document.addEventListener('dragover', (e) => e.preventDefault());
  document.addEventListener('drop', (e) => e.preventDefault());
})();

// ============================================================ üst menüler
const MENULER = {
  dosya: () => [
    { etiket: 'Yeni proje oluştur…', ikon: 'klasorArti', kisayol: 'Ctrl+Shift+N', fn: yeniProje },
    { etiket: 'Proje aç…', ikon: 'klasorAc', kisayol: 'Ctrl+Shift+O', fn: projeAc },
    { etiket: 'Başka klasörde başlat…', ikon: 'klasor', fn: baskaKlasor },
    '-',
    { etiket: 'Yeni sekme', ikon: 'arti', kisayol: 'Ctrl+Shift+T', fn: yeniSekme },
    { etiket: 'Sekmeyi kapat', ikon: 'kapat', kisayol: 'Ctrl+Shift+W', fn: () => durum.aktif && sekmeKapat(durum.aktif), pasif: !durum.aktif },
    '-',
    { etiket: 'Dosya ekle…', ikon: 'atac', fn: dosyaEkleDiyalog, pasif: !aktifOturum() },
    { etiket: 'Klasörü Gezgin\'de aç', ikon: 'klasorAc', fn: () => durum.aktif && window.panel.klasorAc(durum.aktif.cwd), pasif: !durum.aktif },
  ],
  duzen: () => [
    { etiket: 'Yapıştır', ikon: 'pano', kisayol: 'Ctrl+V', fn: kutuyaYapistir, pasif: !aktifOturum() },
    { etiket: 'Mesajı tümüyle seç', ikon: 'kivilcim', kisayol: 'Ctrl+A', fn: () => { mesaj.focus(); mesaj.select(); }, pasif: !aktifOturum() },
    { etiket: 'Mesajı ve ekleri temizle', ikon: 'sil', fn: () => { mesaj.value = ''; durum.ekler = []; eklerCiz(); yukseklik(); } },
    '-',
    { etiket: 'Terminal seçimini kopyala', ikon: 'kopya', kisayol: 'Ctrl+C', fn: () => { const s = durum.aktif; if (s && s.term.hasSelection()) window.panel.panoYaz(s.term.getSelection()); } },
    { etiket: 'Terminalde tümünü seç', ikon: 'kivilcim', fn: () => durum.aktif && durum.aktif.term.selectAll(), pasif: !durum.aktif },
  ],
  gorunum: () => [
    { etiket: 'Koyu tema', ikon: 'ay', fn: () => temaSec('koyu') },
    { etiket: 'Açık tema', ikon: 'gunes', fn: () => temaSec('acik') },
    { etiket: 'Sistem teması', ikon: 'ayar', fn: () => temaSec('sistem') },
    '-',
    { etiket: 'Yazıyı büyüt', ikon: 'arti', kisayol: 'Ctrl+Shift++', fn: () => yaziBoyutu(1) },
    { etiket: 'Yazıyı küçült', ikon: 'eksi', kisayol: 'Ctrl+Shift+-', fn: () => yaziBoyutu(-1) },
    '-',
    { etiket: 'Komutlar', ikon: 'komut', kisayol: 'Ctrl+Shift+F', fn: () => { gorunumSec('komutlar'); $('#ara').focus(); } },
    { etiket: 'Dosyalar', ikon: 'dosyalar', fn: () => gorunumSec('dosyalar') },
  ],
  terminal: () => [
    { etiket: 'Yeni sekme', ikon: 'arti', kisayol: 'Ctrl+Shift+T', fn: yeniSekme },
    { etiket: 'Oturumu yeniden başlat', ikon: 'yenile', fn: yenidenBaslat, pasif: !durum.aktif },
    { etiket: 'Ekranı temizle', ikon: 'sil', fn: () => durum.aktif && durum.aktif.term.clear(), pasif: !durum.aktif },
    '-',
    { etiket: 'Yeni sohbet (/clear)', ikon: 'sohbet', fn: () => komutCalistir('clear'), pasif: !aktifOturum() },
    { etiket: 'Özetle (/compact)', ikon: 'kivilcim', fn: () => komutCalistir('compact'), pasif: !aktifOturum() },
    { etiket: 'Önceki konuşma (/resume)', ikon: 'saat', fn: () => komutCalistir('resume'), pasif: !aktifOturum() },
    { etiket: 'Claude\'u durdur (Esc)', ikon: 'kapat', fn: () => { const s = aktifOturum(); if (s) window.panel.ptyYaz(s.id, '\x1b'); }, pasif: !aktifOturum() },
  ],
  yardim: () => [
    { etiket: 'Claude Code yardımı (/help)', ikon: 'bilgi', fn: () => komutCalistir('help'), pasif: !aktifOturum() },
    { etiket: 'Kurulumu kontrol et (/doctor)', ikon: 'ayar', fn: () => komutCalistir('doctor'), pasif: !aktifOturum() },
    { etiket: 'Durum (/status)', ikon: 'bilgi', fn: () => komutCalistir('status'), pasif: !aktifOturum() },
    '-',
    { baslik: 'Kısayollar' },
    { etiket: 'Yeni sekme', kisayol: 'Ctrl+Shift+T', fn: yeniSekme },
    { etiket: 'Proje aç', kisayol: 'Ctrl+Shift+O', fn: projeAc },
    { etiket: 'Yeni proje', kisayol: 'Ctrl+Shift+N', fn: yeniProje },
    { etiket: 'Komut ara', kisayol: 'Ctrl+Shift+F', fn: () => { gorunumSec('komutlar'); $('#ara').focus(); } },
  ],
};

$$('[data-menu]').forEach((b) => {
  b.addEventListener('click', () => {
    if (menuAc.kaynak === b) { menuKapat(); return; }
    menuKapat();
    const r = b.getBoundingClientRect();
    menuAc(r.left, r.bottom + 6, MENULER[b.dataset.menu](), b);
  });
  b.addEventListener('mouseenter', () => {   // bir menü açıkken diğerinin üstüne gelince geçiş
    if (menuAc.kaynak && menuAc.kaynak !== b && menuAc.kaynak.dataset.menu) b.click();
  });
});

function yenidenBaslat() {
  const s = durum.aktif;
  if (!s) return;
  if (s.id && !s.bitti) window.panel.ptyKapat(s.id);
  s.bitti = true;
  s.term.reset();
  baslat(s);
}

// ============================================================ klavye
// macOS'ta kısayollar Cmd ile de çalışır (Ctrl terminalde Claude'a gider: Ctrl+C durdurur)
const MAC_TUS = /Mac/.test(navigator.platform);
function genelKisayol(e) {
  if (e.type !== 'keydown' || !(e.ctrlKey || (MAC_TUS && e.metaKey)) || !e.shiftKey || e.altKey) return false;
  const k = e.key.toLowerCase();
  const eylem = {
    t: yeniSekme,
    w: () => durum.aktif && sekmeKapat(durum.aktif),
    f: () => { gorunumSec('komutlar'); $('#ara').focus(); $('#ara').select(); },
    o: projeAc,
    n: yeniProje,
    '+': () => yaziBoyutu(1), '=': () => yaziBoyutu(1),
    '_': () => yaziBoyutu(-1), '-': () => yaziBoyutu(-1),
    tab: () => sekmeDegistir(-1),
  }[k];
  if (!eylem) return false;
  e.preventDefault();
  eylem();
  return true;
}

function sekmeDegistir(yon) {
  const n = durum.sekmeler.length;
  if (n < 2) return;
  const i = durum.sekmeler.indexOf(durum.aktif);
  sekmeGoster(durum.sekmeler[(i + yon + n) % n]);
}

document.addEventListener('keydown', (e) => {
  if (e.target.closest && e.target.closest('.xterm')) return;   // terminal kendi yakalıyor
  if (e.target === mesaj) return;
  if (genelKisayol(e)) return;
  if (e.ctrlKey && !e.shiftKey && e.key === 'Tab') { e.preventDefault(); sekmeDegistir(1); }
  if (e.key === 'Escape') menuKapat();
});

$('#ara').addEventListener('input', () => { durum.secim = $('#ara').value.trim() ? 0 : -1; listeCiz(); });
$('#ara').addEventListener('keydown', (e) => {
  const liste = gorunenler();
  if (e.key === 'ArrowDown') { e.preventDefault(); durum.secim = Math.min(liste.length - 1, durum.secim + 1); listeCiz(); kaydir(); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); durum.secim = Math.max(0, durum.secim - 1); listeCiz(); kaydir(); }
  else if (e.key === 'Enter') {
    e.preventDefault();
    const k = liste[Math.max(0, durum.secim)];
    if (k) { komutGonder(k); $('#ara').value = ''; durum.secim = -1; listeCiz(); }
  } else if (e.key === 'Escape') { $('#ara').value = ''; durum.secim = -1; listeCiz(); mesaj.focus(); }
});

function kaydir() {
  const el = $('#liste .komut.aktif');
  if (el) el.scrollIntoView({ block: 'nearest' });
}

// ============================================================ olaylar
window.panel.ptyVeri((id, d) => {
  if (window.aiPtyMi && aiPtyMi(id)) return;   // Codex / Gemini terminali (saglayici.js)
  const s = durum.sekmeler.find((x) => x.id === id);
  if (s) s.term.write(d);
  girisIzle(d);
});

window.panel.ptyBitti((id) => {
  const s = durum.sekmeler.find((x) => x.id === id);
  if (!s || s.bitti) return;
  s.bitti = true;
  // Giriş sekmesi bittiyse hesap bilgisini yenile; Enter ile normal Claude oturumu açılır
  if (s.giris) {
    s.giris = false;
    durum.girisGerekli = false;
    if (s.yeniHesap) { s.yeniHesap = false; yeniHesapGirisi(s.girisHesap); } else hesapYukle();
  }
  s.term.write('\r\n\x1b[2m' + t('── Oturum kapandı. Yeniden başlatmak için terminale tıklayıp Enter\'a bas. ──') + '\x1b[0m\r\n');
  arayuzGuncelle();
});

// Bildirimler: Claude bir sekmede işini bitirince ya da onay bekleyince (Windows bildirimini ana süreç gösterir)
window.panel.olay((o) => {
  const s = durum.sekmeler.find((x) => x.id === o.sekme);
  if (!s) return;
  if (o.tur === 'ozetlendi') { if (s.ozetBitti) s.ozetBitti(); return; }
  const onde = s === durum.aktif && !$('#sag').classList.contains('web') && document.hasFocus();
  if (!onde) s.isaret = o.tur;
  if (o.tur === 'bitti' && o.ciktilar && o.ciktilar.length) {
    bildir(t('{0} hazır: {1}', o.ciktilar[0].tur, o.ciktilar[0].ad));
    if (durum.ciktilar) ciktilariTara();
  }
  arayuzGuncelle();
});
// Sohbet tokenleri: iş sürerken güncellenir, bitince son sayı kalır
window.panel.sohbetToken((x) => {
  const s = durum.sekmeler.find((y) => y.id === x.sekme);
  if (!s) return;
  s.token = x;
  if (s === durum.aktif) sohbetTokenCiz($('#durumToken'), x, false);
});

window.panel.git((h) => {
  if (h.ai) return;   // ChatGPT / Gemini bildirimi: saglayici.js karşılar
  if (window.aiModSec) aiModSec('claude');
  if (h.web) { webGoster(true); return; }
  const s = durum.sekmeler.find((x) => x.id === h.sekme);
  if (!s) return;
  if ($('#sag').classList.contains('web')) webGoster(false);
  sekmeGoster(s);
  setTimeout(() => mesaj.focus(), 50);
});

new ResizeObserver(sigdir).observe($('#terminaller'));

// ============================================================ sütun genişlikleri (sürükle-bırak)
const SUTUN = {
  nav: { degisken: '--nav-gen', anahtar: 'navGenislik', varsayilan: 224, min: 170, max: 420 },
  orta: { degisken: '--orta-gen', anahtar: 'ortaGenislik', varsayilan: 340, min: 260, max: 900 },
};
const SAG_MIN = 420;

function sutunGenislik(ad) {
  const v = parseFloat(getComputedStyle($('.duzen')).getPropertyValue(SUTUN[ad].degisken));
  return Number.isFinite(v) ? v : SUTUN[ad].varsayilan;
}

// Terminal en az SAG_MIN kalacak şekilde sınırlar (3 sütun + 2 boşluk + kenar dolgusu = 48px)
function sutunAyarla(ad, px) {
  const c = SUTUN[ad];
  const diger = ad === 'nav' ? sutunGenislik('orta') : sutunGenislik('nav');
  const sigan = $('.duzen').clientWidth - 48 - diger - SAG_MIN;
  const g = Math.round(Math.max(c.min, Math.min(c.max, sigan, px)));
  $('.duzen').style.setProperty(c.degisken, g + 'px');
  return g;
}

function sutunlariYukle() {
  for (const ad of Object.keys(SUTUN)) {
    const v = durum.ayar[SUTUN[ad].anahtar];
    if (Number.isFinite(v)) sutunAyarla(ad, v);
  }
}

for (const [ad, id] of [['nav', '#ayiriciNav'], ['orta', '#ayiriciOrta']]) {
  const el = $(id);
  el.onpointerdown = (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    el.setPointerCapture(e.pointerId);
    el.classList.add('surukleniyor');
    document.body.classList.add('boyutlaniyor');
    const x0 = e.clientX, g0 = sutunGenislik(ad);
    el.onpointermove = (m) => sutunAyarla(ad, g0 + m.clientX - x0);
    el.onpointerup = el.onpointercancel = () => {
      el.onpointermove = el.onpointerup = el.onpointercancel = null;
      el.classList.remove('surukleniyor');
      document.body.classList.remove('boyutlaniyor');
      kaydet({ [SUTUN[ad].anahtar]: sutunGenislik(ad) });
    };
  };
  el.ondblclick = () => {
    $('.duzen').style.removeProperty(SUTUN[ad].degisken);
    kaydet({ [SUTUN[ad].anahtar]: null });
  };
}
window.addEventListener('focus', () => { hesapYukle(); kullanimYukle(); yenilemeCiz(); arayuzGuncelle(); });

$$('.nav-oge').forEach((b) => { b.onclick = () => gorunumSec(b.dataset.gorunum); });
$('#hesap').onclick = hesapMenusu;
$('#yenileme').onclick = yenilemeMenusu;
$('#yenileme').onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); yenilemeMenusu(); } };
$('#yenilemeSec').onchange = async (e) => { await kaydet({ yenilemeTarihi: e.target.value || null }); yenilemeCiz(); };
$('#kullanim').onclick = () => (aktifOturum() ? komutCalistir('usage') : bildir(t('Kullanım ayrıntısı için önce bir oturum başlat')));
$('#temaBtn').onclick = () => temaSec(durum.tema === 'koyu' ? 'acik' : 'koyu');
document.querySelectorAll('.pd').forEach((b) => { b.onclick = () => panel.pencere(b.dataset.islem); });
$('#ayarBtn').onclick = () => {
  if (window.aiModSec && document.documentElement.dataset.mod !== 'claude') aiModSec('claude');
  if ($('.duzen').classList.contains('orta-gizli')) ortaGizle(false);
  gorunumSec('ayarlar');
};
$('#btnTemizle').onclick = () => komutCalistir('clear');
$('#btnYeniSohbet').onclick = yeniSekme;
$('#btnDaha').onclick = (e) => {
  const r = e.currentTarget.getBoundingClientRect();
  menuAc(r.left - 180, r.bottom + 6, [
    { etiket: 'Konuşmayı özetle (/compact)', ikon: 'kivilcim', fn: () => komutCalistir('compact') },
    { etiket: 'Önceki konuşma (/resume)', ikon: 'saat', fn: () => komutCalistir('resume') },
    { etiket: 'Geri al (/rewind)', ikon: 'geri', fn: () => komutCalistir('rewind') },
    { etiket: 'Bağlam doluluğu (/context)', ikon: 'bilgi', fn: () => komutCalistir('context') },
    { etiket: 'Dışa aktar (/export)', ikon: 'dosya', fn: () => komutCalistir('export') },
  ]);
};
$('#hProjeAc').onclick = projeAc;
$('#hYeniProje').onclick = yeniProje;
$('#hDosyaEkle').onclick = dosyaEkleDiyalog;
$('#hGezgin').onclick = () => { const s = durum.aktif; if (s) window.panel.klasorAc(s.cwd); else bildir(t('Açık proje yok')); };
$('#kProjeAc').onclick = projeAc;
$('#kYeniProje').onclick = yeniProje;
$('#kBaskaKlasor').onclick = baskaKlasor;
$('#kokDegistir').onclick = kokSec;
$('#ayarKokSec').onclick = kokSec;
$('#dosyaYenile').onclick = dosyaCiz;
$('#yeniSekme').onclick = yeniSekme;
$('#terminalTemizle').onclick = () => durum.aktif && durum.aktif.term.clear();
$('#klasorAc').onclick = () => durum.aktif && window.panel.klasorAc(durum.aktif.cwd);
$('#durumYol').onclick = () => durum.aktif && window.panel.klasorAc(durum.aktif.cwd);
$('#ekleBtn').onclick = dosyaEkleDiyalog;
$('#gonderBtn').onclick = gonder;
$('#yaziBuyut').onclick = () => yaziBoyutu(1);
$('#yaziKucult').onclick = () => yaziBoyutu(-1);
$('#gizliAnahtar').onclick = () => { kaydet({ gizliGoster: !durum.ayar.gizliGoster }); ayarlariCiz(); };
$('#bildirimAnahtar').onclick = () => { kaydet({ bildirimler: durum.ayar.bildirimler === false }); ayarlariCiz(); };
$('#ayarResimSec').onclick = async () => {
  const k = await window.panel.resimKokuSec();
  if (k) { durum.ayar.resimKlasoru = k; ayarlariCiz(); bildir(t('Resim klasörü değiştirildi')); }
};
$('#ayarResimSifirla').onclick = async () => { await window.panel.resimKokuSifirla(); durum.ayar.resimKlasoru = ''; ayarlariCiz(); };
// Web oturumu temizleme: ilk tık onay ister (3 sn), ikinci tık siler ve açık sayfayı yeniden yükler
window.panel.surum().then((s) => { $('#panelSurum').textContent = s; });
for (const [id, hangi] of [['#gizlilikAc', 'gizlilik'], ['#lisansAc', 'lisans']]) {
  $(id).onclick = async () => { if (!(await window.panel.yasalAc(hangi))) bildir(t('Dosya açılamadı')); };
}
$$('#webTemizle button').forEach((b) => {
  const ad0 = b.textContent;
  b.onclick = async () => {
    if (!b.classList.contains('onay')) {
      b.classList.add('onay');
      b.textContent = t('Emin misin?');
      clearTimeout(b.t);
      b.t = setTimeout(() => { b.classList.remove('onay'); b.textContent = ad0; }, 3000);
      return;
    }
    clearTimeout(b.t);
    b.classList.remove('onay');
    b.textContent = ad0;
    const s = b.dataset.s;
    await window.panel.webTemizle(s);
    if (s === 'claude') { if (webview) webview.loadURL('https://claude.ai/new'); }
    else if (typeof ai !== 'undefined' && ai[s] && ai[s].webview) ai[s].webview.loadURL(AI[s].ev);
    bildir(t('{0} oturumu temizlendi', ad0));
  };
});
$('#claudeTema').onclick = () => komutCalistir('theme');
$$('#temaSegment button').forEach((b) => { b.onclick = () => temaSec(b.dataset.t); });
$$('#dilSegment button').forEach((b) => { b.onclick = () => dilSec(b.dataset.d); });
$('#ciktiYenile').onclick = ciktilariTara;
$$('#ciktiFiltre button').forEach((b) => {
  b.onclick = () => {
    durum.ciktiFiltre = b.dataset.f;
    $$('#ciktiFiltre button').forEach((x) => x.classList.toggle('secili', x === b));
    ciktilariCiz();
  };
});

function dilSec(d) {
  if (!DILLER[d] || d === dil) return;
  dil = d;
  kaydet({ dil: d });
  sayfayiCevir();
  ortaGizle($('.duzen').classList.contains('orta-gizli'), true);
  $('#ipucu').textContent = t(durum.ipucu());
  modelleriCiz();
  hesapYukle();
  yenilemeCiz();
  sistemYukle();
  kullanimYukle();
  arayuzGuncelle();
  eklerCiz();
  ayarlariCiz();
  listeCiz();
  komutlariYukle();
  if (durum.ciktilar) ciktilariCiz();
  gorunumSec(durum.gorunum);
  bildir(t('Dil değiştirildi'));
}

// ============================================================ orta paneli gizle / göster (ok düğmesi)
function ortaGizle(gizli, kaydetme) {
  $('.duzen').classList.toggle('orta-gizli', gizli);
  $('#ortaDugme').innerHTML = ikon(gizli ? 'ok' : 'geri', 16);
  $('#ortaDugme').title = t(gizli ? 'Model ve hızlı işlemler panelini göster' : 'Model ve hızlı işlemler panelini gizle');
  if (!kaydetme) kaydet({ ortaGizli: gizli });
  sigdir();
}
$('#ortaDugme').onclick = () => ortaGizle(!$('.duzen').classList.contains('orta-gizli'));

// ============================================================ Claude Web (claude.ai panelin içinde)
// webview ilk açılışta oluşturulur; ayrı ve kalıcı bir oturum kullandığı için giriş bir kez yapılır
let webview = null;
function webGoster(acik) {
  $('#sag').classList.toggle('web', acik);
  $('#kWeb').classList.toggle('secili', acik);
  $('#kCode').classList.toggle('secili', !acik);
  if (acik && !webview) {
    webview = document.createElement('webview');
    webview.setAttribute('partition', 'persist:claudeweb');
    webview.setAttribute('allowpopups', '');
    webview.src = 'https://claude.ai/new';
    const adres = () => {
      try { $('#webAdres').textContent = new URL(webview.getURL()).host + new URL(webview.getURL()).pathname; } catch { /* henüz yüklenmedi */ }
      $('#webGeri').disabled = !webview.canGoBack();
      $('#webIleri').disabled = !webview.canGoForward();
    };
    webview.addEventListener('did-navigate', adres);
    webview.addEventListener('did-navigate-in-page', adres);
    webview.addEventListener('did-stop-loading', adres);
    webview.addEventListener('did-navigate', () => webTokenYukle());
    webview.addEventListener('did-navigate-in-page', () => webTokenYukle());
    $('#webGovde').appendChild(webview);
  }
  if (acik && webview) setTimeout(() => webview.focus(), 50);
  if (!acik) sigdir();
  arayuzGuncelle();
}
// Claude Web sohbetinin tokenleri: sohbete girince ve her yanıt bitince yenilenir; yeni sohbet sayfasında gizlenir
let webTokenSira = 0;
async function webTokenYukle() {
  if (!webview) return;
  const url = webview.getURL();
  const sira = ++webTokenSira;
  if (!/\/chat\/[0-9a-f-]{36}/i.test(url)) { sohbetTokenCiz($('#webToken'), null); return; }
  const x = await window.panel.webSohbetToken(url).catch(() => null);
  if (sira !== webTokenSira) return;   // bu arada başka sohbete geçildi
  if (x || !$('#webToken').dataset.sohbet || !url.includes($('#webToken').dataset.sohbet)) sohbetTokenCiz($('#webToken'), x, true);
  $('#webToken').dataset.sohbet = x ? x.sohbet : '';
}
window.panel.webYanitBitti(() => { webTokenYukle(); setTimeout(webTokenYukle, 3000); });

$('#kWeb').onclick = () => webGoster(true);
$('#kCode').onclick = () => webGoster(false);
$('#webKapat').onclick = () => webGoster(false);
$('#webGeri').onclick = () => webview && webview.canGoBack() && webview.goBack();
$('#webIleri').onclick = () => webview && webview.canGoForward() && webview.goForward();
$('#webYenile').onclick = () => webview && webview.reload();
$('#webEv').onclick = () => webview && webview.loadURL('https://claude.ai/new');
$('#webTarayici').onclick = () => window.panel.disari(webview ? webview.getURL() : 'https://claude.ai');

// ============================================================ açılış
(async function acilis() {
  ikonlariYerlestir();
  const kivilcim = (n) => `<svg viewBox="0 0 24 24" width="${n}" height="${n}" fill="none" stroke="#fff" stroke-width="2.4" ` +
    'stroke-linecap="round"><path d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6L5.6 18.4"/></svg>';
  $('.buyuk-logo').innerHTML = kivilcim(22);
  $('.karsilama-logo').innerHTML = kivilcim(28);
  durum.ayar = await window.panel.ayarOku();
  dil = DILLER[durum.ayar.dil] ? durum.ayar.dil : 'tr';
  sayfayiCevir();
  temaUygula(durum.ayar.tema || 'sistem');
  sutunlariYukle();
  ortaGizle(!!durum.ayar.ortaGizli, true);
  durum.model = durum.ayar.model || '';
  modelleriCiz();
  $('#modelYenile').onclick = () => modelleriYukle(true);
  modelleriYukle(false);
  let i = Math.floor(Math.random() * IPUCLARI.length);
  $('#ipucu').textContent = t(IPUCLARI[i]);
  setInterval(() => { i = (i + 1) % IPUCLARI.length; $('#ipucu').textContent = t(IPUCLARI[i]); }, 20000);
  durum.ipucu = () => IPUCLARI[i];
  arayuzGuncelle();
  ayarlariCiz();
  hesapYukle();
  kullanimYukle();
  yenilemeCiz();
  setInterval(kullanimYukle, 15000);
  window.panel.kullanimDegisti(kullanimYukle);
  sistemYukle();
  setInterval(sistemYukle, 2000);
  document.addEventListener('visibilitychange', sistemYukle);
  komutlariYukle();
  window.panel.klasorGeldi((k) => oturumAc(k));
  const k = await window.panel.baslangicKlasoru();
  if (k) oturumAc(k);
})();
