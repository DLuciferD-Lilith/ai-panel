// "/" komut listesi: kurulu Claude Code'dan okunur (sürüm güncellenince liste de güncellenir),
// + kullanıcının kendi komutları (<Claude ayar klasörü>/commands, <proje>/.claude/commands) ve skill'leri.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync, spawn } = require('child_process');
const { Worker } = require('worker_threads');

// Türkçe açıklama + grup. Listede olmayan komutlar Claude Code'un kendi (İngilizce) açıklamasıyla "Diğer"e düşer.
const TR = {
  clear: ['Oturum', 'Yeni boş oturum başlat (eskisi /resume ile açılabilir)'],
  compact: ['Oturum', 'Konuşmayı özetleyip bağlamda yer aç'],
  resume: ['Oturum', 'Önceki bir konuşmaya devam et'],
  rewind: ['Oturum', 'Konuşmayı / kodu önceki bir noktaya geri al'],
  branch: ['Oturum', 'Konuşmanın bu noktasından dal oluştur'],
  fork: ['Oturum', 'Tüm konuşmayı bilen arka plan ajanı başlat'],
  rename: ['Oturum', 'Konuşmanın adını değiştir'],
  export: ['Oturum', 'Konuşmayı dosyaya veya panoya aktar'],
  copy: ['Oturum', "Claude'un son cevabını panoya kopyala"],
  context: ['Oturum', 'Bağlam doluluğunu renkli tabloyla göster'],
  usage: ['Oturum', 'Maliyet, kullanım limiti ve istatistikler'],
  status: ['Oturum', 'Sürüm, model, hesap ve bağlantı durumu'],
  recap: ['Oturum', 'Oturumun tek satırlık özetini çıkar'],
  btw: ['Oturum', 'Ana işi bölmeden kısa bir yan soru sor'],
  exit: ['Oturum', "Claude Code'dan çık"],
  tasks: ['Oturum', 'Arka planda çalışan işleri yönet'],
  background: ['Oturum', 'Oturumu arka plana gönder, terminali boşalt'],
  subtask: ['Oturum', 'Tüm bağlamla bir alt ajana iş ver'],
  goal: ['Oturum', "Claude'un durmadan önce kontrol edeceği hedef koy"],
  model: ['Model ve mod', 'Yapay zekâ modelini seç'],
  effort: ['Model ve mod', 'Düşünme / çaba seviyesini ayarla'],
  plan: ['Model ve mod', 'Plan modunu aç veya mevcut planı gör'],
  fast: ['Model ve mod', 'Hızlı modu aç/kapat'],
  advisor: ['Model ve mod', 'Önemli anlarda daha güçlü modele danışsın'],
  'output-style': ['Model ve mod', 'Cevap stilini seç'],
  focus: ['Model ve mod', 'Odak görünümü: sadece istem, özet ve cevap'],
  brief: ['Model ve mod', 'Kısa cevap modunu aç/kapat'],
  voice: ['Model ve mod', 'Sesli modu aç/kapat'],
  init: ['Proje', 'Projeyi inceleyip CLAUDE.md oluştur'],
  memory: ['Proje', 'CLAUDE.md dosyalarını ve hafıza ayarlarını düzenle'],
  'add-dir': ['Proje', 'Çalışma klasörü ekle'],
  cd: ['Proje', 'Oturumu başka bir klasöre taşı'],
  review: ['Proje', 'Kod incelemesi yap'],
  'code-review': ['Proje', 'Değişiklikleri hatalara karşı incele'],
  'security-review': ['Proje', 'Bekleyen değişikliklerin güvenlik incelemesi'],
  simplify: ['Proje', 'Değişen kodu sadeleştir ve düzelt'],
  config: ['Ayarlar', 'Ayarları aç'],
  permissions: ['Ayarlar', 'Araç izin kurallarını yönet'],
  hooks: ['Ayarlar', 'Hook ayarlarını gör'],
  mcp: ['Ayarlar', 'MCP sunucularını yönet'],
  plugin: ['Ayarlar', 'Eklentileri yönet'],
  'reload-plugins': ['Ayarlar', 'Bekleyen eklenti değişikliklerini yükle'],
  skills: ['Ayarlar', "Kullanılabilir skill'leri listele"],
  'reload-skills': ['Ayarlar', "Diskte değişen skill'leri yeniden yükle"],
  theme: ['Ayarlar', 'Claude Code temasını değiştir'],
  keybindings: ['Ayarlar', 'Klavye kısayolları dosyasını aç'],
  'scroll-speed': ['Ayarlar', 'Fare tekerleği kaydırma hızı'],
  color: ['Ayarlar', 'Bu oturumun istem çubuğu rengi'],
  tui: ['Ayarlar', 'Terminal görünümü (varsayılan / tam ekran)'],
  ide: ['Ayarlar', 'IDE bağlantılarını yönet'],
  'privacy-settings': ['Ayarlar', 'Gizlilik ayarlarını gör ve değiştir'],
  'auto-mode-setup': ['Ayarlar', 'Otomatik modu ortamına göre ayarla'],
  autocompact: ['Ayarlar', 'Otomatik özetin ne zaman devreye gireceği'],
  statusline: ['Ayarlar', 'Durum satırını ayarla'],
  'terminal-setup': ['Ayarlar', 'Terminal kısayollarını kur'],
  wellbeing: ['Ayarlar', 'Mola hatırlatıcıları ve sessiz saatler'],
  'pause-memory': ['Ayarlar', 'Bu oturumda otomatik hafızayı duraklat'],
  login: ['Hesap', 'Anthropic hesabıyla giriş yap'],
  logout: ['Hesap', 'Hesaptan çıkış yap'],
  upgrade: ['Hesap', 'Daha yüksek limit için planı yükselt'],
  'usage-credits': ['Hesap', 'Kullanım kredilerini ayarla'],
  version: ['Yardım', 'Bu oturumun sürümü'],
  update: ['Yardım', 'En son sürüme geç (konuşma devam eder)'],
  doctor: ['Yardım', 'Kurulumu kontrol et ve sorunları bul'],
  help: ['Yardım', 'Yardım ve komut listesi'],
  bug: ['Yardım', 'Hata bildir'],
  feedback: ['Yardım', "Anthropic'e geri bildirim gönder"],
  powerup: ['Yardım', 'Etkileşimli kısa derslerle özellikleri keşfet'],
  insights: ['Yardım', 'Oturumlarını analiz eden rapor oluştur'],
  loop: ['Otomasyon', 'Bir komutu belli aralıklarla tekrar çalıştır'],
  loops: ['Otomasyon', 'Döngüleri listele / oluştur / sil'],
  schedule: ['Otomasyon', 'Zamanlanmış bulut ajanlarını yönet'],
  workflows: ['Otomasyon', 'İş akışlarına göz at'],
  artifacts: ['Otomasyon', "Yayınladığın artifact'lere göz at"],
  'remote-control': ['Uzak ve bulut', "Bu oturumu telefondan veya claude.ai/code'dan yönet"],
  teleport: ['Uzak ve bulut', "Oturumu buluta gönder ya da claude.ai'daki bir oturumu buraya al"],
  ultraplan: ['Uzak ve bulut', 'Bulutta düzenlenebilir bir plan hazırlat'],
  ultrareview: ['Uzak ve bulut', 'Daldaki hataları bulutta bul ve doğrula'],
  'autofix-pr': ['Uzak ve bulut', "PR'ı izle, çıkan sorunları kendiliğinden düzelt"],
  'remote-env': ['Uzak ve bulut', 'Uzak oturumların ortamını ayarla'],
  'web-setup': ['Uzak ve bulut', "Claude Code web'i GitHub hesabına bağla"],
  desktop: ['Uzak ve bulut', 'Oturuma masaüstü uygulamasında devam et'],
  mobile: ['Uzak ve bulut', 'Mobil uygulamayı indirmek için QR kod göster'],
  diff: ['Proje', 'Kaydedilmemiş değişiklikleri ve tur tur farkları gör'],
  'install-github-app': ['Proje', 'GitHub Actions için Claude uygulamasını kur'],
  'pause-memory': ['Ayarlar', 'Bu oturumda otomatik hafızayı duraklat'],
  sandbox: ['Ayarlar', 'Komutların korumalı alanda (sandbox) çalışmasını ayarla'],
  chrome: ['Ayarlar', 'Claude in Chrome ayarları'],
  'install-slack-app': ['Ayarlar', 'Slack uygulamasını kur'],
  restart: ['Yardım', "Claude Code'u yeniden başlat, oturum devam etsin"],
  'release-notes': ['Yardım', 'Sürüm notlarını gör'],
  'skill-doctor': ['Yardım', "Skill'lerdeki sorunları bul"],
  passes: ['Hesap', 'Arkadaşlarına bir haftalık ücretsiz Claude Code hediye et'],
};

