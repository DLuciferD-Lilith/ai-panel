// Verilerin yeri (yalnızca Windows). Panel C dışına kuruluysa hiçbir veri C'de tutulmaz:
//   <kurulum klasörünün yanı>\AI Panel Verileri\<kullanıcı>\
//     panel\          ayarlar, hesaplar, web girişleri (Electron userData)
//     claude\         Claude Code: hafıza, geçmiş, giriş, skill'ler (CLAUDE_CONFIG_DIR)
//     claude-<id>\    ek hesaplar      codex\, gemini\   diğer araçlar
//     gecici\         Claude Code geçici dosyaları ve yapıştırılan resimler
// Kurulum klasörünün İÇİNDE değil YANINDA: güncelleme ve kaldırma kurulum klasörünü tamamen siler.
// C:\Users\<kullanıcı>\.claude yerine buraya bir bağlantı (junction) kalır; başka terminaller de aynı veriyi kullanır.
const path = require('path');
const fs = require('fs');
const os = require('os');
const crypto = require('crypto');
const { execFile, execFileSync } = require('child_process');

const VERI_ADI = 'AI Panel Verileri';
const ATLA = new Set(['cache', 'code cache', 'gpucache', 'gpupersistentcache', 'dawngraphitecache', 'dawnwebgpucache', 'grshadercache',
  'shadercache', 'crashpad', 'cachestorage', 'lockfile', 'blob_storage']);
const ARACLAR = [['.claude', 'claude'], ['.codex', 'codex'], ['.gemini', 'gemini']];

// PATH'te Git gibi araçların aynı adlı programları olabilir: sistem araçları tam yoluyla çağrılır
const SIS = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32');
const d = { kok: null, ust: null, sahipsiz: null, claude: null, gunluk: () => {} };
const ev = () => d.ev || os.homedir();

const ayniYol = (a, b) => path.resolve(a).toLowerCase() === path.resolve(b).toLowerCase();
function sistemDiskinde(p) {
  return path.parse(path.resolve(p)).root.toLowerCase() === (process.env.SystemDrive || 'C:').toLowerCase() + '\\';
}
function bilgi(p) { try { return fs.lstatSync(p); } catch { return null; } }
function klasor(p) { const s = bilgi(p); return !!s && s.isDirectory(); }
function baglanti(p) { const s = bilgi(p); return !!s && s.isSymbolicLink(); }
function hedefi(p) { try { return path.resolve(path.dirname(p), fs.readlinkSync(p)); } catch { return ''; } }

let sidDegeri;
function sid() {
  if (sidDegeri === undefined) {
    const r = /S-1-[\d-]+/.exec(execFileSync(path.join(SIS, 'whoami.exe'), ['/user', '/fo', 'csv', '/nh'], { encoding: 'utf8', windowsHide: true }));
    sidDegeri = r ? r[0] : '';
  }
  return sidDegeri;
}
// Yalnızca bu kullanıcı, SYSTEM ve yöneticiler erişir
function kilitle(p) {
  const s = sid();
  if (!s) throw new Error('kullanıcı kimliği okunamadı');
  execFileSync(path.join(SIS, 'icacls.exe'), [p, '/inheritance:r', '/grant:r', `*${s}:(OI)(CI)F`, '*S-1-5-18:(OI)(CI)F', '*S-1-5-32-544:(OI)(CI)F', '/Q'],
    { windowsHide: true, stdio: 'ignore' });
}

