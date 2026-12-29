// Verilerin yeri (yalnızca Windows). Panel C dışına kuruluysa panelin kendi verisi C'de tutulmaz:
//   <kurulum klasörünün yanı>\AI Panel Verileri\<kullanıcı>\
//     panel\          ayarlar, hesaplar, web girişleri (Electron userData)
//     claude\         Claude Code verisi, daha önce buraya konduysa (CLAUDE_CONFIG_DIR)
//     claude-<id>\    ek hesaplar
//     gecici\         Claude Code geçici dosyaları ve yapıştırılan resimler
// Kurulum klasörünün İÇİNDE değil YANINDA: güncelleme ve kaldırma kurulum klasörünü tamamen siler.
// Hiçbir veri taşınmaz: mevcut klasörler olduğu yerde kullanılır.
const path = require('path');
const fs = require('fs');
const os = require('os');
const { execFile, execFileSync } = require('child_process');

const VERI_ADI = 'AI Panel Verileri';

// PATH'te Git gibi araçların aynı adlı programları olabilir: sistem araçları tam yoluyla çağrılır
const SIS = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32');
const d = { kok: null, ust: null, claude: null, gunluk: () => {} };

const ayniYol = (a, b) => path.resolve(a).toLowerCase() === path.resolve(b).toLowerCase();
function sistemDiskinde(p) {
  return path.parse(path.resolve(p)).root.toLowerCase() === (process.env.SystemDrive || 'C:').toLowerCase() + '\\';
}
function klasor(p) { try { return fs.statSync(p).isDirectory(); } catch { return false; } }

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

// Uygulama hazır olmadan çağrılır (userData Electron başlamadan belirlenmeli)
function erken({ exe, kullanici }) {
  const kurulum = path.dirname(exe);
  if (sistemDiskinde(kurulum)) return null;   // tek diskli bilgisayar: varsayılan yer kullanılır
  d.ust = path.join(path.dirname(kurulum), VERI_ADI);
  const ad = (kullanici || os.userInfo().username).replace(/[<>:"/\\|?*]/g, '_');
  return kur(path.join(d.ust, ad));
}
function kur(kok) {
  fs.mkdirSync(kok, { recursive: true });
  // İzinler bir kez ayarlanır (her açılışta binlerce dosyaya yayılmasın); kullanıcı değişince yeniden
  const im = path.join(kok, '.kilitli');
  let kilitli = '';
  try { kilitli = fs.readFileSync(im, 'utf8'); } catch { /* ilk kez */ }
  try { if (!kilitli || kilitli !== sid()) { kilitle(kok); fs.writeFileSync(im, sid()); } } catch (e) { d.gunluk('izinler ayarlanamadı (disk NTFS değil mi?):', e); }
  fs.accessSync(kok, fs.constants.W_OK);
  const panel = path.join(kok, 'panel');
  fs.mkdirSync(path.join(kok, 'gecici'), { recursive: true });
  fs.mkdirSync(panel, { recursive: true });
  d.kok = kok;
  // Claude Code verisi burada duruyorsa o kullanılır; yoksa Claude Code kendi yerini (C:\Users\<kullanıcı>\.claude) kullanır
  const c = path.join(kok, 'claude');
  if (klasor(c)) d.claude = c;
  return panel;
}

// Panel dışındaki terminaller de aynı Claude verisini kullansın
function ortamDegiskeni() {
  if (!d.claude) return;
  execFile(path.join(SIS, 'reg.exe'), ['query', 'HKCU\\Environment', '/v', 'CLAUDE_CONFIG_DIR'], { windowsHide: true, encoding: 'utf8' }, (_e, out) => {
    const r = /CLAUDE_CONFIG_DIR\s+REG_\w+\s+(.*)/i.exec(String(out || ''));
    const simdiki = r ? r[1].trim() : '';
    if (simdiki && (ayniYol(simdiki, d.claude) || fs.existsSync(simdiki))) return;
    execFile(path.join(SIS, 'setx.exe'), ['CLAUDE_CONFIG_DIR', d.claude], { windowsHide: true }, (e) => { if (e) d.gunluk('setx:', e); });
  });
}

module.exports = { erken, kur, ortamDegiskeni, durum: d,
  get claude() { return d.claude; }, get kok() { return d.kok; } };