// Eski panelde olmayan, yeni Claude Code ile gelen yerleşik komutlar
for (const [ad, ...v] of [
  ['batch', 'Otomasyon', 'Büyük bir değişikliği planla ve parçalara bölerek yap'],
  ['verify', 'Proje', 'Bir değişikliğin gerçekten çalıştığını doğrula'],
  ['debug', 'Yardım', 'Bu oturumda hata ayıklama günlüğünü aç, sorunu bul'],
  ['run', 'Proje', 'Projenin uygulamasını çalıştırıp değişikliği gör'],
  ['import', 'Ayarlar', 'Başka bir yapay zekâ aracının ayarlarını içe aktar'],
  ['list-agents', 'Otomasyon', 'Alt ajanları ve diğer Claude oturumlarını listele'],
  ['team-onboarding', 'Proje', 'Ekip arkadaşların için Claude Code başlangıç rehberi hazırla'],
  ['fewer-permission-prompts', 'Ayarlar', 'Sık kullanılan güvenli komutlar için izin sorularını azalt'],
  ['update-config', 'Ayarlar', 'Claude Code ayarlarını senin için değiştir'],
]) if (!TR[ad]) TR[ad] = v;

// Bu sürümün listesinden okunamasa da var olan temel komutlar
const TEMEL = ['init', 'review', 'security-review', 'code-review', 'simplify', 'login', 'doctor', 'exit', 'rewind',
  'loop', 'schedule', 'statusline', 'terminal-setup'];