// ---- dosya kopyalama: her dosya geçici adla yazılır, SHA256 ile doğrulanır, sonra yerine konur
async function ozet(f) {
  const h = crypto.createHash('sha256');
  for await (const p of fs.createReadStream(f)) h.update(p);
  return h.digest('hex');
}
async function kopyala(a, b) {
  await fs.promises.mkdir(path.dirname(b), { recursive: true });
  const t = b + '.tasiniyor';
  await fs.promises.copyFile(a, t);
  if ((await ozet(a)) !== (await ozet(t))) throw new Error('doğrulama tutmadı: ' + a);
  const st = await fs.promises.stat(a);
  await fs.promises.utimes(t, st.atime, st.mtime);
  await fs.promises.rename(t, b);
}
async function listele(kok, alt = '', l = []) {
  for (const g of await fs.promises.readdir(path.join(kok, alt), { withFileTypes: true })) {
    const r = path.join(alt, g.name);
    if (g.isSymbolicLink()) l.push({ r, tur: 'bag' });
    else if (g.isDirectory()) { l.push({ r, tur: 'klasor' }); await listele(kok, r, l); }
    else l.push({ r, tur: 'dosya' });
  }
  return l;
}
// kaynak -> hedef. Hedefte farklı bir dosya varsa hedefteki kalır, kaynaktaki 'cakisan' klasörüne alınır (hiçbir şey
// kaybolmaz). Giriş bilgisi ve konuşma kayıtlarında yeni olan kazanır.
async function birlestir(kaynak, hedef, cakisan, ilerle) {
  const l = await listele(kaynak);
  await fs.promises.mkdir(hedef, { recursive: true });
  let i = 0;
  for (const { r, tur } of l) {
    if (ilerle) ilerle(++i, l.length);
    const a = path.join(kaynak, r), b = path.join(hedef, r);
    if (tur === 'klasor') { await fs.promises.mkdir(b, { recursive: true }); continue; }
    if (tur === 'bag') {
      if (bilgi(b)) continue;
      let st = null;
      try { st = fs.statSync(a); } catch { continue; }   // hedefi olmayan bağlantı
      if (st.isDirectory()) fs.symlinkSync(hedefi(a), b, 'junction'); else await kopyala(a, b);
      continue;
    }
    if (!fs.existsSync(b)) { await kopyala(a, b); continue; }
    const sa = fs.statSync(a), sb = fs.statSync(b);
    if (sa.size === sb.size && (await ozet(a)) === (await ozet(b))) continue;
    const yeniKazanir = r === '.credentials.json' || r.startsWith('projects' + path.sep);
    if (yeniKazanir && sa.mtimeMs > sb.mtimeMs) { await kopyala(b, path.join(cakisan, r)); await kopyala(a, b); }
    else await kopyala(a, path.join(cakisan, r));
  }
}
const damga = () => new Date().toISOString().replace(/[:.]/g, '-');

// Claude eklentileri tam yol yazar: klasör taşınınca bu kayıtlar düzeltilir
function yolDuzelt(claude, eski, yeni) {
  const k = path.join(claude, 'plugins');
  let l = [];
  try { l = fs.readdirSync(k).filter((x) => x.endsWith('.json')); } catch { return; }
  const kac = (x) => JSON.stringify(x).slice(1, -1);
  for (const ad of l) {
    const f = path.join(k, ad);
    try {
      const s = fs.readFileSync(f, 'utf8');
      const y = s.split(kac(eski + path.sep)).join(kac(yeni + path.sep));
      if (y !== s) { JSON.parse(y.replace(/^\uFEFF/, '')); fs.writeFileSync(f + '.tmp', y); fs.renameSync(f + '.tmp', f); }
    } catch (e) { d.gunluk('eklenti yolu:', e); }
  }
}

