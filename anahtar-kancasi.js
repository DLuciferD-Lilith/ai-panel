// AI Panel tarafından oluşturuldu: anahtar ve imza dosyaları sistem diskine (C:) yazılmasın.
// SessionStart: kuralı Claude'a bildirir. PreToolUse: C:'ye anahtar yazan araç çağrısını durdurur.
const fs = require('fs'), path = require('path'), os = require('os');
const DISK = (process.env.SystemDrive || 'C:').toLowerCase();
const KASA = process.env.CLAUDE_PANEL_KASA || '';
const KURAL = 'KURAL (AI Panel): Anahtar, imza, sertifika, keystore, servis hesabi ve parola dosyalarini ' + DISK.toUpperCase()
  + ' diskine ASLA olusturma, tasima veya yedekleme (kullanici klasoru, AppData, Temp, Masaustu dahil). '
  + 'Yeri: projenin kendi klasorunde "gizli" alt klasoru' + (KASA ? ' (proje ' + DISK.toUpperCase() + ' diskindeyse: ' + KASA + ')' : '') + '. '
  + 'Bu klasoru .gitignore icine ekle, derleme/paket/zip/paylasim disinda tut, erisimini yalnizca kullaniciya ver (icacls /inheritance:r), '
  + 'iceriklerini ekrana yazma ve dosyanin yerini kullaniciya soyle. Diger proje dosyalarini da ' + DISK.toUpperCase() + ' diskine koyma.';
const AD = /(\.(jks|keystore|p12|pfx|pem|key|pk8|jwk|ppk|p8|snk|asc|gpg|kdbx|mobileprovision)|(^|[\\/])(key\.properties|id_(rsa|ed25519|ecdsa|dsa)|\.env(\.\w+)?|credentials\.json|service[-_]?account[^\\/]*\.json|[^\\/]*(imza|anahtar|secret|private[-_]?key)[^\\/]*\.(txt|json|key|bin|dat)))$/i;

function ac(p, cwd) {
  p = String(p).trim().replace(/^["']|["']$/g, '');
  const ev = os.homedir();
  p = p.replace(/^(~|\$HOME|\$\{HOME\}|\$env:USERPROFILE|\$env:HOME|%USERPROFILE%)(?=[\\/]|$)/i, () => ev)
    .replace(/\$env:(\w+)|%(\w+)%/gi, (m, a, b) => process.env[a || b] || m)
    .replace(/^\/([a-z])(?=\/|$)/i, '$1:').replace(/^\/tmp(?=\/|$)/, () => os.tmpdir());
  if (/^[a-z]:$/i.test(p)) p += '\\';
  p = path.resolve(cwd, p);
  // Bağlantılar (ör. .claude) gerçek yerine göre değerlendirilir
  let ust = p; const alt = [];
  while (!fs.existsSync(ust) && path.dirname(ust) !== ust) { alt.unshift(path.basename(ust)); ust = path.dirname(ust); }
  try { p = path.join(fs.realpathSync(ust), ...alt); } catch { /* olduğu gibi */ }
  return p;
}
const cde = (p) => path.parse(p).root.toLowerCase().startsWith(DISK);
const parcala = (s) => s.match(/"[^"]*"|'[^']*'|[^\s"']+/g) || [];
const soy = (x) => x.replace(/^["']|["']$/g, '');

function komutSorunu(komut, cwd) {
  for (const b of komut.split(/\r?\n|&&|\|\||[;|]/)) {
    const t = parcala(b.trim());
    if (!t.length) continue;
    const ilkler = t.map((x) => path.basename(soy(x).replace(/\\/g, '/')).toLowerCase().replace(/\.(exe|cmd)$/, ''));
    const secenek = (...adlar) => { const i = t.findIndex((x) => adlar.includes(x.toLowerCase())); return i >= 0 && t[i + 1] ? ac(t[i + 1], cwd) : null; };
    // Yönlendirme:  > C:\...\x.key
    for (const m of b.matchAll(/>{1,2}\s*("[^"]+"|'[^']+'|[^\s&]+)/g)) { const p = ac(m[1], cwd); if (AD.test(p) && cde(p)) return p; }
    if (ilkler.includes('ssh-keygen') && !t.some((x) => /^-[lyRFHBYrD]/.test(x))) {
      const p = secenek('-f') || path.join(os.homedir(), '.ssh'); if (cde(p)) return p;
    }
    if (ilkler.includes('keytool') && t.some((x) => /^-(genkey|genkeypair|importkeystore)$/i.test(x))) {
      const p = secenek('-keystore', '-destkeystore') || path.join(os.homedir(), '.keystore'); if (cde(p)) return p;
    }
    if (ilkler.includes('openssl')) { const p = secenek('-out', '-keyout'); if (p && cde(p) && (AD.test(p) || /gen(rsa|pkey)|-keyout|pkcs12/i.test(b))) return p; }
    const kopya = ilkler.findIndex((x) => ['cp', 'mv', 'copy', 'move', 'xcopy', 'copy-item', 'move-item', 'cpi', 'mi', 'install'].includes(x));
    const yaz = ilkler.some((x) => ['set-content', 'out-file', 'add-content', 'export-pfxcertificate', 'tee', 'tee-object', 'new-item', 'touch'].includes(x));
    if (kopya >= 0) {
      const duz = [];
      for (let i = kopya + 1; i < t.length; i++) {
        if (/^-(destination|path|literalpath)$/i.test(t[i])) continue;
        if (/^-/.test(t[i]) || /^\/[a-z](:\S*)?$/i.test(t[i])) continue;
        duz.push(t[i]);
      }
      const h = secenek('-destination') || (duz.length > 1 ? ac(duz[duz.length - 1], cwd) : null);
      if (h && cde(h) && [...duz, h].some((x) => AD.test(soy(x)))) return h;
    }
    if (yaz) for (const x of t) { const y = soy(x); if (AD.test(y)) { const p = ac(y, cwd); if (cde(p)) return p; } }
  }
  return null;
}

let girdi = '';
process.stdin.on('data', (d) => { girdi += d; }).on('end', () => {
  let j;
  try { j = JSON.parse(girdi.replace(/^\uFEFF/, '')); } catch { return; }
  if (j.hook_event_name === 'SessionStart') { process.stdout.write(KURAL); return; }
  const cwd = j.cwd || process.cwd(), i = j.tool_input || {};
  let yer = null;
  try {
    if (i.file_path && j.tool_name === 'Write') {
      const p = ac(i.file_path, cwd);
      if (cde(p) && (AD.test(p) || /-----BEGIN [A-Z ]*PRIVATE KEY/.test(i.content || ''))) yer = p;
    } else if (i.command) yer = komutSorunu(String(i.command), cwd);
  } catch { /* denetlenemedi: çağrı engellenmez, kural metni geçerli */ }
  if (yer) process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny',
    permissionDecisionReason: 'Anahtar/imza dosyasi ' + DISK.toUpperCase() + ' diskine yazilamaz: ' + yer + '. ' + KURAL } }));
});