// Dahili / kullanıcıya göre olmayanlar
const GIZLI = new Set(['heapdump', 'workflow-launch-exec', 'pro-trial-expired', 'rate-limit-options', 'install',
  'extra-usage', 'agents']);
// Parametre isteyenler: terminale yazılır ama gönderilmez, kullanıcı tamamlar
const PARAMETRELI = new Set(['add-dir', 'cd', 'btw', 'goal', 'subtask', 'rename', 'color', 'loop']);
const GRUP_SIRASI = ['Oturum', 'Model ve mod', 'Proje', 'Otomasyon', 'Uzak ve bulut', 'Ayarlar', 'Hesap', 'Yardım', 'Diğer',
  'Kendi komutların', "Skill'ler"];

function claudeExe() {
  const adaylar = [];
  if (process.platform === 'darwin') {
    // macOS: ~/.local/bin/claude yerel kurulumda ikili dosyaya bağlantıdır; npm kurulumunda paketin bin/ klasörü taranır.
    const gercek = (p) => { try { return fs.realpathSync(p); } catch { return p; } };
    try {
      const out = execFileSync('/usr/bin/which', ['-a', 'claude'], { encoding: 'utf8' });
      for (const s of out.split(/\r?\n/).filter(Boolean)) {
        const g = gercek(s);
        adaylar.push(g, path.join(path.dirname(g), 'claude.exe'), path.join(path.dirname(g), 'claude'));
        adaylar.push(path.join(path.dirname(s), '..', 'lib', 'node_modules', '@anthropic-ai', 'claude-code', 'bin', 'claude.exe'));
      }
    } catch { /* claude PATH'te değil */ }
    adaylar.push(gercek(path.join(os.homedir(), '.local', 'bin', 'claude')));
    return adaylar.find((p) => { try { return fs.statSync(p).size > 1e6; } catch { return false; } }) || null;
  }
  try {
    const out = execFileSync('where', ['claude'], { encoding: 'utf8', windowsHide: true });
    for (const s of out.split(/\r?\n/).filter(Boolean)) {
      if (/\.exe$/i.test(s)) adaylar.push(s);
      adaylar.push(path.join(path.dirname(s), 'node_modules', '@anthropic-ai', 'claude-code', 'bin', 'claude.exe'));
    }
  } catch { /* claude PATH'te değil */ }
  adaylar.push(path.join(os.homedir(), '.local', 'bin', 'claude.exe'));
  return adaylar.find((p) => { try { return fs.statSync(p).size > 1e6; } catch { return false; } }) || null;
}

