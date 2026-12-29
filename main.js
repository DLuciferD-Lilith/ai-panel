// AI Panel — ana süreç: pencere, terminal oturumları (ConPTY), ayarlar.
// Ağ trafiği terminalde çalışan Claude Code'un ve Claude Web'indir; panelin kendisi yalnızca Claude Web oturumuyla
// claude.ai'den kullanım limitlerini okur.
const { app, BrowserWindow, ipcMain, dialog, shell, clipboard, session, Menu, nativeTheme, Notification, nativeImage } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const pty = require('node-pty');
const { exec, execFile, spawn } = require('child_process');
const komutlar = require('./komutlar');
const modeller = require('./modeller');
const konum = require('./konum');
const yollar = require('./yollar');

// macOS desteği: aynı kod iki sistemde çalışır; Windows'a özgü yerler (cmd, PowerShell, kayıt defteri, winget,
// nvidia-smi) macOS'ta giriş kabuğu (zsh), ps ve which ile yapılır.
const MAC = process.platform === 'darwin';
const KABUK = process.env.SHELL || '/bin/zsh';
const SIMGE = path.join(__dirname, MAC ? 'simge.png' : 'simge.ico');
// macOS: Finder'dan açılan uygulama kabuğun PATH'ini almaz (yalnızca /usr/bin:/bin…): claude, node, git
// bulunsun diye giriş kabuğunun PATH'i okunur (açılışta ve bir kurulumdan sonra).
function kabukPathOku() {
  try {
    const yol = require('child_process').execFileSync(KABUK, ['-ilc', 'printf "__YOL__%s__YOL__" "$PATH"'],
      { encoding: 'utf8', timeout: 8000, stdio: ['ignore', 'pipe', 'ignore'] });
    const r = /__YOL__(.*)__YOL__/.exec(yol);
    if (r && r[1]) process.env.PATH = r[1];
  } catch { /* kabuk okunamadı: varsayılan PATH */ }
  for (const d of [path.join(os.homedir(), '.local', 'bin'), '/opt/homebrew/bin', '/usr/local/bin']) {
    if (!process.env.PATH.split(':').includes(d)) process.env.PATH += ':' + d;
  }
}
if (MAC) {
  kabukPathOku();
  if (!process.env.LANG) process.env.LANG = 'en_US.UTF-8';
  // Anahtar Zinciri kullanılmaz: paket Apple Developer imzası taşımadığı (ad-hoc) için her sürümde imza değişir,
  // macOS "AI Panel Safe Storage" için giriş anahtar zinciri şifresini sorar (şifresiz hesapta boş şifre de geçmez).
  // Çerezler yine şifrelenir, ama anahtar Anahtar Zinciri'nde değil Chromium'un sabit anahtarıdır.
  app.commandLine.appendSwitch('use-mock-keychain');
} else {
  // Windows bildirimleri, Başlat menüsü kısayolundaki kimlikle aynı olmalı (electron-builder appId'yi kullanır)
  app.setAppUserModelId('io.github.dluciferd-lilith.aipanel');
}
// Yazı bulanıklığı: GPU rasterleme bazı NVIDIA sürücülerinde yavaşlayınca Chromium önce düşük çözünürlüklü
// karo gösterip sonra netleştiriyor. Metin ağırlıklı arayüz için rasterleme işlemcide yapılır (birleştirme yine GPU'da),
// düşük çözünürlüklü karolar kapatılır, sürücü değişince bozulabilen gölgelendirici önbelleği diske yazılmaz.
// macOS'ta bu sorun yok: Apple ekran kartlarında (M1/M2…) rasterleme GPU'da kalır, işlemci yorulmaz.
if (!MAC) {
  app.commandLine.appendSwitch('disable-gpu-rasterization');
  app.commandLine.appendSwitch('disable-low-res-tiling');
  app.commandLine.appendSwitch('disable-gpu-shader-disk-cache');
}
// Uygulama adı "AI Panel" oldu ama veri klasörü eski adla kalır (%APPDATA%\\Claude Panel,
// ~/Library/Application Support/Claude Panel): ayarlar, hesaplar ve web girişleri kaybolmasın.
app.setPath('userData', path.join(app.getPath('appData'), 'Claude Panel'));
// Geliştirme: CLAUDE_PANEL_VERI=<klasör> ayrı bir veri klasörü kullanır (kurulu panel açıkken test için)
if (!app.isPackaged && process.env.CLAUDE_PANEL_VERI) app.setPath('userData', process.env.CLAUDE_PANEL_VERI);
// Windows'ta C dışına kuruluysa bütün veriler kurulum klasörünün yanında durur (konum.js)
konum.durum.gunluk = (...a) => hataYaz('veri yeri:', ...a);
let konumHatasi = null;
if (!MAC && app.isPackaged) {
  try {
    const v = konum.erken({ exe: process.execPath, appData: app.getPath('appData') });
    if (v) app.setPath('userData', v);
  } catch (e) { konumHatasi = e; }
}
const tekOrnek = app.requestSingleInstanceLock();
if (!tekOrnek) app.quit();

// Windows'ta cmd ve süreç başlatma, programı önce bulunulan klasörde arar: indirilen bir projedeki sahte claude.bat,
// codex.exe… gerçeğinin yerine çalışırdı. Bu değişken o aramayı kapatır; terminaller ve alt süreçler de devralır.
if (!MAC) {
  process.env.NoDefaultCurrentDirectoryInExePath = '1';
  // Sağ tık menüsünden açılınca çalışma klasörü o proje olabilir
  if (app.isPackaged) try { process.chdir(path.dirname(process.execPath)); } catch { /* olduğu yerde kalır */ }
}

const AYAR = path.join(app.getPath('userData'), 'ayarlar.json');
const HATA = path.join(app.getPath('userData'), 'hata.log');

function hataYaz(...a) {
  try {
    fs.mkdirSync(path.dirname(HATA), { recursive: true });
    fs.appendFileSync(HATA, `[${new Date().toISOString()}] ${a.map((x) => (x && x.stack) || String(x)).join(' ')}\n`);
  } catch { /* günlük yazılamadı */ }
}
if (konumHatasi) hataYaz('veri yeri:', konumHatasi);
process.on('uncaughtException', (e) => hataYaz('ana süreç:', e));
process.on('unhandledRejection', (e) => hataYaz('ana süreç (promise):', e));
const AYAR_ANAHTARLARI = ['tema', 'model', 'sonProjeler', 'yaziBoyutu', 'kapaliGruplar', 'projeKoku', 'gizliGoster', 'yenilemeTarihi', 'uyelikIptal', 'dil', 'bildirimler', 'navGenislik', 'ortaGenislik', 'aktifHesap',
  'resimKlasoru', 'ortaGizli', 'aiKlasor', 'aiSon'];
// Ana süreçteki pencere başlıkları ve hata mesajları için (arayüzün dili ayarlar.dil)
const METIN = {
  en: {
    'Claude\'a eklenecek dosyaları seç': 'Choose files to add for Claude', 'Proje klasörünü seç': 'Choose project folder',
    'Üst klasör bulunamadı': 'Parent folder not found', 'OneDrive içine klasör oluşturulmaz': 'Folders cannot be created inside OneDrive',
    'Geçersiz klasör adı': 'Invalid folder name', 'Bu adda bir klasör zaten var': 'A folder with this name already exists',
    'Claude işini bitirdi': 'Claude finished', 'Claude seni bekliyor': 'Claude is waiting for you', 'Onay gerekiyor': 'Approval needed',
    'hazır': 'ready', 'Tıkla: klasöründe göster': 'Click: show in folder', 'Süre': 'Time', 'Yanıt hazır': 'Response ready',
    'İndirildi': 'Downloaded', 'Resim indirildi': 'Image downloaded', 'Tıkla: Resimler bölümünü aç': 'Click: open the Images section', 'Resimlerin kaydedileceği klasörü seç': 'Choose the folder for saved images',
    'Bu dosya yüklenemez': 'This file cannot be installed', 'Dosya bulunamadı': 'File not found',
    'Kurulum başlatıldı': 'Installer started', 'adb bulunamadı (Android SDK platform-tools gerekli)': 'adb not found (Android SDK platform-tools required)',
    'Bağlı Android cihaz yok (USB hata ayıklama açık mı?)': 'No Android device connected (is USB debugging on?)',
    'Telefona yüklendi': 'Installed on the phone', 'Yükleme başarısız': 'Installation failed',
  },
  de: {
    'Claude\'a eklenecek dosyaları seç': 'Dateien für Claude auswählen', 'Proje klasörünü seç': 'Projektordner wählen',
    'Üst klasör bulunamadı': 'Übergeordneter Ordner nicht gefunden', 'OneDrive içine klasör oluşturulmaz': 'In OneDrive können keine Ordner angelegt werden',
    'Geçersiz klasör adı': 'Ungültiger Ordnername', 'Bu adda bir klasör zaten var': 'Ein Ordner mit diesem Namen existiert bereits',
    'Claude işini bitirdi': 'Claude ist fertig', 'Claude seni bekliyor': 'Claude wartet auf dich', 'Onay gerekiyor': 'Bestätigung nötig',
    'hazır': 'fertig', 'Tıkla: klasöründe göster': 'Klicken: im Ordner zeigen', 'Süre': 'Dauer', 'Yanıt hazır': 'Antwort fertig',
    'İndirildi': 'Heruntergeladen', 'Resim indirildi': 'Bild heruntergeladen', 'Tıkla: Resimler bölümünü aç': 'Klicken: Bereich „Bilder“ öffnen', 'Resimlerin kaydedileceği klasörü seç': 'Ordner für gespeicherte Bilder wählen',
    'Bu dosya yüklenemez': 'Diese Datei kann nicht installiert werden', 'Dosya bulunamadı': 'Datei nicht gefunden',
    'Kurulum başlatıldı': 'Installation gestartet', 'adb bulunamadı (Android SDK platform-tools gerekli)': 'adb nicht gefunden (Android SDK platform-tools nötig)',
    'Bağlı Android cihaz yok (USB hata ayıklama açık mı?)': 'Kein Android-Gerät verbunden (USB-Debugging an?)',
    'Telefona yüklendi': 'Auf dem Telefon installiert', 'Yükleme başarısız': 'Installation fehlgeschlagen',
  },
};
function m(s) { const d = METIN[ayarOku().dil]; return (d && d[s]) || s; }
// Model kimliği komut satırına girer: yalnızca claude-<aile>-<sürüm> biçimi (liste kurulu Claude Code'dan okunur, modeller.js)
const MODEL_KIMLIK = /^claude-[a-z]+-\d{1,2}(-\d{1,2})?$/;
const BASLIK = { koyu: { color: '#121110', symbolColor: '#e9e2dc' }, acik: { color: '#f3efea', symbolColor: '#2b2520' } };

function ayarOku() {
  try { return JSON.parse(fs.readFileSync(AYAR, 'utf8').replace(/^﻿/, '')); } catch { return {}; }
}

function ayarYaz(yeni) {
  const a = ayarOku();
  for (const k of AYAR_ANAHTARLARI) if (k in yeni) a[k] = yeni[k];
  fs.mkdirSync(path.dirname(AYAR), { recursive: true });
  fs.writeFileSync(AYAR + '.tmp', JSON.stringify(a, null, 2));
  fs.renameSync(AYAR + '.tmp', AYAR);
  return a;
}

// Kurulumda dil seçildiyse (kurulum.nsh) bir kez arayüz diline işlenir
function kurulumDili() {
  // Kurulum dili her zaman %APPDATA%'ya bırakır; veriler başka yerdeyse oradan alınıp boş klasör silinir
  const eski = path.join(app.getPath('appData'), 'Claude Panel');
  try {
    const f = path.join(eski, 'kurulum-dili');
    const d = fs.readFileSync(f, 'utf8').trim();
    if (['tr', 'en', 'de'].includes(d)) ayarYaz({ dil: d });
    fs.unlinkSync(f);
    if (konum.kok) fs.rmdirSync(eski);
  } catch { /* kurulumdan gelen dil yok ya da klasör boş değil */ }
}

let win = null;
const oturumlar = new Map();
const cliOturumlar = new Map();   // Codex / Gemini CLI terminalleri (Claude ölçümlerine katılmaz)
let sayac = 0;
const ptyBul = (id) => oturumlar.get(id) || cliOturumlar.get(id);