// ---- 1. aşama: uygulama hazır olmadan (userData Electron başlamadan belirlenmeli)
function erken({ exe, appData, ev: evi, kullanici }) {
  if (evi) d.ev = evi;
  const kurulum = path.dirname(exe);
  if (sistemDiskinde(kurulum)) return null;   // tek diskli bilgisayar: eski yer kullanılır
  d.ust = path.join(path.dirname(kurulum), VERI_ADI);
  const ad = (kullanici || os.userInfo().username).replace(/[<>:"/\\|?*]/g, '_');
  const kok = path.join(d.ust, ad);
  fs.mkdirSync(d.ust, { recursive: true });
  if (!klasor(kok)) {
    // Format sonrası: eski Windows kullanıcısından kalan veri (o kullanıcı artık bu bilgisayarda yok)
    const kullanicilar = path.dirname(ev());
    const l = fs.readdirSync(d.ust, { withFileTypes: true }).filter((g) => g.isDirectory() && !klasor(path.join(kullanicilar, g.name)));
    if (l.length) { d.sahipsiz = { eski: path.join(d.ust, l[0].name), ad: l[0].name, yeni: kok }; return null; }
  }
  return kur(kok, appData);
}
function kur(kok, appData) {
  fs.mkdirSync(kok, { recursive: true });
  // İzinler bir kez ayarlanır (her açılışta binlerce dosyaya yayılmasın); kullanıcı değişince yeniden
  const im = path.join(kok, '.kilitli');
  let kilitli = '';
  try { kilitli = fs.readFileSync(im, 'utf8'); } catch { /* ilk kez */ }
  try { if (!kilitli || kilitli !== sid()) { kilitle(kok); fs.writeFileSync(im, sid()); } } catch (e) { d.gunluk('izinler ayarlanamadı (disk NTFS değil mi?):', e); }
  fs.accessSync(kok, fs.constants.W_OK);
  const panel = path.join(kok, 'panel'), eski = path.join(appData, 'Claude Panel');
  fs.mkdirSync(path.join(kok, 'gecici'), { recursive: true });
  if (!klasor(panel)) {
    if (fs.existsSync(path.join(eski, 'ayarlar.json'))) {
      const yarim = panel + '.yarim';
      fs.rmSync(yarim, { recursive: true, force: true });
      fs.cpSync(eski, yarim, { recursive: true, preserveTimestamps: true, filter: (s) => !ATLA.has(path.basename(s).toLowerCase()) });
      fs.renameSync(yarim, panel);
      try { fs.rmSync(eski, { recursive: true, force: true }); } catch (e) { d.gunluk('eski panel verisi silinemedi:', e); }
    } else fs.mkdirSync(panel, { recursive: true });
  }
  d.kok = kok;
  return panel;
}

// ---- 2. aşama: Claude Code (ve Codex, Gemini) verisi taşınır. Pencere açılmadan, hiçbir oturum yokken çalışır.
function calisiyor() {
  return new Promise((coz) => execFile(path.join(SIS, 'tasklist.exe'), ['/FO', 'CSV', '/NH'], { windowsHide: true, encoding: 'utf8', maxBuffer: 8 << 20 },
    (err, out) => coz(err ? true : /^"(claude|codex|gemini)\.exe"/im.test(out))));
}
// Tamamı kopyalanıp silinemeyen eski klasör (başka bir program kullanıyor): yeni yer geçerlidir, yalnızca silinmesi kalmıştır.
// İşarette klasörün kimliği durur; aynı adla sonradan oluşan başka bir klasör kopyalanmadan silinmez.
const isaretYolu = (yeniAd) => path.join(d.kok, '.silinecek-' + yeniAd);
const kimlik = (p) => { const s = fs.lstatSync(p, { bigint: true }); return `${s.dev}:${s.ino}`; };
function artikMi(ara, yeniAd) {
  try { return fs.readFileSync(isaretYolu(yeniAd), 'utf8') === kimlik(ara); } catch { return false; }
}
function sil(p) {
  try { fs.rmSync(p, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); return true; } catch (e) {
    d.gunluk('eski klasör silinemedi, yeni yer kullanılıyor; sonraki açılışta yeniden denenecek:', e);
    return false;
  }
}
function artikSil(ara, yeniAd) { if (sil(ara)) fs.rmSync(isaretYolu(yeniAd), { force: true }); }
function tasinacakVar() {
  if (!d.kok) return false;
  if (ARACLAR.some(([ad, y]) => {
    const eski = path.join(ev(), ad), ara = eski + '.tasiniyor';
    return (bilgi(eski) && !baglanti(eski)) || (bilgi(ara) && !artikMi(ara, y));
  })) return true;
  if (bilgi(path.join(ev(), '.claude.json'))) return true;
  return fs.readdirSync(ev()).some((x) => /^\.claude-h[a-z0-9]{4,16}$/.test(x));
}
async function aracTasi(ad, yeniAd, ilerle) {
  const eski = path.join(ev(), ad), ara = eski + '.tasiniyor', hedef = path.join(d.kok, yeniAd);
  if (artikMi(ara, yeniAd)) artikSil(ara, yeniAd);
  const s = bilgi(eski);
  if (s && s.isSymbolicLink()) {
    // Bağlantı bizim değilse (kullanıcı kendisi taşımışsa) ve yeri duruyorsa dokunulmaz
    if (!ayniYol(hedefi(eski), hedef)) {
      if (fs.existsSync(eski)) return eski;
      fs.unlinkSync(eski);
    }
  } else if (s && !bilgi(ara)) fs.renameSync(eski, ara);
  const cakisan = path.join(d.kok, 'cakisan', damga(), yeniAd);
  const ilk = !klasor(hedef);
  for (const k of [ara, eski]) {
    if (!bilgi(k) || baglanti(k) || (k === ara && artikMi(ara, yeniAd))) continue;
    try {
      await birlestir(k, hedef, cakisan, ilerle);
    } catch (e) {
      // Geri al: C'deki veri eksiksiz duruyor, adı eski hâline döner
      if (k === ara && !bilgi(eski)) fs.renameSync(ara, eski);
      throw e;
    }
    // Kopya tamam: yeni yer geçerli. Önce bağlantı kurulur; eski klasör silinemezse taşıma yine de tamamlanmış sayılır
    if (k === ara) {
      if (!bilgi(eski)) fs.symlinkSync(hedef, eski, 'junction');
      fs.writeFileSync(isaretYolu(yeniAd), kimlik(ara));
      artikSil(ara, yeniAd);
    } else sil(k);
  }
  if (!klasor(hedef)) { if (ad !== '.claude') return null; fs.mkdirSync(hedef, { recursive: true }); }
  if (!bilgi(eski)) fs.symlinkSync(hedef, eski, 'junction');
  return { hedef, ilk, eski };
}
async function claudeJsonTasi(hedef, ilk) {
  const j = path.join(ev(), '.claude.json'), b = path.join(hedef, '.claude.json');
  if (bilgi(j)) {
    const cakisan = path.join(d.kok, 'cakisan', damga(), 'claude', '.claude.json');
    if (!fs.existsSync(b)) await kopyala(j, b);
    else if (ilk) { await kopyala(b, cakisan); await kopyala(j, b); }   // CLI'nin bugüne dek kullandığı ev klasöründekiydi
    else await kopyala(j, cakisan);
    fs.unlinkSync(j);
  }
  for (const x of fs.readdirSync(ev())) {
    if (!/^\.claude\.json\.(tmp|backup)/.test(x)) continue;
    const a = path.join(ev(), x);
    await kopyala(a, path.join(d.kok, 'cakisan', 'eski-gecici', x));
    fs.unlinkSync(a);
  }
}
async function tasi(ilerle = () => {}) {
  if (!d.kok) return;
  const r = await aracTasi('.claude', 'claude', ilerle);
  if (typeof r === 'string') return;   // kullanıcının kendi bağlantısı
  await claudeJsonTasi(r.hedef, r.ilk);
  yolDuzelt(r.hedef, r.eski, r.hedef);
  d.claude = r.hedef;
  for (const x of fs.readdirSync(ev())) {
    const m = /^\.(claude-h[a-z0-9]{4,16})$/.exec(x);
    if (!m || baglanti(path.join(ev(), x))) continue;
    const a = path.join(ev(), x);
    // İçindeki ortak klasör bağlantıları taşınmaz, hesapHazirla yeniden kurar
    for (const g of fs.readdirSync(a)) if (baglanti(path.join(a, g))) fs.unlinkSync(path.join(a, g));
    await birlestir(a, path.join(d.kok, m[1]), path.join(d.kok, 'cakisan', damga(), m[1]), ilerle);
    sil(a);
  }
  for (const [ad, y] of ARACLAR.slice(1)) {
    try { await aracTasi(ad, y, ilerle); } catch (e) { d.gunluk(`${ad} taşınamadı:`, e); }
  }
}
// Taşınmış kurulumda sonraki açılışlar: bağlantı duruyorsa iş yok
function hazirMi() {
  if (!d.kok || tasinacakVar()) return false;
  const h = path.join(d.kok, 'claude'), b = path.join(ev(), '.claude');
  if (!klasor(h) || !baglanti(b) || !ayniYol(hedefi(b), h)) return false;
  d.claude = h;
  for (const [ad, y] of ARACLAR) {
    const ara = path.join(ev(), ad + '.tasiniyor');
    if (artikMi(ara, y)) artikSil(ara, y);
  }
  return true;
}
// Panel dışındaki terminaller de .claude.json'u C'ye yazmasın
function ortamDegiskeni() {
  if (!d.claude) return;
  execFile(path.join(SIS, 'reg.exe'), ['query', 'HKCU\\Environment', '/v', 'CLAUDE_CONFIG_DIR'], { windowsHide: true, encoding: 'utf8' }, (_e, out) => {
    const r = /CLAUDE_CONFIG_DIR\s+REG_\w+\s+(.*)/i.exec(String(out || ''));
    const simdiki = r ? r[1].trim() : '';
    if (simdiki && (ayniYol(simdiki, d.claude) || fs.existsSync(simdiki))) return;
    execFile(path.join(SIS, 'setx.exe'), ['CLAUDE_CONFIG_DIR', d.claude], { windowsHide: true }, (e) => { if (e) d.gunluk('setx:', e); });
  });
}

// Format sonrası eski veriyi sahiplen: yönetici onayı ister (dosyalar eski Windows kullanıcısına ait)
function sahiplen() {
  const { eski, yeni } = d.sahipsiz;
  return new Promise((coz, red) => {
    const t = (x) => x.replace(/'/g, "''");
    const ic = `& $env:SystemRoot\\System32\\icacls.exe '${t(eski)}' /setowner '*${sid()}' /T /C /Q; & $env:SystemRoot\\System32\\icacls.exe '${t(eski)}' /grant '*${sid()}:(OI)(CI)F' /T /C /Q`;
    const kod = Buffer.from(ic, 'utf16le').toString('base64');
    execFile(path.join(SIS, 'WindowsPowerShell', 'v1.0', 'powershell.exe'), ['-NoProfile', '-NonInteractive', '-Command',
      `Start-Process powershell.exe -Verb RunAs -Wait -WindowStyle Hidden -ArgumentList '-NoProfile','-EncodedCommand','${kod}'`],
    { windowsHide: true }, (err) => {
      if (err) return red(err);
      try {
        fs.renameSync(eski, yeni);
        yolDuzelt(path.join(yeni, 'claude'), eski, yeni);
        coz();
      } catch (e) { red(e); }
    });
  });
}
function sahiplenme() { fs.mkdirSync(d.sahipsiz.yeni, { recursive: true }); kilitle(d.sahipsiz.yeni); }

module.exports = { erken, kur, tasi, hazirMi, tasinacakVar, calisiyor, ortamDegiskeni, sahiplen, sahiplenme, durum: d,
  get claude() { return d.claude; }, get kok() { return d.kok; } };