// Büyük exe'yi taramak birkaç saniye sürer: arayüzü dondurmamak için ayrı iş parçacığında.
// Her name:"x" için içinde bulunduğu nesne çıkarılır; type:"local…"/"prompt" olanlar komuttur. Açıklama
// description:"…" ya da get description(){…} (son metin = varsayılan durum) olabilir. Bazı komutlar type'sız bir
// yardımcıyla tanımlanır (ör. _j({name:"remote-control",…})): aynı yardımcının içinden komut çıkıyorsa hepsi alınır.
// Açıklaması okunamayan komut '' ile döner (Türkçe açıklaması varsa liste()'de gösterilir).
const TARAYICI = `
const { parentPort, workerData } = require('worker_threads');
const fs = require('fs');
const s = fs.readFileSync(workerData).toString('latin1');
const utf8 = (r) => Buffer.from(r, 'latin1').toString('utf8');
function kapanis(bas) {  // bas'taki "{" ile eşleşen "}" (metin içleri atlanır)
  let d = 0;
  for (let j = bas; j < Math.min(s.length, bas + 3000); j++) {
    const c = s[j];
    if (c === '"' || c === '\\x60') { j++; while (j < s.length && s[j] !== c) { if (s[j] === '\\\\') j++; j++; } continue; }
    if (c === '{') d++;
    else if (c === '}' && --d === 0) return j;
  }
  return -1;
}
function aciklama(p, bas) {
  const m = /(?:^|[,{])description:"((?:[^"\\\\]|\\\\.){3,200})"/.exec(p);
  if (m) return utf8(m[1]);
  const g = p.indexOf('get description(){');
  if (g < 0) return null;
  const son = kapanis(bas + g + 17);
  return son < 0 ? '' : sonMetin(bas + g + 17, son);
}
function sonMetin(bas, son) {  // getter gövdesindeki son metin (şablonda \${…} öncesi kısım)
  let sonuc = '';
  for (let j = bas; j < son; j++) {
    const c = s[j];
    if (c !== '"' && c !== '\\x60') continue;
    let k = j + 1, t = '', dur = false;
    while (k < son && s[k] !== c) {
      if (s[k] === '\\\\') { k += 2; continue; }
      if (c === '\\x60' && s[k] === '$' && s[k + 1] === '{') {  // \${…} atla, sonrasını alma
        dur = true; let d = 0;
        for (k++; k < son; k++) { if (s[k] === '{') d++; else if (s[k] === '}' && --d === 0) break; }
        k++; continue;
      }
      if (!dur) t += s[k];
      k++;
    }
    t = t.replace(/\\s*\\($/, '').trim();
    if (/^[A-Z][a-z]+ [a-z]/.test(t)) sonuc = t;  // açıklamalar büyük harfle başlayan cümle
    j = k;
  }
  return utf8(sonuc);
}
const bul = {};
const sarmal = {};
for (const m of s.matchAll(/name:"([a-z][a-z0-9-]{1,30})"/g)) {
  const ad = m[1];
  const bas = s.lastIndexOf('{', m.index);
  if (bas < 0 || m.index - bas > 400) continue;
  const son = kapanis(bas);
  if (son < 0) continue;
  const p = s.slice(bas, son + 1);
  const ac = aciklama(p, bas);
  if (ac === null) continue;
  const w = /([A-Za-z_$][\\w$]{0,3})\\($/.exec(s.slice(bas - 5, bas));
  if (w && ac) (sarmal[w[1]] = sarmal[w[1]] || []).push([ad, ac]);
  if (/type:"(local-jsx|local|prompt)"/.test(p) && !bul[ad]) bul[ad] = ac;
}
for (const l of Object.values(sarmal)) {
  if (l.length >= 3 && l.some(([ad]) => bul[ad])) for (const [ad, ac] of l) if (!bul[ad]) bul[ad] = ac;
}
parentPort.postMessage(bul);
`;

function tara(exe) {
  return new Promise((ok) => {
    const w = new Worker(TARAYICI, { eval: true, workerData: exe });
    w.once('message', ok);
    w.once('error', () => ok({}));
  });
}