function pencere() {
  const t = ayarOku().tema || 'sistem';
  const tema = t === 'sistem' ? (nativeTheme.shouldUseDarkColors ? 'koyu' : 'acik') : t === 'acik' ? 'acik' : 'koyu';
  win = new BrowserWindow({
    width: 1480, height: 920, minWidth: 1180, minHeight: 640, show: false,
    title: 'AI Panel',
    backgroundColor: BASLIK[tema].color,
    icon: SIMGE,
    titleBarStyle: 'hidden',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false,
      webviewTag: true, navigateOnDragDrop: false,
    },
  });
  // macOS: arayüzün kendi renkli pencere düğmeleri var; sistemin sol üstteki düğmeleri gizlenir
  if (MAC) win.setWindowButtonVisibility(false);
  win.loadFile(path.join(__dirname, 'arayuz', 'index.html'));
  win.webContents.on('console-message', (e) => { if (e.level === 'error' || e.level === 'warning') hataYaz('arayüz:', e.message); });
  win.webContents.on('render-process-gone', (_e, d) => hataYaz('arayüz çöktü:', d.reason));
  win.once('ready-to-show', () => win.show());
  // Geliştirme: CLAUDE_PANEL_EKRAN=<dosya.png> verilirse birkaç saniye sonra ekran görüntüsü kaydedilir
  if (!app.isPackaged && process.env.CLAUDE_PANEL_EKRAN) {
    // CLAUDE_PANEL_JS: ekran görüntüsünden önce arayüzde çalıştırılacak test betiği (yalnızca geliştirmede)
    if (process.env.CLAUDE_PANEL_JS) {
      setTimeout(() => win.webContents.executeJavaScript(process.env.CLAUDE_PANEL_JS).catch((e) => hataYaz('test:', e)),
        Number(process.env.CLAUDE_PANEL_JS_BEKLE || 3000));
    }
    setTimeout(async () => {
      const img = await win.webContents.capturePage();
      fs.writeFileSync(process.env.CLAUDE_PANEL_EKRAN, img.toPNG());
    }, Number(process.env.CLAUDE_PANEL_BEKLE || 9000));
  }
  // Sayfa dışına gidilmez, yeni pencere açılmaz; https linkleri varsayılan tarayıcıda açılır
  win.webContents.setWindowOpenHandler(({ url }) => { disari(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  // Claude Web: arayüzdeki <webview> yalnızca claude.ai'yi, ayrı ve kalıcı bir oturumda, Node erişimi olmadan açabilir
  win.webContents.on('will-attach-webview', (e, wp, params) => {
    delete wp.preload;
    Object.assign(wp, { nodeIntegration: false, nodeIntegrationInSubFrames: false, contextIsolation: true, sandbox: true, webviewTag: false });
    const izinli = params.partition === WEB_BOLUM ? /^https:\/\/claude\.ai(\/|$)/i
      : (Object.values(AI_WEB).find((a) => a.bolum === params.partition) || {}).adres;
    if (!izinli || !izinli.test(params.src)) e.preventDefault();
  });
  win.on('closed', () => { win = null; });
}

const WEB_BOLUM = 'persist:claudeweb';
// Giriş sayfaları (Google/Apple) Electron'u tanıyıp reddetmesin diye düz Chrome kimliği kullanılır
const WEB_KIMLIK = () => app.userAgentFallback.replace(/\s(claude-panel|Electron)\/\S+/gi, '');
const WEB_GIRIS = /^https:\/\/([a-z0-9-]+\.)*(claude\.ai|claude\.com|claudeusercontent\.com|anthropic\.com|google\.com|gstatic\.com|apple\.com|icloud\.com|cloudflare\.com|stripe\.com)(\/|$)/i;

// Web oturumlarının izinleri: yalnızca sitenin kendi adresi (claude.ai, chatgpt.com, gemini.google.com) izin alabilir;
// giriş sayfaları ve gömülü içerik alamaz. Kamera ve mikrofon hiç verilmez.
// Pano okuma da yalnızca sitenin kendisine: başka bir sayfa panodaki parolayı sessizce okuyamaz.
const WEB_IZINLI = new Set(['clipboard-sanitized-write', 'clipboard-read', 'fullscreen', 'notifications']);
function izinleriKur(ses, anaAdres) {
  const uygun = (adres) => anaAdres.test(String(adres || ''));
  ses.setPermissionRequestHandler((wc, izin, cb, d) => {
    const adres = (d && d.requestingUrl) || (wc && !wc.isDestroyed() ? wc.getURL() : '');
    if (!WEB_IZINLI.has(izin) || !uygun(adres)) return cb(false);
    cb(true);
  });
  ses.setPermissionCheckHandler((_wc, izin, origin) => {
    return WEB_IZINLI.has(izin) && uygun(origin);
  });
}

function webHazirla() {
  const ses = session.fromPartition(WEB_BOLUM);
  ses.setUserAgent(WEB_KIMLIK());
  izinleriKur(ses, /^https:\/\/claude\.ai(\/|$)/i);
  ses.on('will-download', (_e, item) => {
    item.setSaveDialogOptions({ defaultPath: path.join(app.getPath('downloads'), item.getFilename()) });
    item.once('done', (_d, st) => {
      if (st === 'completed') goster(`Claude Web · ${m('İndirildi')}`, `${path.basename(item.getSavePath())}
${m('Tıkla: klasöründe göster')}`,
        () => shell.showItemInFolder(item.getSavePath()));
    });
  });
}

// ---------------------------------------------------------------- ChatGPT / Gemini (AI Assistant geçişi)
// Her biri ayrı ve kalıcı bir oturumda açılır. İndirilen resimler sorulmadan Resimler klasörüne kaydedilir
// (Resimler\AI Assistant\ChatGPT | Gemini), arayüzdeki Resimler bölümü bu klasörü gösterir.
const AI_WEB = {
  gpt: {
    ad: 'ChatGPT', bolum: 'persist:gptweb', adres: /^https:\/\/chatgpt\.com(\/|$)/i,
    giris: /^https:\/\/([a-z0-9-]+\.)*(chatgpt\.com|openai\.com|oaistatic\.com|oaiusercontent\.com|auth0\.com|google\.com|gstatic\.com|googleusercontent\.com|apple\.com|icloud\.com|microsoftonline\.com|live\.com|microsoft\.com|cloudflare\.com)(\/|$)/i,
  },
  gemini: {
    ad: 'Gemini', bolum: 'persist:geminiweb', adres: /^https:\/\/gemini\.google\.com(\/|$)/i,
    giris: /^https:\/\/([a-z0-9-]+\.)*(google\.[a-z.]{2,6}|gstatic\.com|googleusercontent\.com|googleapis\.com|accounts\.youtube\.com|gemini\.google)(\/|$)/i,
  },
};
const CLI = { gpt: { komut: 'codex', paket: '@openai/codex' }, gemini: { komut: 'gemini', paket: '@google/gemini-cli' } };
const RESIM_UZANTI = /\.(png|jpe?g|webp|gif|bmp|avif)$/i;
const MIME_UZANTI = { 'image/png': '.png', 'image/jpeg': '.jpg', 'image/webp': '.webp', 'image/gif': '.gif', 'image/avif': '.avif', 'image/bmp': '.bmp' };

// Ayarlar > Resim klasörü seçilmişse orası, değilse Resimler\AI Assistant; altında ChatGPT / Gemini klasörleri
function resimKoku() {
  const k = ayarOku().resimKlasoru;
  return k && klasorMu(k) ? k : path.join(app.getPath('pictures'), 'AI Assistant');
}
function resimKlasoru(s) { return path.join(resimKoku(), AI_WEB[s].ad); }
ipc('resimKoku', () => resimKoku());
ipc('resimKoku:sec', async () => {
  const r = await dialog.showOpenDialog(win, { title: m('Resimlerin kaydedileceği klasörü seç'), properties: ['openDirectory', 'createDirectory'] });
  if (r.canceled || !klasorMu(r.filePaths[0])) return null;
  ayarYaz({ resimKlasoru: r.filePaths[0] });
  return r.filePaths[0];
});
ipc('resimKoku:sifirla', () => { ayarYaz({ resimKlasoru: '' }); return resimKoku(); });

// Arka Plan Silici (kullanıcının kendi uygulaması): Resimler bölümünden resim yoluyla açılır ("exe [resim]").
// Yeri kurulum kaydından (HKCU ...\Uninstall\ArkaPlanSilici) okunur; komut satırı kabuk olmadan, argüman dizisiyle verilir.
let arkaPlanExe;
function arkaPlanBul() {
  if (arkaPlanExe !== undefined) return Promise.resolve(arkaPlanExe);
  if (MAC) return Promise.resolve(arkaPlanExe = null);   // yalnızca Windows uygulaması
  return new Promise((coz) => {
    execFile('reg.exe', ['query', 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\ArkaPlanSilici', '/v', 'InstallLocation'],
      { windowsHide: true, timeout: 8000, encoding: 'utf8' }, (_err, out) => {
        const r = /InstallLocation\s+REG_\w+\s+(.+)/i.exec(String(out || ''));
        const adaylar = [r && path.join(r[1].trim(), 'Arka Plan Silici.exe')];
        arkaPlanExe = adaylar.find((p) => p && fs.existsSync(p)) || null;
        coz(arkaPlanExe);
      });
  });
}
ipc('arkaPlan:var', async () => !!(await arkaPlanBul()));
ipc('arkaPlan:sil', async (p) => {
  const exe = await arkaPlanBul();
  if (!exe || !resimYoluMu(p)) return false;
  spawn(exe, [path.resolve(p)], { detached: true, stdio: 'ignore', cwd: path.dirname(exe) }).unref();
  return true;
});

// ---------------------------------------------------------------- gereksinimler (ilk açılışta uyarı kartı)
// Node.js (kullanım çubuğu, bildirimler, Codex/Gemini kurulumu), Git (Claude Code Windows'ta Git Bash kullanır) ve
// Claude Code yoksa arayüz sağ altta uyarı gösterir. "Kur": Node ve Git winget ile, Claude Code resmi betikle kurulur.
// Kurulumdan sonra PATH kayıt defterinden yeniden okunur; böylece çoğu zaman yeniden başlatma gerekmez.
const GEREKSINIM = [
  { id: 'node', ad: 'Node.js', komut: 'node', winget: 'OpenJS.NodeJS.LTS' },
  { id: 'git', ad: 'Git', komut: 'git', winget: 'Git.Git' },
  { id: 'claude', ad: 'Claude Code', komut: 'claude', betik: 'irm https://claude.ai/install.ps1 | iex',
    betikMac: 'curl -fsSL https://claude.ai/install.sh | bash' },
];
function komutVar(k) {
  return new Promise((coz) => execFile(MAC ? '/usr/bin/which' : 'where.exe', [k], { windowsHide: true, timeout: 8000 }, (err, out) => coz(!err && !!String(out).trim())));
}
function kayitDegeri(anahtar, ad) {
  return new Promise((coz) => execFile('reg.exe', ['query', anahtar, '/v', ad], { windowsHide: true, timeout: 8000, encoding: 'utf8' }, (_e, out) => {
    const r = new RegExp(ad + '\\s+REG_\\w+\\s+(.*)', 'i').exec(String(out || ''));
    coz(r ? r[1].trim() : '');
  }));
}
// Kurulumların PATH'e eklediği klasörler çalışan sürece yansımaz: sistem + kullanıcı PATH'i yeniden okunur
async function pathYenile() {
  if (MAC) { kabukPathOku(); return; }
  const sistem = await kayitDegeri('HKLM\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\Environment', 'Path');
  const kullanici = await kayitDegeri('HKCU\\Environment', 'Path');
  const ac = (v) => v.replace(/%([^%]+)%/g, (m0, k) => process.env[k] || m0);
  const yeni = [...ac(sistem).split(';'), ...ac(kullanici).split(';'), ...String(process.env.PATH || '').split(';'),
    path.join(os.homedir(), '.local', 'bin')].map((x) => x.trim()).filter(Boolean);
  const gorulen = new Set();
  process.env.PATH = yeni.filter((x) => { const k = x.toLowerCase(); if (gorulen.has(k)) return false; gorulen.add(k); return true; }).join(';');
}
// winget bir uygulama takma adıdır (WindowsApps); PATH'te görünmese de bilinen yerinde aranır
async function wingetYolu() {
  if (MAC) return null;   // macOS'ta winget yok: Node.js ve Git siteden (Git Xcode ile gelir)
  if (await komutVar('winget')) return 'winget';
  const p = path.join(process.env.LOCALAPPDATA || '', 'Microsoft', 'WindowsApps', 'winget.exe');
  return fs.existsSync(p) ? p : null;
}
// macOS: /usr/bin/git her Mac'te vardır ama Apple geliştirici araçları (Command Line Tools / Xcode) yoksa yalnızca
// kurulum penceresi açan bir yer tutucudur. Git'in gerçekten olup olmadığını xcode-select söyler.
function gelistiriciAraclariVar() {
  return new Promise((coz) => execFile('/usr/bin/xcode-select', ['-p'], { timeout: 8000 }, (err, out) => coz(!err && !!String(out).trim())));
}
function gereksinimVar(g) { return MAC && g.id === 'git' ? gelistiriciAraclariVar() : komutVar(g.komut); }
// macOS: Node.js resmi .pkg'si nodejs.org'dan indirilir, SHA256 resmi listeyle doğrulanır, Apple'ın kurulum
// programıyla açılır (bir kez Mac şifresi sorar). Kurulum penceresi kapanınca dönülür.
async function nodeMacKur() {
  const al = async (url) => { const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`); return r; };
  const lts = (await (await al('https://nodejs.org/dist/index.json')).json()).find((x) => x.lts);
  if (!lts || !/^v\d+\.\d+\.\d+$/.test(lts.version)) throw new Error('Node.js sürümü okunamadı');
  const ad = `node-${lts.version}.pkg`;
  const liste = await (await al(`https://nodejs.org/dist/${lts.version}/SHASUMS256.txt`)).text();
  const satir = liste.split('\n').find((s) => s.trim().endsWith('  ' + ad));
  if (!satir) throw new Error('SHA256 listesinde yok: ' + ad);
  const veri = Buffer.from(await (await al(`https://nodejs.org/dist/${lts.version}/${ad}`)).arrayBuffer());
  if (require('crypto').createHash('sha256').update(veri).digest('hex') !== satir.split(/\s+/)[0]) throw new Error('SHA256 tutmadı');
  const dosya = path.join(app.getPath('temp'), ad);
  fs.writeFileSync(dosya, veri);
  return new Promise((coz) => execFile('/usr/bin/open', ['-W', dosya], { timeout: 30 * 60000 }, (err) => {
    try { fs.unlinkSync(dosya); } catch { /* silinemedi */ }
    coz({ kod: err ? -1 : 0, cikti: err ? err.message : '' });
  }));
}
ipc('gereksinim:durum', async () => {
  const liste = [];
  for (const g of GEREKSINIM) liste.push({ id: g.id, ad: g.ad, var: await gereksinimVar(g) });
  return { liste, winget: !!(await wingetYolu()), mac: MAC };
});
ipc('gereksinim:kur', async (id) => {
  const g = GEREKSINIM.find((x) => x.id === id);
  if (!g) return { ok: false, hata: 'bilinmeyen' };
  const calis = (exe, arg) => new Promise((coz) => execFile(exe, arg, { windowsHide: true, timeout: 20 * 60000, encoding: 'utf8', maxBuffer: 4 << 20 },
    (err, out, hataCikti) => coz({ kod: err ? (typeof err.code === 'number' ? err.code : -1) : 0, cikti: String(out || '') + String(hataCikti || '') })));
  let r;
  if (g.winget) {
    const w = await wingetYolu();
    if (!w) return { ok: false, hata: 'winget yok' };
    r = await calis(w, ['install', '--id', g.winget, '-e', '--silent', '--accept-package-agreements', '--accept-source-agreements', '--disable-interactivity']);
  } else if (MAC) {
    if (g.id === 'git') {
      // Apple'ın kendi penceresi açılır; kurulum orada sürer, panel bir sonraki açılışta yeniden bakar
      await calis('/usr/bin/xcode-select', ['--install']);
      return { ok: false, apple: true, hata: '' };
    }
    try { r = g.id === 'node' ? await nodeMacKur() : await calis('/bin/bash', ['-c', g.betikMac]); }
    catch (e) { r = { kod: -1, cikti: String(e && e.message || e) }; }
  } else {
    r = await calis('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', g.betik]);
  }
  await pathYenile();
  const ok = await gereksinimVar(g);
  if (!ok) hataYaz(`gereksinim ${g.id}:`, r.kod, r.cikti.slice(-1500));
  // ok değilse ama kurulum başarılı döndüyse, PATH ancak yeniden başlatınca geliyordur
  return { ok, yenidenBaslat: !ok && r.kod === 0, hata: ok ? '' : r.cikti.trim().split(/\r?\n/).filter(Boolean).slice(-1)[0] || String(r.kod) };
});
// Ayarlar > Hakkında: metinler kurulumla gelir (package.json extraResources), sistemin metin düzenleyicisinde açılır
ipc('surum', () => app.getVersion());
ipc('yasal:ac', async (hangi) => {
  const ad = hangi === 'lisans' ? 'LICENSE' : (ayarOku().dil || 'tr') === 'tr' ? 'GIZLILIK' : 'PRIVACY';
  const f = app.isPackaged ? path.join(process.resourcesPath, 'yasal', ad + '.txt') : path.join(__dirname, ad === 'LICENSE' ? ad : ad + '.md');
  const h = await shell.openPath(f);
  if (h) hataYaz('yasal metin:', h);
  return !h;
});
ipc('yenidenBaslat', () => { app.relaunch(); app.exit(0); });

// 4) Ayarlar > Web oturumları: çıkış yapar, çerezleri, kayıtlı verileri ve önbelleği siler
ipc('web:temizle', async (s) => {
  const bolum = s === 'claude' ? WEB_BOLUM : AI_WEB[s] && AI_WEB[s].bolum;
  if (!bolum) return false;
  const ses = session.fromPartition(bolum);
  await ses.clearStorageData();
  await ses.clearCache();
  await ses.clearAuthCache();
  return true;
});
function aiSaglayici(ses) { return Object.keys(AI_WEB).find((k) => session.fromPartition(AI_WEB[k].bolum) === ses); }

function benzersizYol(klasor, ad) {
  const uz = path.extname(ad), kok = path.basename(ad, uz);
  let p = path.join(klasor, ad);
  for (let i = 2; fs.existsSync(p); i++) p = path.join(klasor, `${kok} (${i})${uz}`);
  return p;
}

function aiWebHazirla() {
  for (const s of Object.keys(AI_WEB)) {
    const a = AI_WEB[s];
    const ses = session.fromPartition(a.bolum);
    ses.setUserAgent(WEB_KIMLIK());
    izinleriKur(ses, a.adres);
    ses.on('will-download', (_e, item) => {
      let ad = item.getFilename() || 'resim';
      const mime = String(item.getMimeType() || '').toLowerCase();
      const resim = mime.startsWith('image/') || RESIM_UZANTI.test(ad);
      if (resim) {
        const k = resimKlasoru(s);
        fs.mkdirSync(k, { recursive: true });
        if (!RESIM_UZANTI.test(ad)) ad = path.basename(ad, path.extname(ad)) + (MIME_UZANTI[mime] || '.png');
        item.setSavePath(benzersizYol(k, ad));
      } else {
        item.setSaveDialogOptions({ defaultPath: path.join(app.getPath('downloads'), ad) });
      }
      item.once('done', (_d, st) => {
        if (st !== 'completed') return;
        const yol = item.getSavePath();
        if (resim) {
          if (win) win.webContents.send('resim:yeni', { saglayici: s, ad: path.basename(yol) });
          if (!gorunuyor()) goster(`${a.ad} · ${m('Resim indirildi')}`, `${path.basename(yol)}\n${m('Tıkla: Resimler bölümünü aç')}`,
            () => win && win.webContents.send('git', { ai: s, resimler: true }));
        } else {
          goster(`${a.ad} · ${m('İndirildi')}`, `${path.basename(yol)}\n${m('Tıkla: klasöründe göster')}`, () => shell.showItemInFolder(yol));
        }
      });
    });
  }
}

// Resimler bölümü: en yeni 300 resim, küçük önizlemeleriyle (önizleme yol + değişme zamanına göre önbellekte)
const onizlemeler = new Map();
function resimYoluMu(p) {
  const r = path.resolve(String(p || ''));
  return Object.keys(AI_WEB).some((s) => r.startsWith(resimKlasoru(s) + path.sep)) && RESIM_UZANTI.test(r) && fs.existsSync(r);
}
ipc('resimler', async (s) => {
  if (!AI_WEB[s]) return { klasor: '', liste: [] };
  const k = resimKlasoru(s);
  let adlar = [];
  try { adlar = (await fs.promises.readdir(k)).filter((a) => RESIM_UZANTI.test(a)); } catch { /* henüz yok */ }
  const liste = [];
  for (const a of adlar) {
    try { const st = await fs.promises.stat(path.join(k, a)); if (st.isFile()) liste.push({ yol: path.join(k, a), ad: a, zaman: st.mtimeMs, boyut: st.size }); } catch { /* silindi */ }
  }
  liste.sort((x, y) => y.zaman - x.zaman);
  const secilen = liste.slice(0, 300);
  for (const r of secilen) {
    const anahtar = r.yol + '|' + r.zaman;
    if (!onizlemeler.has(anahtar)) {
      const img = nativeImage.createFromPath(r.yol);
      const { width, height } = img.getSize();
      onizlemeler.set(anahtar, { onizleme: img.isEmpty() ? '' : img.resize(width > height ? { width: Math.min(width, 420) } : { height: Math.min(height, 420) }, 'good').toDataURL(), en: width, boy: height });
    }
    Object.assign(r, onizlemeler.get(anahtar));
  }
  return { klasor: k, toplam: liste.length, liste: secilen };
});
ipc('resim:ac', (p) => { if (resimYoluMu(p)) shell.openPath(path.resolve(p)); });
ipc('resim:goster', (p) => { if (resimYoluMu(p)) shell.showItemInFolder(path.resolve(p)); });
ipc('resim:kopyala', (p) => { if (resimYoluMu(p)) clipboard.writeImage(nativeImage.createFromPath(path.resolve(p))); });
ipc('resim:sil', async (p) => { if (resimYoluMu(p)) await shell.trashItem(path.resolve(p)); });
ipc('resim:klasor', (s) => { if (!AI_WEB[s]) return; const k = resimKlasoru(s); fs.mkdirSync(k, { recursive: true }); shell.openPath(k); });

// Codex / Gemini CLI: kurulu mu (PATH'te), terminalde çalıştır ya da npm ile kur
ipc('cli:var', (s) => new Promise((coz) => {
  if (!CLI[s]) return coz(false);
  execFile(MAC ? '/usr/bin/which' : 'where.exe', [CLI[s].komut], { windowsHide: true, timeout: 8000 }, (err, out) => coz(!err && !!String(out).trim()));
}));
ipc('cli:ac', ({ saglayici, cwd, cols, rows, kur }) => {
  const c = CLI[saglayici];
  if (!c) throw new Error('bilinmeyen araç');
  const klasor = klasorMu(cwd) ? cwd : os.homedir();
  // kur: npm ile genel kurulum, bitince sekme kapanır (cmd /c); normalde araçtan çıkınca komut istemi kalır (cmd /k)
  const satir = kur ? `/c npm install -g ${c.paket}` : `/k ${c.komut}`;
  // macOS: giriş kabuğu çalıştırır; araçtan çıkınca kabuk açık kalır (komut ve paket adları sabit listeden)
  // Mac'te Node'un resmi .pkg'si /usr/local'ı root'a verir, npm -g izin hatası (EACCES) verir: paket kullanıcının
  // ~/.local klasörüne kurulur, komutu ~/.local/bin'e düşer (bu klasör kabukPathOku ile PATH'te)
  const p = MAC ? pty.spawn(KABUK, ['-l', '-c', kur ? `npm install -g --prefix "$HOME/.local" ${c.paket}` : `${c.komut}; exec "$SHELL" -l`], {
    name: 'xterm-256color', cols: Math.max(20, cols | 0), rows: Math.max(5, rows | 0), cwd: klasor,
    env: { ...temizOrtam(), SHELL: KABUK },
  }) : pty.spawn(process.env.ComSpec || 'cmd.exe', satir, {
    name: 'xterm-256color', cols: Math.max(20, cols | 0), rows: Math.max(5, rows | 0), cwd: klasor,
    env: temizOrtam(), useConpty: true,
  });
  const id = ++sayac;
  cliOturumlar.set(id, p);
  p.onData((d) => { if (win) win.webContents.send('pty:veri', id, d); });
  p.onExit(({ exitCode }) => {
    cliOturumlar.delete(id);
    if (win) win.webContents.send('pty:bitti', id, exitCode);
  });
  return { id, cwd: klasor };
});

app.on('web-contents-created', (_e, wc) => {
  const s = aiSaglayici(wc.session);
  if (!s) return;
  const a = AI_WEB[s];
  wc.setWindowOpenHandler(({ url }) => {
    if (a.giris.test(url)) return { action: 'allow', overrideBrowserWindowOptions: { width: 520, height: 720, autoHideMenuBar: true, webPreferences: { partition: a.bolum } } };
    disari(url);
    return { action: 'deny' };
  });
  wc.on('will-navigate', (e, url) => { if (!a.giris.test(url)) { e.preventDefault(); disari(url); } });
});

app.on('web-contents-created', (_e, wc) => {
  if (wc.session !== session.fromPartition(WEB_BOLUM)) return;
  if (wc.getType() === 'webview') {
    webIzle(wc);
    webSayfalar.add(wc);
    wc.once('destroyed', () => webSayfalar.delete(wc));
  }
  // Giriş açılır pencereleri (Google ile giriş vb.) uygulama içinde açılır; diğer bağlantılar tarayıcıda
  wc.setWindowOpenHandler(({ url }) => {
    if (WEB_GIRIS.test(url)) return { action: 'allow', overrideBrowserWindowOptions: { width: 520, height: 720, autoHideMenuBar: true, webPreferences: { partition: WEB_BOLUM } } };
    disari(url);
    return { action: 'deny' };
  });
  wc.on('will-navigate', (e, url) => { if (!WEB_GIRIS.test(url)) { e.preventDefault(); disari(url); } });
});

function disari(url, tarayici) {
  if (!/^https:\/\/[^\s]+$/i.test(String(url))) return;
  // Giriş sekmesindeki bağlantı, seçilen tarayıcıda açılır (yalnızca bulunan tarayıcılar listesinden)
  const b = tarayici && (tarayiciListesi || []).find((x) => x.exe === tarayici);
  if (b) spawn(b.exe, [url], { detached: true, stdio: 'ignore' }).unref();
  else shell.openExternal(url);
}

// IPC yalnızca kendi arayüz dosyamızdan kabul edilir
function bizden(e) {
  const url = e.senderFrame && e.senderFrame.url;
  return !!url && url.startsWith('file://') && url.includes('/arayuz/index.html');
}

function ipc(ad, fn) {
  ipcMain.handle(ad, async (e, ...a) => {
    if (!bizden(e)) throw new Error('reddedildi');
    try { return await fn(...a); } catch (err) { hataYaz(`${ad}:`, err); throw err; }
  });
}

function dinle(ad, fn) {
  ipcMain.on(ad, (e, ...a) => { if (bizden(e)) fn(...a); });
}

// Panel başka bir Claude Code oturumundan açılmış olsa bile o oturumun işaretleri yeni oturuma geçmesin
function temizOrtam() {
  const env = { ...process.env, COLORTERM: 'truecolor' };
  for (const k of Object.keys(env)) {
    if (/^(CLAUDECODE|CLAUDE_CODE_|CLAUDE_PID|CLAUDE_CONFIG_DIR$|ELECTRON_|CLAUDE_PANEL_|NO_COLOR$)/i.test(k)) delete env[k];
  }
  return env;
}

// ---------------------------------------------------------------- hesaplar
// Her ek hesabın kendi Claude Code ayar klasörü vardır (CLAUDE_CONFIG_DIR): giriş (.credentials.json) ve hesap
// bilgisi (.claude.json) orada ayrı durur, böylece hesap değiştirmek çıkış yaptırmaz. Ana hesap ~/.claude'dur.
// Ek klasördeki alt klasörler (projects, skills, plugins…) ana klasöre bağlantıdır (junction): konuşma kayıtları
// ortaktır, diğer hesapta --resume ile aynı sohbete devam edilir. CLAUDE.md, settings.json gibi dosyalar en yenisi
// kazanacak şekilde iki yönlü eşitlenir.
let ANA_KLASOR = path.join(os.homedir(), '.claude');   // veriler taşındıysa verileriHazirla günceller
const HESAP_ID = /^h[a-z0-9]{4,16}$/;
const PAYLASILMAYAN = new Set(['backups']);   // her hesabın kendi .claude.json yedekleri
const ESITLENEN_DOSYA = (ad) => /\.md$/i.test(ad) || ['settings.json', 'settings.local.json', 'keybindings.json'].includes(ad);
// Yeni hesabın .claude.json'una taşınmayanlar: hesap bilgisi ve hesaba özel önbellekler
const HESABA_OZEL = (k) => ['oauthAccount', 'primaryApiKey', 'customApiKeyResponses', 'knownAccounts', 'userID',
  'claudeCodeFirstTokenDate', 'trainingConsentSettledAt'].includes(k) || /cache|grove|consent|usage/i.test(k);

function ekHesaplar() {
  try {
    const l = JSON.parse(fs.readFileSync(path.join(app.getPath('userData'), 'hesaplar.json'), 'utf8'));
    return Array.isArray(l) ? l.filter((h) => h && HESAP_ID.test(h.id)) : [];
  } catch { return []; }
}
function ekHesaplarYaz(l) {
  const f = path.join(app.getPath('userData'), 'hesaplar.json');
  fs.writeFileSync(f + '.tmp', JSON.stringify(l, null, 2));
  fs.renameSync(f + '.tmp', f);
}
// '' ya da bilinmeyen kimlik: ana hesap
function hesapKlasoru(id) {
  const h = id && ekHesaplar().find((x) => x.id === id);
  return h ? (konum.claude ? path.join(konum.kok, `claude-${h.id}`) : path.join(os.homedir(), `.claude-${h.id}`)) : null;
}
function hesapJsonYolu(id) {
  const k = hesapKlasoru(id);
  return path.join(k || konum.claude || os.homedir(), '.claude.json');
}
function hesapBilgisi(id) {
  try { return JSON.parse(fs.readFileSync(hesapJsonYolu(id), 'utf8').replace(/^﻿/, '')).oauthAccount || null; } catch { return null; }
}
function aktifHesap() {
  const id = ayarOku().aktifHesap || '';
  return hesapKlasoru(id) ? id : '';
}
function hesapOrtami(id) {
  const k = hesapKlasoru(id);
  const yer = konum.kok ? { CLAUDE_CODE_TMPDIR: path.join(konum.kok, 'gecici'), CLAUDE_PANEL_KASA: path.join(konum.kok, 'gizli') } : {};
  return k ? { ...yer, CLAUDE_CONFIG_DIR: k, CLAUDE_PANEL_HESAP: id } : konum.claude ? { ...yer, CLAUDE_CONFIG_DIR: konum.claude } : yer;
}

// Ortak klasör bağlantısı eski yeri gösteriyorsa (veriler taşındı) kaldırılır, yeniden kurulur
function baglantiGuncel(ek, ana) {
  if (!baglantiMi(ek)) return false;
  try { if (path.resolve(fs.readlinkSync(ek)).toLowerCase() === path.resolve(ana).toLowerCase()) return true; } catch { /* okunamadı */ }
  fs.unlinkSync(ek);
  return false;
}
function baglantiMi(p) { try { return fs.lstatSync(p).isSymbolicLink(); } catch { return false; } }

// Ek hesabın klasörünü hazırlar; her oturum açılışında çalışır (ana klasöre sonradan eklenenler de bağlanır)
function hesapHazirla(id) {
  const k = hesapKlasoru(id);
  if (!k) return;
  fs.mkdirSync(k, { recursive: true });
  let girdiler = [];
  try { girdiler = fs.readdirSync(ANA_KLASOR, { withFileTypes: true }); } catch { /* ana klasör yok */ }
  for (const g of girdiler) {
    const ana = path.join(ANA_KLASOR, g.name), ek = path.join(k, g.name);
    try {
      if (g.isDirectory()) {
        if (PAYLASILMAYAN.has(g.name) || baglantiGuncel(ek, ana)) continue;
        if (fs.existsSync(ek)) {
          // Claude bağlantıdan önce kendi klasörünü açmışsa: yalnızca konuşma kayıtları ana klasöre taşınır
          if (g.name !== 'projects') continue;
          klasorTasi(ek, ana);
          fs.rmSync(ek, { recursive: true, force: true });
        }
        fs.symlinkSync(ana, ek, 'junction');
      } else if (g.isFile() && ESITLENEN_DOSYA(g.name)) {
        dosyaEsitle(ana, ek);
      }
    } catch (e) { hataYaz(`hesap klasörü (${g.name}):`, e); }
  }
  // Ek hesapta oluşturulup ana klasörde olmayan eşitlenen dosyalar
  try {
    for (const ad of fs.readdirSync(k)) {
      if (ESITLENEN_DOSYA(ad) && !fs.existsSync(path.join(ANA_KLASOR, ad))) fs.copyFileSync(path.join(k, ad), path.join(ANA_KLASOR, ad));
    }
  } catch (e) { hataYaz('hesap dosyaları:', e); }
  hesapJsonHazirla(k);
}

function klasorTasi(kaynak, hedef) {
  fs.mkdirSync(hedef, { recursive: true });
  for (const g of fs.readdirSync(kaynak, { withFileTypes: true })) {
    const a = path.join(kaynak, g.name), b = path.join(hedef, g.name);
    if (g.isDirectory()) klasorTasi(a, b);
    else if (!fs.existsSync(b)) fs.copyFileSync(a, b);
  }
}

function dosyaEsitle(a, b) {
  let sa, sb = null;
  try { sa = fs.statSync(a); } catch { return; }
  try { sb = fs.statSync(b); } catch { /* yok */ }
  if (sb && Math.abs(sa.mtimeMs - sb.mtimeMs) < 1000) return;
  const [k, h, st] = !sb || sa.mtimeMs > sb.mtimeMs ? [a, b, sa] : [b, a, sb];
  fs.copyFileSync(k, h);
  fs.utimesSync(h, st.atime, st.mtime);
}

// Ek hesabın .claude.json'u ilk kez ana hesabınkinden (hesap bilgisi ve önbellekler olmadan) oluşturulur:
// klasör güven onayları, kurulum ve tema seçimleri tekrar sorulmaz. Kullanıcı düzeyi MCP sunucuları her açılışta eşitlenir.
function hesapJsonHazirla(k) {
  const f = path.join(k, '.claude.json');
  let ana = {};
  try { ana = JSON.parse(fs.readFileSync(hesapJsonYolu(''), 'utf8').replace(/^﻿/, '')); } catch { /* yok */ }
  let ek = null;
  try { ek = JSON.parse(fs.readFileSync(f, 'utf8').replace(/^﻿/, '')); } catch { /* ilk kez */ }
  if (!ek) {
    ek = {};
    for (const [a, v] of Object.entries(ana)) if (!HESABA_OZEL(a)) ek[a] = v;
  } else if (JSON.stringify(ek.mcpServers) === JSON.stringify(ana.mcpServers)) return;
  if (ana.mcpServers) ek.mcpServers = ana.mcpServers; else delete ek.mcpServers;
  fs.writeFileSync(f + '.tmp', JSON.stringify(ek, null, 2));
  fs.renameSync(f + '.tmp', f);
}

ipc('hesaplar', () => {
  const ozet = (id) => {
    const a = hesapBilgisi(id);
    return { id, eposta: (a && a.emailAddress) || '', ad: (a && (a.displayName || a.fullName)) || '' };
  };
  return { aktif: aktifHesap(), liste: [ozet(''), ...ekHesaplar().map((h) => ozet(h.id))] };
});

ipc('hesap:ekle', () => {
  const id = 'h' + Date.now().toString(36);
  ekHesaplarYaz([...ekHesaplar(), { id }]);
  hesapHazirla(id);
  return id;
});

// Listeden kaldırır ve o hesaptan çıkış yapar; klasör (bağlantılarla birlikte) yerinde kalır, hiçbir şey silinmez
ipc('hesap:kaldir', async (id) => {
  if (!HESAP_ID.test(String(id)) || !hesapKlasoru(id)) return false;
  await claudeAuth('logout', id);
  ekHesaplarYaz(ekHesaplar().filter((h) => h.id !== id));
  if (ayarOku().aktifHesap === id) ayarYaz({ aktifHesap: '' });
  return true;
});

// Hesap değiştirirken: her sekmenin sohbet kimliği, sürmekte olan iş ve kaydın varlığı
ipc('sekmeler:durum', () => [...sekmeBilgi].map(([id, b]) => ({
  id, oturum: b.oturum || '', mesgul: !!b.baslangic, kayitVar: !!b.kayit && fs.existsSync(b.kayit),
})));

function klasorMu(p) {
  try { return typeof p === 'string' && fs.statSync(p).isDirectory(); } catch { return false; }
}

const GIZLI_KLASORLER = new Set(['$recycle.bin', 'system volume information', 'desktop.ini', 'thumbs.db']);

ipc('klasor:listele', (dir) => {
  if (!klasorMu(dir)) return null;
  const ogeler = [];
  let girdiler = [];
  try { girdiler = fs.readdirSync(dir, { withFileTypes: true }); } catch { return { yol: dir, ust: null, ogeler, hata: 'Klasör okunamadı' }; }
  for (const g of girdiler) {
    if (GIZLI_KLASORLER.has(g.name.toLowerCase())) continue;
    let st;
    try { st = fs.statSync(path.join(dir, g.name)); } catch { continue; }
    ogeler.push({ ad: g.name, klasor: st.isDirectory(), boyut: st.size, zaman: st.mtimeMs, gizli: g.name.startsWith('.') });
  }
  ogeler.sort((a, b) => (b.klasor - a.klasor) || a.ad.localeCompare(b.ad, 'tr', { numeric: true }));
  const ust = path.dirname(dir);
  return { yol: dir, ust: ust !== dir ? ust : null, ogeler: ogeler.slice(0, 3000) };
});

ipc('klasor:olustur', (ust, ad) => {
  ad = String(ad || '').trim();
  if (!klasorMu(ust)) throw new Error(m('Üst klasör bulunamadı'));
  if (/onedrive/i.test(ust)) throw new Error(m('OneDrive içine klasör oluşturulmaz'));
  if (!ad || ad.length > 120 || /[<>:"/\\|?*\x00-\x1f]/.test(ad) || /^\.+$/.test(ad) || /[. ]$/.test(ad) ||
      /^(con|prn|aux|nul|com\d|lpt\d)(\..*)?$/i.test(ad)) throw new Error(m('Geçersiz klasör adı'));
  const p = path.join(ust, ad);
  if (fs.existsSync(p)) throw new Error(m('Bu adda bir klasör zaten var'));
  fs.mkdirSync(p);
  return p;
});

ipc('dosya:sec', async (baslangic) => {
  const r = await dialog.showOpenDialog(win, {
    title: m('Claude\'a eklenecek dosyaları seç'), properties: ['openFile', 'multiSelections'],
    defaultPath: klasorMu(baslangic) ? baslangic : undefined,
  });
  return r.canceled ? [] : r.filePaths;
});

// Panoda resim varsa geçici bir PNG'ye yazıp yolunu verir (Claude resmi bu yoldan okur)
ipc('pano:resim', () => {
  const img = clipboard.readImage();
  if (img.isEmpty()) return null;
  const d = konum.kok ? path.join(konum.kok, 'gecici', 'pano') : path.join(os.tmpdir(), 'claude-panel');
  fs.mkdirSync(d, { recursive: true });
  const p = path.join(d, `yapistirilan-${Date.now()}.png`);
  fs.writeFileSync(p, img.toPNG());
  return p;
});

// `claude auth …` komutunu arka planda çalıştırır (oturum açık olmasa da çalışır)
function claudeAuth(arg, hesap) {
  return new Promise((coz) => {
    exec(`claude auth ${arg}`, { windowsHide: true, timeout: 20000, env: { ...temizOrtam(), ...hesapOrtami(hesap) }, encoding: 'utf8' },
      (err, out, hata) => coz({ ok: !err, out: String(out || ''), hata: String(hata || (err && err.message) || '') }));
  });
}

// Claude Code'un giriş yaptığı hesap (yalnızca ad, e-posta ve plan türü okunur; hiçbir anahtar okunmaz).
// Giriş durumu `claude auth status` ile sorulur; çıkış yapılmışsa .claude.json'daki eski bilgi "bağlı" sayılmaz.
ipc('hesap', async () => {
  const id = aktifHesap();
  const a = hesapBilgisi(id);
  let st = null;
  const r = await claudeAuth('status', id);
  try { st = JSON.parse(r.out.slice(r.out.indexOf('{'))); } catch { /* claude bulunamadı ya da eski sürüm */ }
  const eposta = (st && st.email) || (a && a.emailAddress) || '';
  if (!eposta) return null;
  return {
    ad: (a && (a.displayName || a.fullName)) || '',
    eposta,
    tur: (st && st.subscriptionType) || (a && (a.organizationType || a.billingType)) || '',
    girisli: st ? !!st.loggedIn : true,
  };
});

ipc('hesap:cikis', async () => {
  const r = await claudeAuth('logout', aktifHesap());
  if (!r.ok) hataYaz('çıkış:', r.hata);
  return r.ok;
});

// ---------------------------------------------------------------- derleme çıktıları (apk, exe, kurulum…)
const CIKTI_UZANTI = /\.(apk|aab|exe|msi|msix|appx|ipa|dmg|appimage)$/i;
const CIKTI_KLASOR = /^(dist|build|builds|out|output|outputs|release|releases|publish|bin|flutter-apk|bundle|kurulumlar|installer|setup|dagitim|dağıtım|uygulama|uygulamalar|cikti|çıktı|ciktilar|çıktılar|derleme|yayin|yayın|kurulum|paket)$/i;
const ATLA_KLASOR = new Set(['node_modules', '.git', '.gradle', '.dart_tool', '.idea', '.vscode', 'venv', '.venv', '__pycache__',
  'pods', 'intermediates', 'tmp', 'temp', 'win-unpacked', '_internal', 'resources', 'cache', '.cache', 'obj', 'ucuncu',
  'site-packages', 'python']);
const ATLA_DOSYA = /^(unins.*|elevate|.*__uninstaller|.*-setup-helper)\.exe$/i;

async function ciktiTara(kok) {
  const bulunan = [];
  let sayac = 0;
  async function gez(d, derinlik, ciktiIcinde) {
    if (derinlik > 7 || sayac > 25000) return;
    let girdiler;
    try { girdiler = await fs.promises.readdir(d, { withFileTypes: true }); } catch { return; }
    for (const g of girdiler) {
      sayac++;
      const p = path.join(d, g.name);
      if (g.isDirectory()) {
        if (ATLA_KLASOR.has(g.name.toLowerCase()) || (g.name.startsWith('.') && g.name !== '.')) continue;
        await gez(p, derinlik + 1, ciktiIcinde || CIKTI_KLASOR.test(g.name));
      } else if ((ciktiIcinde && CIKTI_UZANTI.test(g.name) && !ATLA_DOSYA.test(g.name)) || /\.pdf$/i.test(g.name)) {
        // PDF yalnızca çıktı klasörlerinde değil, projenin her yerinde aranır (Claude'a hazırlatılan belgeler)
        try {
          const st = await fs.promises.stat(p);
          if (st.size > (/\.pdf$/i.test(g.name) ? 1024 : 50 * 1024)) bulunan.push({ yol: p, ad: g.name, klasor: path.basename(d), boyut: st.size, zaman: st.mtimeMs,
            tur: path.extname(g.name).slice(1).toUpperCase() });
        } catch { /* okunamadı */ }
      }
    }
  }
  await gez(kok, 0, CIKTI_KLASOR.test(path.basename(kok)));
  return bulunan.sort((a, b) => b.zaman - a.zaman).slice(0, 20);
}

ipc('ciktilar', async (projeler) => {
  const liste = [...new Set((projeler || []).filter(klasorMu))];
  const sonuc = [];
  for (const p of liste) {
    const c = await ciktiTara(p);
    if (c.length) sonuc.push({ proje: p, ciktilar: c });
  }
  return sonuc.sort((a, b) => b.ciktilar[0].zaman - a.ciktilar[0].zaman);
});

// Dosyayı Gezgin'de, bulunduğu klasörde seçili olarak gösterir
ipc('dosya:goster', (p) => {
  try { if (fs.statSync(p).isFile()) shell.showItemInFolder(p); } catch { /* dosya yok */ }
});

// Çıktıyı yükler: exe/msi/msix/appx Windows'ta çalıştırılır; apk bağlı telefona `adb install` ile kurulur
const YUKLENIR = MAC ? /\.(apk|dmg|pkg|pdf)$/i : /\.(apk|exe|msi|msix|appx|pdf)$/i;
function adbBul() {
  const adaylar = [process.env.ANDROID_HOME, process.env.ANDROID_SDK_ROOT,
    process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Android', 'Sdk'),
    MAC && path.join(os.homedir(), 'Library', 'Android', 'sdk')]
    .filter(Boolean).map((k) => path.join(k, 'platform-tools', MAC ? 'adb' : 'adb.exe'));
  for (const a of adaylar) if (fs.existsSync(a)) return a;
  for (const d of String(process.env.PATH || '').split(path.delimiter)) {
    const a = path.join(d, MAC ? 'adb' : 'adb.exe');
    if (d && fs.existsSync(a)) return a;
  }
  return null;
}
function calistir(exe, arg, sure) {
  return new Promise((coz) => execFile(exe, arg, { windowsHide: true, timeout: sure, encoding: 'utf8' },
    (err, out, hata) => coz({ ok: !err, out: String(out || ''), hata: String(hata || (err && err.message) || '') })));
}
ipc('cikti:yukle', async (p) => {
  try { if (!fs.statSync(p).isFile() || !YUKLENIR.test(p)) return { ok: false, mesaj: m('Bu dosya yüklenemez') }; }
  catch { return { ok: false, mesaj: m('Dosya bulunamadı') }; }
  if (!/\.apk$/i.test(p)) {
    const h = await shell.openPath(p);
    return h ? { ok: false, mesaj: h } : { ok: true, mesaj: /\.pdf$/i.test(p) ? '' : m('Kurulum başlatıldı') };
  }
  const adb = adbBul();
  if (!adb) return { ok: false, mesaj: m('adb bulunamadı (Android SDK platform-tools gerekli)') };
  const d = await calistir(adb, ['devices'], 15000);
  const cihaz = d.out.split(/\r?\n/).slice(1).filter((s) => /\tdevice\s*$/.test(s));
  if (!cihaz.length) return { ok: false, mesaj: m('Bağlı Android cihaz yok (USB hata ayıklama açık mı?)') };
  const r = await calistir(adb, ['install', '-r', p], 180000);
  if (r.ok && /Success/i.test(r.out)) return { ok: true, mesaj: m('Telefona yüklendi') };
  hataYaz('adb install:', r.hata || r.out);
  return { ok: false, mesaj: (r.out + r.hata).trim().split(/\r?\n/).pop() || m('Yükleme başarısız') };
});

// Bilgisayarda kurulu tarayıcılar (Windows kayıt defteri: StartMenuInternet) ve varsayılan tarayıcı
let tarayiciListesi = null;
function exeYolu(komut) {
  const r = /^\s*"([^"]+)"|^\s*(\S+)/.exec(String(komut || ''));
  return r ? (r[1] || r[2]) : '';
}
ipc('tarayicilar', () => new Promise((coz) => {
  if (MAC) return coz([]);   // macOS: giriş bağlantısı varsayılan tarayıcıda açılır
  const betik = `[Console]::OutputEncoding=[Text.Encoding]::UTF8
$r=@()
foreach($k in 'HKCU:\\SOFTWARE\\Clients\\StartMenuInternet','HKLM:\\SOFTWARE\\Clients\\StartMenuInternet','HKLM:\\SOFTWARE\\WOW6432Node\\Clients\\StartMenuInternet'){
  if(Test-Path $k){ Get-ChildItem $k | ForEach-Object {
    $c=Get-Item -LiteralPath (Join-Path $_.PSPath 'shell\\open\\command') -ErrorAction SilentlyContinue
    if($c){ $r+=[pscustomobject]@{ad=[string]$_.GetValue('');komut=[string]$c.GetValue('')} } } }
}
$v=''
$p=(Get-ItemProperty 'HKCU:\\Software\\Microsoft\\Windows\\Shell\\Associations\\UrlAssociations\\https\\UserChoice' -ErrorAction SilentlyContinue).ProgId
if($p){ $c=Get-Item -LiteralPath "Registry::HKEY_CLASSES_ROOT\\$p\\shell\\open\\command" -ErrorAction SilentlyContinue; if($c){ $v=[string]$c.GetValue('') } }
@{liste=@($r);varsayilan=$v}|ConvertTo-Json -Compress -Depth 3`;
  execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', betik],
    { windowsHide: true, timeout: 20000, encoding: 'utf8' }, (err, out) => {
      let j = null;
      try { j = JSON.parse(String(out).trim()); } catch { hataYaz('tarayıcılar:', err ? err.message : 'json'); }
      const varsayilan = exeYolu(j && j.varsayilan).toLowerCase();
      const gorulen = new Set();
      const liste = [];
      for (const b of (j && j.liste) || []) {
        const exe = exeYolu(b.komut);
        if (!exe || gorulen.has(exe.toLowerCase()) || !fs.existsSync(exe)) continue;
        gorulen.add(exe.toLowerCase());
        liste.push({ ad: b.ad || path.basename(exe, '.exe'), exe, varsayilan: exe.toLowerCase() === varsayilan });
      }
      liste.sort((a, b) => (b.varsayilan - a.varsayilan) || a.ad.localeCompare(b.ad));
      tarayiciListesi = liste;
      coz(liste);
    });
}));

ipc('projeKlasorleri', (kok) => {
  if (!klasorMu(kok)) return [];
  try {
    return fs.readdirSync(kok, { withFileTypes: true }).filter((g) => g.isDirectory() && !g.name.startsWith('.'))
      .map((g) => path.join(kok, g.name));
  } catch { return []; }
});

ipc('ayar:oku', () => ayarOku());
ipc('ayar:yaz', (a) => ayarYaz(a || {}));
ipc('tema', (tema) => {
  if (win && BASLIK[tema]) win.setBackgroundColor(BASLIK[tema].color);
});
ipc('pencere:kontrol', (islem) => {
  if (!win) return;
  if (islem === 'kucult') win.minimize();
  else if (islem === 'buyut') { if (win.isMaximized()) win.unmaximize(); else win.maximize(); }
  else if (islem === 'kapat') win.close();
});
ipc('klasor:sec', async () => {
  const r = await dialog.showOpenDialog(win, { title: m('Proje klasörünü seç'), properties: ['openDirectory'] });
  return r.canceled ? null : r.filePaths[0];
});
ipc('klasor:var', (p) => klasorMu(p));
ipc('klasor:ac', (p) => { if (klasorMu(p)) shell.openPath(p); });
// Terminaldeki yollar. Göreli yol sırasıyla oturumun klasöründe, üst klasörlerinde, projeler klasöründe ve son projelerde aranır
ipc('yol:bul', (cwd, metin) => {
  const kokler = [];
  if (klasorMu(cwd)) {
    let k = path.resolve(cwd);
    for (let i = 0; i < 4; i++) { kokler.push(k); const u = path.dirname(k); if (u === k) break; k = u; }
  }
  const a = ayarOku();
  if (typeof a.projeKoku === 'string' && a.projeKoku) kokler.push(a.projeKoku);
  for (const p of (Array.isArray(a.sonProjeler) ? a.sonProjeler : []).slice(0, 8)) if (typeof p === 'string') kokler.push(p);
  return yollar.bul(metin, [...new Set(kokler)]);
});
// Klasör, resim ve PDF açılır; diğer dosyalar hiçbir zaman çalıştırılmaz, yalnızca klasöründe seçili gösterilir
ipc('yol:ac', async (p) => {
  if (typeof p !== 'string' || !path.isAbsolute(p)) return false;
  const t = await yollar.tur(p);
  if (t === 'klasor') return !(await shell.openPath(p));
  if (t === 'dosya') {
    if ((RESIM_UZANTI.test(p) || /\.pdf$/i.test(p)) && !(await shell.openPath(p))) return true;
    shell.showItemInFolder(p);
    return true;
  }
  return false;
});
ipc('disari', (url, tarayici) => disari(url, tarayici));
ipc('pano:oku', () => clipboard.readText());
ipc('pano:yaz', (t) => clipboard.writeText(String(t)));
const soruOrtami = () => ({ ...temizOrtam(), ...hesapOrtami(aktifHesap()) });
ipc('komutlar', (cwd) => komutlar.liste(klasorMu(cwd) ? cwd : null, app.getPath('userData'), soruOrtami()));
ipc('modeller', (zorla) => modeller.liste(app.getPath('userData'), !!zorla, soruOrtami()));
ipc('ev', () => os.homedir());

// Kullanım limitleri: Claude Code, durum satırı (statusLine) komutuna stdin'den JSON verir; içindeki
// rate_limits (5 saatlik oturum ve haftalık limit, yüzde olarak) bu küçük betikle kullanim.json'a yazılır.
// Kullanıcının kendi statusLine komutu varsa o da çalıştırılır ve çıktısı aynen gösterilir.
// Her hesabın limiti ayrıdır: ana hesap kullanim.json, ek hesaplar kullanim-<kimlik>.json
function kullanimDosyasi(id) {
  return path.join(app.getPath('userData'), id && HESAP_ID.test(id) ? `kullanim-${id}.json` : 'kullanim.json');
}
const DURUM_BETIGI = `// AI Panel tarafından oluşturuldu: kullanım limitlerini panele iletir.
const fs = require('fs'), path = require('path'), os = require('os'), { spawnSync } = require('child_process');
let girdi = '';
process.stdin.on('data', (d) => { girdi += d; }).on('end', () => {
  try {
    const r = JSON.parse(girdi).rate_limits;
    if (r && (r.five_hour || r.seven_day)) {
      const hesap = /^h[a-z0-9]{4,16}$/.test(process.env.CLAUDE_PANEL_HESAP || '') ? '-' + process.env.CLAUDE_PANEL_HESAP : '';
      const h = path.join(__dirname, 'kullanim' + hesap + '.json');
      fs.writeFileSync(h + '.tmp', JSON.stringify({ bes: r.five_hour || null, hafta: r.seven_day || null, zaman: Date.now() }));
      fs.renameSync(h + '.tmp', h);
    }
  } catch { /* veri yok */ }
  try {
    const s = JSON.parse(fs.readFileSync(path.join(os.homedir(), '.claude', 'settings.json'), 'utf8').replace(/^\uFEFF/, '')).statusLine;
    if (s && s.command) {
      const o = spawnSync(s.command, { input: girdi, shell: true, encoding: 'utf8', timeout: 5000 });
      if (o.stdout) process.stdout.write(o.stdout);
    }
  } catch { /* kullanıcının durum satırı yok */ }
});
`;

function nodeYolu() {
  for (const d of String(process.env.PATH || '').split(path.delimiter)) {
    const p = path.join(d.replace(/"/g, ''), MAC ? 'node' : 'node.exe');
    try { if (d && fs.statSync(p).isFile()) return p; } catch { /* yok */ }
  }
  return null;
}

function durumSatiri() {
  const node = nodeYolu();
  if (!node) return null;
  const betik = path.join(app.getPath('userData'), 'durum-satiri.js');
  try { if (fs.readFileSync(betik, 'utf8') !== DURUM_BETIGI) throw 0; } catch { fs.writeFileSync(betik, DURUM_BETIGI); }
  return { type: 'command', command: `"${node}" "${betik.split(path.sep).join('/')}"`, padding: 0 };
}

// Bugün harcanan token: ~/.claude/projects altındaki konuşma kayıtlarında (jsonl) her yanıtın usage alanı
// toplanır. Yalnızca bugün değişen dosyalar okunur; boyutu değişmeyen dosyanın sonucu önbellekten gelir.
const kayitOnbellek = new Map();   // yol -> { boyut, gun, mesajlar: Map(id -> usage) }

function gunAnahtari(t) { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; }

async function kayitDosyalari(d, derinlik, bugunBas, liste) {
  let girdiler;
  try { girdiler = await fs.promises.readdir(d, { withFileTypes: true }); } catch { return; }
  for (const g of girdiler) {
    const p = path.join(d, g.name);
    if (g.isDirectory()) { if (derinlik < 4) await kayitDosyalari(p, derinlik + 1, bugunBas, liste); }
    else if (g.name.endsWith('.jsonl')) {
      try { const st = await fs.promises.stat(p); if (st.mtimeMs >= bugunBas) liste.push([p, st.size]); } catch { /* silinmiş */ }
    }
  }
}

// Sohbet → hesap geçmişi: { <session_id>: [[zaman, hesap], …] }. Kayıtlar ortak olduğundan bir mesajın hangi hesapla
// gönderildiği yalnızca buradan bilinir. Panel dışında açılan ya da kaydı olmayan sohbetler ana hesaba sayılır.
const OTURUM_HESAP = path.join(app.getPath('userData'), 'oturum-hesap.json');
let oturumHesap = null;
function oturumHesapOku() {
  if (!oturumHesap) {
    try { oturumHesap = JSON.parse(fs.readFileSync(OTURUM_HESAP, 'utf8')); } catch { oturumHesap = {}; }
  }
  return oturumHesap;
}
function oturumHesapYaz(oturum, hesap, zaman) {
  const t = oturumHesapOku();
  const l = t[oturum] || (t[oturum] = []);
  const son = l[l.length - 1];
  if (son && son[1] === hesap) { son[2] = zaman; return; }   // son görülme zamanı (eskileri temizlemek için)
  l.push([zaman, hesap, zaman]);
  const sinir = Date.now() - 10 * 86400000;
  for (const [k, v] of Object.entries(t)) if (v[v.length - 1][2] < sinir) delete t[k];
  try {
    fs.writeFileSync(OTURUM_HESAP + '.tmp', JSON.stringify(t));
    fs.renameSync(OTURUM_HESAP + '.tmp', OTURUM_HESAP);
  } catch (e) { hataYaz('oturum-hesap:', e); }
}
function mesajHesabi(oturum, zaman) {
  const l = oturumHesapOku()[oturum];
  if (!l) return '';
  let h = l[0][1];
  for (const [z, x] of l) { if (z <= zaman + 1000) h = x; else break; }
  return h;
}

async function bugunkuTokenler(hesap) {
  const bugun = new Date(); bugun.setHours(0, 0, 0, 0);
  const gun = gunAnahtari(bugun);
  const dosyalar = [];
  await kayitDosyalari(path.join(os.homedir(), '.claude', 'projects'), 0, bugun.getTime(), dosyalar);
  const tum = new Map();
  for (const [p, boyut] of dosyalar) {
    let c = kayitOnbellek.get(p);
    if (!c || c.boyut !== boyut || c.gun !== gun) {
      c = { boyut, gun, mesajlar: new Map() };
      let metin = '';
      try { metin = await fs.promises.readFile(p, 'utf8'); } catch { continue; }
      for (const satir of metin.split('\n')) {
        if (!satir.includes('"usage"')) continue;
        try {
          const j = JSON.parse(satir);
          const u = j.message && j.message.usage;
          if (!u || !j.timestamp || gunAnahtari(j.timestamp) !== gun) continue;
          // akış sırasında aynı yanıt birkaç kez yazılır
          c.mesajlar.set(j.message.id || j.uuid, { u, s: j.sessionId || '', z: Date.parse(j.timestamp) });
        } catch { /* yarım satır */ }
      }
      kayitOnbellek.set(p, c);
    }
    for (const [id, x] of c.mesajlar) if (mesajHesabi(x.s, x.z) === hesap) tum.set(id, x.u);
  }
  for (const p of kayitOnbellek.keys()) if (!dosyalar.some(([d]) => d === p)) kayitOnbellek.delete(p);
  return usageTopla(tum);
}

function usageTopla(tum) {
  const t = { giris: 0, cikis: 0, onbellekYazma: 0, onbellekOkuma: 0, mesaj: tum.size };
  for (const u of tum.values()) {
    t.giris += u.input_tokens || 0;
    t.cikis += u.output_tokens || 0;
    t.onbellekYazma += u.cache_creation_input_tokens || 0;
    t.onbellekOkuma += u.cache_read_input_tokens || 0;
  }
  return t;
}

// Bir sohbetin (Claude Code oturumu) tokenleri: hook'un verdiği kayıt dosyası ve yanındaki alt ajan kayıtları
// (<oturum>/subagents/*.jsonl) baştan sona toplanır. Boyutu değişmeyen dosya yeniden okunmaz.
const sohbetOnbellek = new Map();   // yol -> { boyut, mesajlar }

async function dosyaUsage(p) {
  let boyut;
  try { boyut = (await fs.promises.stat(p)).size; } catch { return null; }
  const c = sohbetOnbellek.get(p);
  if (c && c.boyut === boyut) return c.mesajlar;
  const mesajlar = new Map();
  let metin = '';
  try { metin = await fs.promises.readFile(p, 'utf8'); } catch { return null; }
  for (const satir of metin.split('\n')) {
    if (!satir.includes('"usage"')) continue;
    try {
      const j = JSON.parse(satir);
      const u = j.message && j.message.usage;
      if (u) mesajlar.set(j.message.id || j.uuid, u);   // akış sırasında aynı yanıt birkaç kez yazılır
    } catch { /* yarım satır */ }
  }
  sohbetOnbellek.set(p, { boyut, mesajlar });
  return mesajlar;
}

async function sohbetTokenleri(kayit) {
  const tum = new Map();
  const ekle = (m) => { if (m) for (const [id, u] of m) tum.set(id, u); };
  ekle(await dosyaUsage(kayit));
  const alt = path.join(kayit.replace(/\.jsonl$/i, ''), 'subagents');
  let adlar = [];
  try { adlar = (await fs.promises.readdir(alt)).filter((f) => f.endsWith('.jsonl')); } catch { /* alt ajan yok */ }
  for (const f of adlar) ekle(await dosyaUsage(path.join(alt, f)));
  return usageTopla(tum);
}

// Kullanım limitleri claude.ai'den: Claude Web'de giriş yapılmışsa claude.ai'nin kendi Ayarlar > Kullanım sayfasının
// okuduğu uç (/api/organizations/<org>/usage) aynı oturumla okunur. Böylece Web'de, başka cihazda ya da Code'da
// harcanan her şey (hesabın tamamı) dakikada bir ve her yanıt bitince güncellenir; durum satırını beklemek gerekmez.
// Açık bir Claude Web sayfası varsa istek onun içinden atılır (Cloudflare onu tanır), yoksa aynı oturumun çerezleriyle.
const webSayfalar = new Set();
let webSon = 0, webSuruyor = null;

function webYuzde(v) {
  if (!v || typeof v.utilization !== 'number') return null;
  const t = v.resets_at ? Date.parse(v.resets_at) : NaN;
  return { used_percentage: v.utilization, resets_at: Number.isFinite(t) ? Math.round(t / 1000) : null };
}

// claude.ai'ye Web oturumuyla istek atan yardımcı ve kuruluş kimliği; giriş yapılmamışsa null
async function webBaglanti() {
  const ses = session.fromPartition(WEB_BOLUM);
  const cerez = async (ad) => ((await ses.cookies.get({ url: 'https://claude.ai', name: ad }))[0] || {}).value;
  if (!(await cerez('sessionKey'))) return null;   // Claude Web'de giriş yapılmamış
  let org = await cerez('lastActiveOrg');
  const sayfa = [...webSayfalar].find((wc) => !wc.isDestroyed() && /^https:\/\/claude\.ai\//i.test(wc.getURL()));
  const al = async (yol) => {
    if (sayfa) {
      return sayfa.executeJavaScript(`fetch(${JSON.stringify(yol)}, { credentials: 'include', headers: { accept: 'application/json' } })
        .then((r) => (r.ok ? r.json() : null)).catch(() => null)`, false);
    }
    const r = await ses.fetch('https://claude.ai' + yol, { headers: { accept: 'application/json' }, credentials: 'include' });
    return r.ok ? r.json() : null;
  };
  if (!org || !/^[0-9a-f-]{36}$/i.test(org)) {
    const liste = await al('/api/organizations');
    const o = Array.isArray(liste) && (liste.find((x) => (x.capabilities || []).includes('chat')) || liste[0]);
    org = o && o.uuid;
    if (!org || !/^[0-9a-f-]{36}$/i.test(org)) return null;
  }
  return { al, org };
}

async function webKullanimCek() {
  const b = await webBaglanti();
  if (!b) return null;
  const { al, org } = b;
  const u = await al(`/api/organizations/${org}/usage`);
  if (!u || (!u.five_hour && !u.seven_day)) return null;
  const k = { bes: webYuzde(u.five_hour), hafta: webYuzde(u.seven_day), zaman: Date.now(), kaynak: 'web' };
  // Web'de giriş yapılan hesap, paneldeki hangi Claude Code hesabıysa (aynı kuruluş) onun limiti olarak yazılır
  const hesap = ['', ...ekHesaplar().map((h) => h.id)].find((id) => (hesapBilgisi(id) || {}).organizationUuid === org);
  if (hesap === undefined) return null;
  const f = kullanimDosyasi(hesap);
  fs.writeFileSync(f + '.tmp', JSON.stringify(k));
  fs.renameSync(f + '.tmp', f);
  return k;
}

// Aynı anda tek istek; 'zorla' değilse en fazla dakikada bir
function webKullanim(zorla) {
  if (webSuruyor) return webSuruyor;
  if (!zorla && Date.now() - webSon < 60000) return Promise.resolve(null);
  webSon = Date.now();
  webSuruyor = Promise.race([webKullanimCek(), new Promise((r) => setTimeout(() => r(null), 10000))])
    .catch((e) => { hataYaz('web kullanım:', e); return null; })
    .finally(() => { webSuruyor = null; });
  return webSuruyor;
}

// Bir yanıt bitince: sunucu sayımı birkaç saniye geç işleyebildiği için iki kez okunur, arayüze haber verilir
function webKullanimTazele() {
  for (const ms of [2500, 12000]) {
    setTimeout(() => webKullanim(true).then((k) => { if (k && win) win.webContents.send('kullanim:degisti'); }), ms);
  }
}

// Claude Web sohbetinin tokenleri: claude.ai token sayısı vermez; sohbetteki mesajların (yazı, düşünme, araç
// girdi/çıktısı, ek dosya metni) uzunluğundan yaklaşık hesaplanır (~3,5 karakter = 1 token).
async function webSohbetTokenCek(url) {
  const m = /^https:\/\/claude\.ai\/chat\/([0-9a-f-]{36})/i.exec(String(url || ''));
  if (!m) return null;
  const b = await webBaglanti();
  if (!b) return null;
  const s = await b.al(`/api/organizations/${b.org}/chat_conversations/${m[1]}?rendering_mode=messages&render_all_tools=true`);
  if (!s || !Array.isArray(s.chat_messages)) return null;
  const uzunluk = (x) => (x == null ? 0 : typeof x === 'string' ? x.length : JSON.stringify(x).length);
  const t = { giris: 0, cikis: 0, mesaj: 0, sohbet: m[1] };
  for (const msj of s.chat_messages) {
    let n = 0;
    if (Array.isArray(msj.content) && msj.content.length) {
      for (const c of msj.content) n += uzunluk(c.text ?? c.thinking ?? c.input ?? c.content);
    } else n += uzunluk(msj.text);
    for (const e of msj.attachments || []) n += uzunluk(e.extracted_content);
    const tok = Math.round(n / 3.5);
    if (msj.sender === 'assistant') { t.cikis += tok; t.mesaj++; } else t.giris += tok;
  }
  return t;
}
ipc('web:sohbetToken', (url) => Promise.race([webSohbetTokenCek(url), new Promise((r) => setTimeout(() => r(null), 10000))])
  .catch((e) => { hataYaz('web sohbet tokenleri:', e); return null; }));

ipc('kullanim', async () => {
  await webKullanim(false);
  let k = null;
  const hesap = aktifHesap();
  try { k = JSON.parse(fs.readFileSync(kullanimDosyasi(hesap), 'utf8')); } catch { /* bu hesap için henüz veri yok */ }
  let bugun = null;
  try { bugun = await bugunkuTokenler(hesap); } catch (e) { hataYaz('token sayımı:', e); }
  return { ...(k || {}), limit: !!k, bugun, hesap };
});

// ---------------------------------------------------------------- bildirimler
// Claude Code: panel oturumlarına --settings ile hook eklenir. Hook betiği olayı (istek gönderildi, iş bitti,
// izin bekleniyor) olaylar klasörüne küçük bir JSON olarak yazar; ana süreç klasörü izleyip Windows bildirimi gösterir.
// İş bitince projede o işten sonra oluşan apk/exe/kurulum dosyası varsa ayrıca "hazır" bildirimi gelir.
const OLAYLAR = path.join(app.getPath('userData'), 'olaylar');
const KANCA_BETIGI = `// AI Panel tarafından oluşturuldu: Claude Code olaylarını panele iletir (bildirimler için).
const fs = require('fs'), path = require('path');
let girdi = '';
process.stdin.on('data', (d) => { girdi += d; }).on('end', () => {
  try {
    const j = JSON.parse(girdi);
    const o = { olay: j.hook_event_name, sekme: Number(process.env.CLAUDE_PANEL_SEKME) || 0, cwd: j.cwd || process.cwd(),
      mesaj: j.message || '', tur: j.notification_type || '', kayit: j.transcript_path || '', oturum: j.session_id || '',
      kaynak: j.source || '', hesap: process.env.CLAUDE_PANEL_HESAP || '', zaman: Date.now() };
    const d = path.join(__dirname, 'olaylar');
    fs.mkdirSync(d, { recursive: true });
    const f = path.join(d, o.zaman + '-' + process.pid + '.json');
    fs.writeFileSync(f + '.tmp', JSON.stringify(o));
    fs.renameSync(f + '.tmp', f);
  } catch { /* olay yazılamadı; Claude'u bekletme */ }
});
`;

function kancalar() {
  const node = nodeYolu();
  if (!node) return null;
  const betik = path.join(app.getPath('userData'), 'bildirim-kancasi.js');
  try { if (fs.readFileSync(betik, 'utf8') !== KANCA_BETIGI) throw 0; } catch { fs.writeFileSync(betik, KANCA_BETIGI); }
  const h = [{ hooks: [{ type: 'command', command: `"${node}" "${betik.split(path.sep).join('/')}"`, timeout: 10 }] }];
  return { SessionStart: [...h, ...anahtarKancasi(node, null)], UserPromptSubmit: h, Stop: h, Notification: h,
    PreToolUse: anahtarKancasi(node, 'Write|Bash|PowerShell') };
}

// Anahtar ve imzalar C'ye yazılmasın: oturum başında kural bildirilir, yazma girişimi engellenir (anahtar-kancasi.js)
function anahtarKancasi(node, eslesen) {
  if (MAC) return [];
  const betik = path.join(app.getPath('userData'), 'anahtar-kancasi.js');
  const icerik = fs.readFileSync(path.join(__dirname, 'anahtar-kancasi.js'), 'utf8');
  try { if (fs.readFileSync(betik, 'utf8') !== icerik) throw 0; } catch { fs.writeFileSync(betik, icerik); }
  return [{ ...(eslesen ? { matcher: eslesen } : {}), hooks: [{ type: 'command', command: `"${node}" "${betik.split(path.sep).join('/')}"`, timeout: 10 }] }];
}

let aktifSekme = 0;          // arayüzde görünen terminal sekmesi (Claude Web açıksa 0)
const sekmeBilgi = new Map(); // pty id -> { cwd, baslangic }
const bildirimler = new Set(); // tıklanabilsinler diye çöp toplayıcıdan korunur

function bildirimAcik() { return ayarOku().bildirimler !== false; }
function gorunuyor() { return !!win && win.isVisible() && !win.isMinimized() && win.isFocused(); }

function goster(baslik, govde, tikla) {
  if (!bildirimAcik() || !Notification.isSupported()) return;
  const n = new Notification({ title: baslik, body: govde, icon: SIMGE });
  bildirimler.add(n);
  const birak = () => bildirimler.delete(n);
  n.on('click', () => {
    birak();
    if (win) { if (win.isMinimized()) win.restore(); win.show(); win.focus(); }
    if (tikla) tikla();
  });
  n.on('close', birak);
  n.on('failed', (_e, h) => { birak(); hataYaz('bildirim:', h); });
  n.show();
  setTimeout(birak, 10 * 60000);
}

function sure(ms) {
  const sn = Math.round(ms / 1000), iki = (n) => String(n).padStart(2, '0');
  return sn < 3600 ? `${Math.floor(sn / 60)}:${iki(sn % 60)}` : `${Math.floor(sn / 3600)}:${iki(Math.floor(sn / 60) % 60)}:${iki(sn % 60)}`;
}

function sekmeyeGit(id) { if (win) win.webContents.send('git', { sekme: id }); }

// Sohbet tokenleri: kayıt dosyası değiştikçe (iş sürerken de) sekmeye yeni toplam gönderilir; iş bitince sayı kalır.
async function sohbetGonder(id) {
  const b = sekmeBilgi.get(id);
  if (!b || !b.kayit || b.sayiyor) return;
  b.sayiyor = true;
  try {
    let boyut = -1;
    try { boyut = (await fs.promises.stat(b.kayit)).size; } catch { /* henüz yazılmadı */ }
    if (boyut === b.kayitBoyut) return;
    b.kayitBoyut = boyut;
    const t = boyut < 0 ? usageTopla(new Map()) : await sohbetTokenleri(b.kayit);
    if (win) win.webContents.send('sohbet:token', { sekme: id, ...t });
  } catch (e) { hataYaz('sohbet tokenleri:', e); }
  finally { b.sayiyor = false; }
}
setInterval(() => { for (const id of sekmeBilgi.keys()) sohbetGonder(id); }, 2000);

async function olayIsle(o) {
  const id = o.sekme;
  if (!oturumlar.has(id)) return;
  const b = sekmeBilgi.get(id) || {};
  if (o.kayit && o.kayit !== b.kayit) {   // yeni oturum, /clear ya da /resume: sayım o sohbete geçer
    Object.assign(b, { kayit: o.kayit, kayitBoyut: undefined });
    sekmeBilgi.set(id, b);
  }
  if (o.kayit) sohbetGonder(id);
  if (/^[0-9a-f-]{36}$/i.test(o.oturum || '')) {
    b.oturum = o.oturum;
    // Hangi sohbet hangi zamandan beri hangi hesapla sürüyor (Bugün sayısı hesaba göre ayrılsın diye)
    oturumHesapYaz(o.oturum, HESAP_ID.test(o.hesap || '') ? o.hesap : '', o.zaman);
  }
  if (o.olay === 'SessionStart') {
    // /compact bitti: hesap değiştirirken özetlenmesi beklenen sekme yeniden başlatılabilir
    if (o.kaynak === 'compact' && win) win.webContents.send('olay', { sekme: id, tur: 'ozetlendi' });
    return;
  }
  if (o.olay === 'UserPromptSubmit') { b.baslangic = o.zaman; return; }
  const proje = path.basename(b.cwd || o.cwd || '') || 'Claude';
  const onde = gorunuyor() && aktifSekme === id;
  if (o.olay === 'Notification') {
    if (o.tur === 'idle_prompt' || /waiting for your input/i.test(o.mesaj)) return;   // iş bitişi zaten Stop ile bildirilir
    if (!onde) goster(`${proje} · ${m('Claude seni bekliyor')}`, o.mesaj || m('Onay gerekiyor'), () => sekmeyeGit(id));
    if (win) win.webContents.send('olay', { sekme: id, tur: 'bekliyor', mesaj: o.mesaj });
    return;
  }
  if (o.olay !== 'Stop') return;
  webKullanimTazele();
  const bas = b.baslangic || o.zaman;
  b.baslangic = 0;
  // Bu iş sırasında oluşan/güncellenen derleme çıktıları
  let yeni = [];
  try { yeni = (await ciktiTara(b.cwd || o.cwd)).filter((c) => c.zaman >= bas - 2000); } catch (e) { hataYaz('çıktı taraması:', e); }
  if (win) win.webContents.send('olay', { sekme: id, tur: 'bitti', ciktilar: yeni });
  if (yeni.length) {
    const c = yeni[0];
    const ek = yeni.length > 1 ? ` (+${yeni.length - 1})` : '';
    goster(`${proje} · ${c.tur} ${m('hazır')}`, `${c.ad}${ek}\n${m('Tıkla: klasöründe göster')}`, () => shell.showItemInFolder(c.yol));
  } else if (!onde) {
    goster(`${proje} · ${m('Claude işini bitirdi')}`, bas < o.zaman ? `${m('Süre')}: ${sure(o.zaman - bas)}` : m('Yanıt hazır'), () => sekmeyeGit(id));
  }
}

let olayZamanlayici = null;
function olaylariOku() {
  clearTimeout(olayZamanlayici);
  olayZamanlayici = setTimeout(async () => {
    let dosyalar = [];
    try { dosyalar = fs.readdirSync(OLAYLAR).filter((f) => f.endsWith('.json')).sort(); } catch { return; }
    for (const f of dosyalar) {
      const p = path.join(OLAYLAR, f);
      let o = null;
      try { o = JSON.parse(fs.readFileSync(p, 'utf8')); } catch { /* yarım */ }
      try { fs.unlinkSync(p); } catch { /* silinemedi */ }
      if (o) await olayIsle(o).catch((e) => hataYaz('olay:', e));
    }
  }, 150);
}

function olaylariIzle() {
  fs.mkdirSync(OLAYLAR, { recursive: true });
  for (const f of fs.readdirSync(OLAYLAR)) try { fs.unlinkSync(path.join(OLAYLAR, f)); } catch { /* eski olay */ }
  try { fs.watch(OLAYLAR, olaylariOku); } catch (e) { hataYaz('olay izleme:', e); }
  setInterval(olaylariOku, 5000);   // fs.watch bir olayı kaçırırsa
}

dinle('aktifSekme', (id) => { aktifSekme = Number(id) || 0; });

// Claude Web: yanıt yazılırken claude.ai mesaja data-is-streaming="true" koyar ve durdur düğmesi çıkar.
// Bu durum bitince (ve panel önde değilse ya da Code görünümündeyse) bildirim gösterilir. Sayfaya yalnızca okuma yapılır.
let webGorunur = false;
dinle('webGorunur', (v) => { webGorunur = !!v; });

function webIzle(wc) {
  let yaziyor = false, bas = 0, mesgul = false;
  const t = setInterval(async () => {
    if (wc.isDestroyed()) { clearInterval(t); return; }
    if (mesgul || wc.isLoading()) return;
    mesgul = true;
    try {
      const d = await wc.executeJavaScript(`(() => ({
        y: !!document.querySelector('[data-is-streaming="true"], button[aria-label="Stop response"], button[aria-label="Yanıtı durdur"]'),
        b: document.title.replace(/\\s*[-–|]\\s*Claude\\s*$/i, '') }))()`, false);
      if (d.y && !yaziyor) { yaziyor = true; bas = Date.now(); }
      else if (!d.y && yaziyor) {
        yaziyor = false;
        webKullanimTazele();
        if (win) win.webContents.send('web:yanitBitti');
        const gecen = Date.now() - bas;
        if (gecen > 4000 && !(gorunuyor() && webGorunur)) {
          goster(`Claude Web · ${m('Yanıt hazır')}`, `${d.b && d.b !== 'Claude' ? d.b + '\n' : ''}${m('Süre')}: ${sure(gecen)}`,
            () => win && win.webContents.send('git', { web: true }));
        }
      }
    } catch { /* sayfa değişiyor */ }
    mesgul = false;
  }, 1500);
  wc.once('destroyed', () => clearInterval(t));
}

// Panel oturumları için Claude Code teması panelin temasına uyar (açık panelde açık tema; çizgiler ve
// soluk yazılar zeminle uyumlu olur). Kullanıcının genel Claude ayarına dokunulmaz.
function temaAyari(tema) {
  const p = path.join(app.getPath('userData'), `claude-tema-${tema}.json`);
  const ayar = { theme: tema === 'acik' ? 'light' : 'dark' };
  try { const d = durumSatiri(); if (d) ayar.statusLine = d; } catch (e) { hataYaz('durum satırı:', e); }
  try { const h = kancalar(); if (h) ayar.hooks = h; } catch (e) { hataYaz('bildirim kancası:', e); }
  const icerik = JSON.stringify(ayar);
  try { if (fs.readFileSync(p, 'utf8') === icerik) return p; } catch { /* yok */ }
  fs.writeFileSync(p, icerik);
  return p;
}

ipc('pty:ac', ({ cwd, model, cols, rows, tema, giris, tarayici, hesap, devam }) => {
  // hesap: hangi Claude Code hesabıyla (ayrı ayar klasörü); devam: hesap değiştirilince sürdürülen sohbetin kimliği
  const hesapId = hesapKlasoru(hesap) ? hesap : '';
  try { hesapHazirla(hesapId); } catch (e) { hataYaz('hesap hazırlama:', e); }
  const sohbet = !giris && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(devam || '') ? devam : '';
  // Giriş seçilen tarayıcıda açılsın: Claude Code BROWSER değişkenindeki programı kullanır (yalnızca bulunan listeden)
  const secilen = giris && tarayici && (tarayiciListesi || []).find((b) => b.exe === tarayici);
  const klasor = klasorMu(cwd) ? cwd : os.homedir();
  const m = MODEL_KIMLIK.test(model || '') ? model : '';
  const ayar = temaAyari(tema === 'acik' ? 'acik' : 'koyu');
  // cmd /k: Claude'dan çıkınca (/exit) aynı klasörde normal komut istemi kalır.
  // Komut satırı olduğu gibi verilir (yollar tırnaklı; model yalnızca izinli listeden).
  // giris: yalnızca giriş akışı çalışır, bitince sekme "kapandı" olur (cmd /c).
  const satir = giris ? '/c claude auth login --claudeai'
    : `/k claude --settings "${ayar}"${m ? ` --model ${m}` : ''}${sohbet ? ` --resume ${sohbet}` : ''}`;
  const ortam = { ...temizOrtam(), ...hesapOrtami(hesapId), CLAUDE_PANEL_SEKME: String(sayac + 1), ...(secilen ? { BROWSER: secilen.exe } : {}) };
  const boyut = { name: 'xterm-256color', cols: Math.max(20, cols | 0), rows: Math.max(5, rows | 0), cwd: klasor };
  let p;
  if (MAC) {
    // macOS: giriş kabuğu claude'u çalıştırır; /exit sonrası aynı klasörde kabuk açık kalır (Windows'taki cmd /k gibi).
    // Argümanlar kabuğa ayrı ayrı verilir ("$@"): tırnak/kaçış sorunu olmaz.
    const argumanlar = giris ? ['auth', 'login', '--claudeai']
      : ['--settings', ayar, ...(m ? ['--model', m] : []), ...(sohbet ? ['--resume', sohbet] : [])];
    const betik = giris ? 'claude "$@"' : 'claude "$@"; exec "$SHELL" -l';
    p = pty.spawn(KABUK, ['-l', '-c', betik, 'claude', ...argumanlar], { ...boyut, env: { ...ortam, SHELL: KABUK } });
  } else {
    p = pty.spawn(process.env.ComSpec || 'cmd.exe', satir, { ...boyut, env: ortam, useConpty: true });
  }
  const id = ++sayac;
  oturumlar.set(id, p);
  sekmeBilgi.set(id, { cwd: klasor, baslangic: 0, hesap: hesapId });
  p.onData((d) => { if (win) win.webContents.send('pty:veri', id, d); });
  p.onExit(({ exitCode }) => {
    oturumlar.delete(id);
    sekmeBilgi.delete(id);
    if (win) win.webContents.send('pty:bitti', id, exitCode);
  });
  return { id, cwd: klasor, hesap: hesapId };
});
dinle('pty:yaz', (id, veri) => { const p = ptyBul(id); if (p && typeof veri === 'string') p.write(veri); });
dinle('pty:boyut', (id, cols, rows) => {
  const p = ptyBul(id);
  if (p && cols > 0 && rows > 0) try { p.resize(cols | 0, rows | 0); } catch { /* süreç kapanıyor */ }
});
dinle('pty:kapat', (id) => {
  const p = ptyBul(id);
  oturumlar.delete(id);
  cliOturumlar.delete(id);
  if (p) try { p.kill(); } catch { /* zaten kapalı */ }
});

// ============================================================ sistem izleme (sol menüdeki kart)
// İşlemci: os.cpus() süre farkı. Ekran kartı: nvidia-smi sürekli açık kalır ve her 2 sn'de kullanım/güç yazar
// (NVIDIA yoksa gösterilmez). İşlemcinin çektiği gücü Windows yönetici sürücüsü olmadan vermez.
// Claude Code: panel oturumlarının süreç ağacı (cmd → claude → başlattığı her şey: npm, python, sunucular…);
// süreç listesini sürekli açık tek bir PowerShell verir. Arayüz sormayı bırakınca (pencere gizli) ölçüm durur.
const izleme = { gpu: null, surecler: null, onceki: new Map(), oncekiZaman: 0, cpu: null, cpuOnceki: null, son: 0, zaman: null, cocuklar: [] };

function cpuOlc() {
  const z = os.cpus().reduce((a, c) => { const t = c.times; a.top += t.user + t.nice + t.sys + t.idle + t.irq; a.bos += t.idle; return a; }, { top: 0, bos: 0 });
  const o = izleme.cpuOnceki;
  izleme.cpuOnceki = z;
  if (o && z.top > o.top) izleme.cpu = Math.round(100 * (1 - (z.bos - o.bos) / (z.top - o.top)));
}

function satirlarla(c, fn) {
  let kalan = '';
  c.stdout.setEncoding('utf8');
  c.stdout.on('data', (d) => {
    const s = (kalan + d).split(/\r?\n/);
    kalan = s.pop();
    for (const x of s) if (x.trim()) fn(x.trim());
  });
}

function izlemeBaslat() {
  if (izleme.zaman) return;
  cpuOlc();
  if (MAC) {
    // macOS: NVIDIA kartı yok (ekran kartı kartı gizli kalır). Süreç listesi 2 sn'de bir ps ile alınır;
    // rss KB, cputime [gg-][ss:]dd:ss.cc biçimindedir. claudeOlc'nin beklediği birimlere (bayt, 100 ns) çevrilir.
    const ps = spawn('/bin/sh', ['-c', 'while :; do /bin/ps -A -o pid=,ppid=,rss=,cputime=; echo ---; sleep 2; done']);
    ps.on('error', (e) => hataYaz('süreç izleme:', e));
    let liste = new Map();
    satirlarla(ps, (x) => {
      if (x === '---') { claudeOlc(liste); liste = new Map(); return; }
      const [pid, ust, rss, zaman] = x.split(/\s+/);
      let sn = 0;
      const [gun, saat] = (zaman || '0').includes('-') ? zaman.split('-') : ['0', zaman || '0'];
      for (const v of saat.split(':')) sn = sn * 60 + parseFloat(v);
      if (Number(pid)) liste.set(Number(pid), { ust: Number(ust), ram: Number(rss) * 1024, sure: (Number(gun) * 86400 + sn) * 1e7 });
    });
    izleme.cocuklar = [ps];
    izleme.zaman = setInterval(() => {
      cpuOlc();
      if (Date.now() - izleme.son > 10000) izlemeDurdur();
    }, 2000);
    return;
  }
  // Birden fazla kart varsa ilki gösterilir
  const g = spawn('nvidia-smi', ['--query-gpu=index,utilization.gpu,power.draw,power.limit,temperature.gpu,memory.used,memory.total',
    '--format=csv,noheader,nounits', '-lms', '2000'], { windowsHide: true });
  g.on('error', () => { izleme.gpu = null; });
  satirlarla(g, (x) => {
    const [i, k, w, wl, s, mu, mt] = x.split(',').map((v) => parseFloat(v));
    if (i === 0 && Number.isFinite(k)) izleme.gpu = { kullanim: k, guc: Number.isFinite(w) ? w : null, gucSinir: wl, sicaklik: s, vram: mu, vramTop: mt };
  });
  const betik = '$ErrorActionPreference="SilentlyContinue"; while ($true) { ' +
    '$o = foreach ($p in Get-CimInstance Win32_Process -Property ProcessId,ParentProcessId,WorkingSetSize,KernelModeTime,UserModeTime) ' +
    '{ "$($p.ProcessId),$($p.ParentProcessId),$($p.WorkingSetSize),$($p.KernelModeTime + $p.UserModeTime)" }; ' +
    '[Console]::Out.WriteLine($o -join ";"); [Console]::Out.Flush(); Start-Sleep -Milliseconds 2000 }';
  const ps = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', betik], { windowsHide: true });
  ps.on('error', (e) => hataYaz('süreç izleme:', e));
  satirlarla(ps, (x) => {
    const m = new Map();
    for (const s of x.split(';')) {
      const [pid, ust, ram, sure] = s.split(',').map(Number);
      if (pid) m.set(pid, { ust, ram, sure });
    }
    claudeOlc(m);
  });
  izleme.cocuklar = [g, ps];
  izleme.zaman = setInterval(() => {
    cpuOlc();
    if (Date.now() - izleme.son > 10000) izlemeDurdur();
  }, 2000);
}

function izlemeDurdur() {
  clearInterval(izleme.zaman);
  izleme.zaman = null;
  for (const c of izleme.cocuklar) try { c.kill(); } catch { /* kapalı */ }
  izleme.cocuklar = [];
  Object.assign(izleme, { gpu: null, surecler: null, onceki: new Map(), oncekiZaman: 0, cpu: null, cpuOnceki: null });
}

// Oturumların altındaki tüm süreçler: RAM toplamı ve işlemci payı (tüm çekirdeklere göre, Görev Yöneticisi gibi)
function claudeOlc(m) {
  const cocuk = new Map();
  for (const [pid, p] of m) { if (!cocuk.has(p.ust)) cocuk.set(p.ust, []); cocuk.get(p.ust).push(pid); }
  const kume = new Set();
  const yigin = [...oturumlar.values()].map((p) => p.pid).filter((pid) => m.has(pid));
  while (yigin.length) {
    const pid = yigin.pop();
    if (kume.has(pid)) continue;
    kume.add(pid);
    yigin.push(...(cocuk.get(pid) || []));
  }
  const simdi = Date.now();
  const gecen = izleme.oncekiZaman ? simdi - izleme.oncekiZaman : 0;
  let ram = 0, sure = 0;
  for (const pid of kume) {
    const p = m.get(pid), o = izleme.onceki.get(pid);
    ram += p.ram;
    if (o && p.sure >= o) sure += p.sure - o;
  }
  const yeni = new Map();
  for (const pid of kume) yeni.set(pid, m.get(pid).sure);
  izleme.onceki = yeni;
  izleme.oncekiZaman = simdi;
  // süre 100 ns birimindedir
  const cpu = gecen ? Math.min(100, Math.round(1000 * (sure / 1e4 / gecen / os.cpus().length)) / 10) : null;
  izleme.surecler = { oturum: oturumlar.size, adet: kume.size, ram, cpu };
}

ipc('sistem', () => {
  izleme.son = Date.now();
  izlemeBaslat();
  return { cpu: izleme.cpu, gpu: izleme.gpu, claude: oturumlar.size ? izleme.surecler : { oturum: 0, adet: 0, ram: 0, cpu: 0 },
    ram: { top: os.totalmem(), bos: os.freemem() } };
});

function hepsiniKapat() {
  izlemeDurdur();
  for (const p of [...oturumlar.values(), ...cliOturumlar.values()]) try { p.kill(); } catch { /* zaten kapalı */ }
  oturumlar.clear();
  cliOturumlar.clear();
}

// Windows sağ tık menüsünden "AI Panel": komut satırındaki klasör, o klasörde oturum açılır
function argKlasoru(argv) {
  // Geliştirmede `electron .` komutundaki "." proje klasörü sayılmaz
  return argv.slice(1).reverse().find((a) => a && !a.startsWith('-') && (app.isPackaged || a !== '.') && klasorMu(a)) || null;
}
let baslangicKlasoru = argKlasoru(process.argv);
ipc('baslangicKlasoru', () => { const k = baslangicKlasoru; baslangicKlasoru = null; return k; });
app.on('second-instance', (_e, argv) => {
  if (!win) return;
  if (win.isMinimized()) win.restore();
  win.focus();
  const k = argKlasoru(argv);
  if (k) win.webContents.send('klasorGeldi', k);
});
// ---------------------------------------------------------------- verilerin taşınması (ilk açılış ve format sonrası)
const TASIMA = {
  tr: { baslik: 'Veriler taşınıyor', tasi: 'Hafıza, geçmiş ve ayarlar C sürücüsünden uygulamanın yanına taşınıyor. Pencereyi kapatma.',
    acik: 'Claude Code başka bir pencerede açık', acikAlt: 'Verilerin taşınması için açık Claude pencerelerini kapat, sonra Tekrar dene.',
    tekrar: 'Tekrar dene', sonra: 'Sonra taşı', hata: 'Taşıma yapılamadı', hataAlt: 'Hiçbir veri silinmedi. Panel şimdilik eski yeri kullanacak.', devam: 'Devam et',
    eski: 'Eski verilerin bulundu', eskiAlt: 'Önceki Windows kurulumundan kalan hafıza, geçmiş ve ayarlar: ', kullan: 'Bunları kullan', temiz: 'Temiz başla' },
  en: { baslik: 'Moving your data', tasi: 'Memory, history and settings are moving from drive C to the app\'s location. Keep this window open.',
    acik: 'Claude Code is open in another window', acikAlt: 'Close the open Claude windows so the data can be moved, then try again.',
    tekrar: 'Try again', sonra: 'Move later', hata: 'Could not move the data', hataAlt: 'Nothing was deleted. The panel will use the old location for now.', devam: 'Continue',
    eski: 'Your previous data was found', eskiAlt: 'Memory, history and settings from the previous Windows installation: ', kullan: 'Use it', temiz: 'Start fresh' },
  de: { baslik: 'Daten werden verschoben', tasi: 'Gedächtnis, Verlauf und Einstellungen werden von Laufwerk C neben die App verschoben. Fenster nicht schließen.',
    acik: 'Claude Code ist in einem anderen Fenster geöffnet', acikAlt: 'Schließe die offenen Claude-Fenster und versuche es dann erneut.',
    tekrar: 'Erneut versuchen', sonra: 'Später verschieben', hata: 'Verschieben fehlgeschlagen', hataAlt: 'Es wurde nichts gelöscht. Das Panel nutzt vorerst den alten Ort.', devam: 'Weiter',
    eski: 'Frühere Daten gefunden', eskiAlt: 'Gedächtnis, Verlauf und Einstellungen der vorherigen Windows-Installation: ', kullan: 'Verwenden', temiz: 'Neu beginnen' },
};
function tasimaPenceresi() {
  const dil = ayarOku().dil || app.getLocale().slice(0, 2);
  const t = TASIMA[dil] || TASIMA.en;
  const koyu = (ayarOku().tema || 'koyu') !== 'acik';
  const w = new BrowserWindow({ width: 520, height: 250, frame: false, resizable: false, maximizable: false, show: false, icon: SIMGE, center: true,
    backgroundColor: koyu ? '#121110' : '#f3efea', webPreferences: { partition: 'tasima', sandbox: true, contextIsolation: true, nodeIntegration: false } });
  let sec = null, bitti = false;
  w.on('close', (e) => { if (!bitti) e.preventDefault(); });
  w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  w.webContents.on('will-navigate', (e, url) => { e.preventDefault(); const r = /^panel:([01])/.exec(url); if (r && sec) { const f = sec; sec = null; f(r[1] === '1'); } });
  const kacis = (x) => String(x).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  const goster = async (baslik, alt, dugmeler) => {
    const html = `<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'"><style>
body{margin:0;height:100vh;box-sizing:border-box;padding:34px 36px;font:14px/1.5 'Segoe UI',sans-serif;background:${koyu ? '#121110' : '#f3efea'};color:${koyu ? '#e9e2dc' : '#2b2520'};display:flex;flex-direction:column;-webkit-app-region:drag;user-select:none}
h1{font-size:19px;font-weight:600;margin:0 0 8px}p{margin:0;opacity:.75;overflow-wrap:anywhere}.a{margin-top:auto;display:flex;gap:10px;justify-content:flex-end}
a{-webkit-app-region:no-drag;text-decoration:none;color:inherit;padding:9px 18px;border-radius:10px;border:1px solid #8886}a.b{background:#d97757;border-color:#d97757;color:#fff}</style>
<h1>${kacis(baslik)}</h1><p>${kacis(alt)}</p>${dugmeler ? `<div class="a"><a href="panel:0" draggable="false">${kacis(dugmeler[0])}</a>${dugmeler[1] ? `<a class="b" href="panel:1" draggable="false">${kacis(dugmeler[1])}</a>` : ''}</div>` : ''}`;
    await w.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
    w.show();
  };
  return { t, goster, sor: async (b, a, dg) => { const c = new Promise((r) => { sec = r; }); await goster(b, a, dg); return c; },
    ilerle: (i, n) => { if (!w.isDestroyed()) w.setProgressBar(n ? i / n : 2); }, kapat: () => { bitti = true; w.destroy(); } };
}
// true: uygulama yeniden başlıyor, pencere açılmaz
async function verileriHazirla() {
  if (konum.durum.sahipsiz) {
    const p = tasimaPenceresi();
    try {
      if (await p.sor(p.t.eski, p.t.eskiAlt + konum.durum.sahipsiz.ad, [p.t.temiz, p.t.kullan])) await konum.sahiplen();
      else konum.sahiplenme();
      p.kapat();
      app.relaunch();
      app.exit(0);
      return true;
    } catch (e) {
      hataYaz('eski veri:', e);
      await p.sor(p.t.hata, p.t.hataAlt, [p.t.devam]);
      p.kapat();
      return false;
    }
  }
  if (!konum.kok) return false;
  if (!konum.hazirMi()) {
    let p = null;
    try {
      if (konum.tasinacakVar()) {
        p = tasimaPenceresi();
        while (await konum.calisiyor()) {
          if (!(await p.sor(p.t.acik, p.t.acikAlt, [p.t.sonra, p.t.tekrar]))) { p.kapat(); return false; }
        }
        await p.goster(p.t.baslik, p.t.tasi);
      }
      await konum.tasi(p ? p.ilerle : undefined);
      if (p) p.kapat();
    } catch (e) {
      hataYaz('veri taşıma:', e);
      if (p) { await p.sor(p.t.hata, p.t.hataAlt, [p.t.devam]); p.kapat(); }
    }
  }
  if (konum.claude) { ANA_KLASOR = konum.claude; konum.ortamDegiskeni(); }
  return false;
}

app.whenReady().then(async () => {
  if (!tekOrnek) return;
  if (await verileriHazirla()) return;
  // macOS'ta menü çubuğu her zaman vardır: Cmd+C/V/X/A/Z, Cmd+Q, Cmd+H, Cmd+M ancak bu menüyle çalışır.
  Menu.setApplicationMenu(MAC ? Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }, { role: 'windowMenu' }]) : null);
  // Arayüz hiçbir tarayıcı izni (kamera, mikrofon, konum, bildirim…) alamaz
  session.defaultSession.setPermissionRequestHandler((wc, izin, cb) => cb(false));
  session.defaultSession.setPermissionCheckHandler(() => false);
  // Arayüz yalnızca kendi dosyalarını yükleyebilir; dışarıya istek atamaz
  session.defaultSession.webRequest.onBeforeRequest((d, cb) => cb({ cancel: !/^(file|devtools):/i.test(d.url) }));
  kurulumDili();
  webHazirla();
  aiWebHazirla();
  olaylariIzle();
  pencere();
});
app.on('before-quit', hepsiniKapat);
app.on('window-all-closed', () => { if (!win) return; hepsiniKapat(); app.quit(); });   // win yoksa: taşıma penceresi kapandı, asıl pencere açılacak