// Claude Code'a komut ve model listesini sorar (0,5-1 sn). Yalnızca başlangıç bilgisi istenir: mesaj gitmez, limitten
// düşmez, sohbet kaydı oluşmaz, kullanıcının kancaları çalışmaz. Claude Code 2.1.3xx'ten beri exe derlenmiş geldiği için
// listeler dosyadan okunamıyor. Yanıt yoksa null döner ve eski yöntem (dosya taraması) kullanılır.
let sonSoru = null;
function sor(ortam, zorla) {
  const kim = (ortam && ortam.CLAUDE_CONFIG_DIR) || '';
  if (!zorla && sonSoru && sonSoru.kim === kim && Date.now() - sonSoru.t < 10 * 60000) return sonSoru.yanit;
  const yanit = new Promise((coz) => {
    const exe = claudeExe();
    if (!exe) return coz(null);
    let p, tampon = '', bitti = false;
    const bitir = (r) => {
      if (bitti) return;
      bitti = true;
      clearTimeout(sure);
      if (!r) sonSoru = null;   // sonraki istekte yeniden sorulur
      coz(r);
      try { p.stdin.end(); p.kill(); } catch { /* kapandı */ }
    };
    const sure = setTimeout(() => bitir(null), 15000);
    try {
      p = spawn(exe, ['-p', '--input-format', 'stream-json', '--output-format', 'stream-json', '--verbose', '--no-session-persistence',
        '--settings', '{"disableAllHooks":true}'], { cwd: os.homedir(), env: ortam || process.env, windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] });
    } catch { return bitir(null); }
    p.once('error', () => bitir(null));
    p.once('exit', () => bitir(null));
    p.stdin.on('error', () => {});
    p.stdout.setEncoding('utf8');
    p.stdout.on('data', (d) => {
      tampon += d;
      for (let i = tampon.indexOf('\n'); i >= 0; i = tampon.indexOf('\n')) {
        const satir = tampon.slice(0, i);
        tampon = tampon.slice(i + 1);
        let j;
        try { j = JSON.parse(satir); } catch { continue; }
        if (j.type !== 'control_response') continue;
        const r = j.response && j.response.response;
        bitir(r && Array.isArray(r.commands) ? { komutlar: r.commands, modeller: Array.isArray(r.models) ? r.models : [] } : null);
      }
    });
    p.stdin.write(JSON.stringify({ type: 'control_request', request_id: '1', request: { subtype: 'initialize' } }) + '\n');
  });
  sonSoru = { kim, t: Date.now(), yanit };
  return yanit;
}

async function yerlesik(veriDir) {
  const exe = claudeExe();
  if (!exe) return {};
  const st = fs.statSync(exe);
  const anahtar = `v3|${exe}|${st.size}|${st.mtimeMs}`;  // v3: tarayıcı değişince eski önbellek geçersiz
  const onbellek = path.join(veriDir, 'komut-onbellek.json');
  try {
    const o = JSON.parse(fs.readFileSync(onbellek, 'utf8'));
    if (o.anahtar === anahtar) return o.liste;
  } catch { /* yok */ }
  const liste = await tara(exe);
  // Boş sonuç da saklanır: derlenmiş exe'yi (300 MB+) her açılışta yeniden taramak gereksiz
  fs.mkdirSync(veriDir, { recursive: true });
  fs.writeFileSync(onbellek, JSON.stringify({ anahtar, liste }));
  return liste;
}

function onBilgi(metin) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(metin);
  const alan = (ad) => {
    const r = m && new RegExp(`^${ad}:[ \\t]*(.*)$`, 'm').exec(m[1]);
    if (!r) return '';
    let v = r[1].trim();
    if (/^[>|][+-]?$/.test(v)) {  // YAML çok satırlı değer: sonraki girintili satırlar
      const sonra = m[1].slice(r.index + r[0].length).split(/\r?\n/).slice(1);
      const satirlar = [];
      for (const s of sonra) { if (/^\s+\S/.test(s)) satirlar.push(s.trim()); else if (s.trim()) break; }
      v = satirlar.join(' ');
    }
    return v.replace(/^["']|["']$/g, '');
  };
  const govde = m ? metin.slice(m[0].length) : metin;
  const ilk = govde.split(/\r?\n/).map((s) => s.trim()).find((s) => s && !s.startsWith('#')) || '';
  return { ad: alan('name'), aciklama: alan('description') || ilk };
}

function kendiKomutlari(kok) {
  const out = [];
  const gez = (d, onek) => {
    let girdiler;
    try { girdiler = fs.readdirSync(d, { withFileTypes: true }); } catch { return; }
    for (const g of girdiler) {
      const p = path.join(d, g.name);
      if (g.isDirectory()) gez(p, onek + g.name + ':');
      else if (g.name.toLowerCase().endsWith('.md')) {
        try {
          const b = onBilgi(fs.readFileSync(p, 'utf8').slice(0, 4000));
          out.push({ ad: onek + g.name.slice(0, -3), aciklama: b.aciklama.slice(0, 140) });
        } catch { /* okunamadı */ }
      }
    }
  };
  gez(kok, '');
  return out;
}

function skilller(kok) {
  const out = [];
  let girdiler;
  try { girdiler = fs.readdirSync(kok, { withFileTypes: true }); } catch { return out; }
  for (const g of girdiler) {
    if (!g.isDirectory()) continue;
    try {
      const b = onBilgi(fs.readFileSync(path.join(kok, g.name, 'SKILL.md'), 'utf8').slice(0, 4000));
      out.push({ ad: b.ad || g.name, aciklama: b.aciklama.slice(0, 140) });
    } catch { /* SKILL.md yok */ }
  }
  return out;
}

// anaKlasor: Claude Code'un ayar klasörü (veriler panelin yanındaysa orası, değilse ~/.claude)
async function liste(cwd, veriDir, ortam, anaKlasor) {
  const [taranan, yanit] = await Promise.all([yerlesik(veriDir), sor(ortam)]);
  const yer = { ...taranan };
  const yetenek = [];   // kullanıcının, hesabın ve eklentilerin skill'leri
  for (const k of (yanit && yanit.komutlar) || []) {
    if (!k || !/^[a-z0-9][\w:.-]*$/i.test(k.name || '')) continue;   // __ ile başlayanlar dahili
    const ac = String(k.menuDescription || k.description || '');
    if (k.builtin) yer[k.name] = ac; else yetenek.push({ ad: k.name, aciklama: ac.replace(/ \((user|project)\)$/, '').slice(0, 140) });
  }
  // Yanıtta yalnızca yazıyla çalışan komutlar var (/resume gibi ekran açanlar yok); dosyadan da okunamadıysa bilinen liste eklenir
  if (Object.keys(taranan).length <= 20) for (const ad of Object.keys(TR)) if (!(ad in yer)) yer[ad] = '';
  const hepsi = new Map();
  // orijinal: Claude Code'un kendi (İngilizce) açıklaması; arayüz İngilizceyken o gösterilir
  const ekle = (ad, grup, aciklama) => {
    if (!hepsi.has(ad)) hepsi.set(ad, { ad, grup, aciklama, orijinal: yer[ad] || '', parametre: PARAMETRELI.has(ad) });
  };
  for (const [ad, ac] of Object.entries(yer)) {
    if (GIZLI.has(ad) || /^\((removed|deprecated)\)|^Renamed/i.test(ac) || (!ac && !TR[ad])) continue;
    ekle(ad, TR[ad] ? TR[ad][0] : 'Diğer', TR[ad] ? TR[ad][1] : ac);
  }
  for (const ad of TEMEL) if (TR[ad]) ekle(ad, TR[ad][0], TR[ad][1]);
  const ev = anaKlasor || path.join(os.homedir(), '.claude');
  const kaynaklar = [path.join(ev, 'commands'), cwd && path.join(cwd, '.claude', 'commands')].filter(Boolean);
  for (const k of kaynaklar) for (const c of kendiKomutlari(k)) ekle(c.ad, 'Kendi komutların', c.aciklama);
  for (const k of [path.join(ev, 'skills'), cwd && path.join(cwd, '.claude', 'skills')].filter(Boolean)) {
    for (const s of skilller(k)) ekle(s.ad, "Skill'ler", s.aciklama);
  }
  for (const s of yetenek) ekle(s.ad, "Skill'ler", s.aciklama);
  const sira = (g) => { const i = GRUP_SIRASI.indexOf(g); return i < 0 ? 99 : i; };
  return [...hepsi.values()].sort((a, b) => sira(a.grup) - sira(b.grup) || a.ad.localeCompare(b.ad));
}

module.exports = { liste, sor, GRUP_SIRASI, claudeExe };
