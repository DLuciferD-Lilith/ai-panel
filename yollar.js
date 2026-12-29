// Terminal yazısındaki dosya ve klasör yollarını bulur. Yalnızca diskte gerçekten var olan yollar döner.
// Yollar tam (E:\Projeler\x) ya da göreli (IkiYuz\Karakterler) olabilir; göreli yol verilen köklerde sırayla aranır.
const path = require('path');
const fs = require('fs');
const os = require('os');

const WIN = process.platform === 'win32';
const EN_UZUN = 260;
const YASAK = /["<>|*?`\r\n\t│]/;           // yol bu karakterlerde kesin biter
const SINIR = /[\s.,;:!)\]}'’“”(\[{…]/;      // yol bu karakterlerden önce bitebilir
const bellek = new Map();                    // yol -> { t, tur }

// 'klasor' | 'dosya' | ''. Ağ yolları (\\sunucu) hiç yoklanmaz: yoklamak bile o sunucuya oturum bilgisi yollar.
async function tur(p) {
  if (/^[\\/]{2}/.test(p)) return '';
  const e = bellek.get(p);
  if (e && Date.now() - e.t < 5000) return e.tur;
  let s = '';
  try { const st = await fs.promises.stat(p); s = st.isDirectory() ? 'klasor' : st.isFile() ? 'dosya' : ''; } catch { /* yok */ }
  if (bellek.size > 4000) bellek.clear();
  bellek.set(p, { t: Date.now(), tur: s });
  return s;
}

function coz(ham, kokler) {
  if (/^~[\\/]/.test(ham)) return [path.join(os.homedir(), ham.slice(2))];
  if (WIN) {
    const g = /^\/([a-zA-Z])\/(.*)$/.exec(ham);   // Git Bash: /e/Projeler
    if (g) return [path.resolve(`${g[1]}:\\`, g[2])];
    if (/^[a-zA-Z]:[\\/]/.test(ham)) return [path.resolve(ham)];
    if (/^[\\/]/.test(ham)) return [];
  } else if (ham.startsWith('/')) return [path.resolve(ham)];
  return kokler.map((k) => path.resolve(k, ham));
}

function baslangiclar(metin) {
  const url = [];
  for (const r of metin.matchAll(/\b[a-z][a-z0-9+.-]+:\/\/\S+/gi)) url.push([r.index, r.index + r[0].length]);
  const l = [];
  for (const r of metin.matchAll(/(?<![A-Za-z0-9])[A-Za-z]:[\\/](?![\\/])/g)) l.push({ i: r.index, tam: true });
  for (const r of metin.matchAll(/(?<=^|[\s"'`(\[“‘│])[^\s"'`(\[“‘│<>|*?:]{2,}/g)) {
    const tam = /^(~?[\\/])/.test(r[0]);
    if (tam ? r[0].length > 2 : /[\\/]/.test(r[0]) || /\.[A-Za-z0-9]{1,8}(?=$|[^A-Za-z0-9])/.test(r[0])) l.push({ i: r.index, tam });
  }
  return l.filter((b) => !url.some(([a, z]) => b.i >= a && b.i < z)).sort((a, b) => a.i - b.i).slice(0, 60);
}

async function bul(metin, kokler) {
  metin = String(metin || '').slice(0, 4000);
  const sonuc = [];
  const adlar = [];                          // köklerde bulunamayan yalın dosya adları
  let dolu = 0;
  for (const { i, tam } of baslangiclar(metin)) {
    if (i < dolu) continue;
    let son = i;
    while (son < metin.length && son - i < EN_UZUN && !YASAK.test(metin[son]) && !(metin[son] === ':' && son > i + 1)) son++;
    // en uzundan kısaya: boşluklu adlar ("Arka Plan Silici") da bulunur
    const adaylar = [];
    for (let e = son; e > i + 1; e--) {
      if (e < metin.length && !SINIR.test(metin[e]) && !YASAK.test(metin[e])) continue;
      if (/\s/.test(metin[e - 1])) continue;
      adaylar.push(e);
    }
    let bulundu = null;
    for (const e of adaylar.slice(-60)) {
      const ham = metin.slice(i, e);
      if (/^\.{1,2}$/.test(ham) || (!tam && !/[\\/.]/.test(ham))) continue;
      for (const p of coz(ham, kokler)) {
        const t = await tur(p);
        if (t) { bulundu = { bas: i, son: e, yol: p, tur: t }; break; }
      }
      if (bulundu) break;
    }
    if (bulundu) { sonuc.push(bulundu); dolu = bulundu.son; } else if (!tam) adlar.push({ i, adaylar: adaylar.slice(-60) });
  }
  // "Resimler Saved/Test/ klasöründe, son hali vadiler.jpg": yalın ad, aynı yazıda geçen klasörlerde de aranır
  const klasorler = [...new Set(sonuc.map((b) => (b.tur === 'klasor' ? b.yol : path.dirname(b.yol))))];
  for (const { i, adaylar } of klasorler.length ? adlar : []) {
    let bulundu = null;
    for (const e of adaylar) {
      const ham = metin.slice(i, e);
      if (/[\\/]/.test(ham) || !/[^.\s]\.[A-Za-z0-9]{1,8}$/.test(ham)) continue;
      if (sonuc.some((b) => i < b.son && b.bas < e)) continue;
      for (const k of klasorler) {
        const p = path.join(k, ham);
        if (await tur(p) === 'dosya') { bulundu = { bas: i, son: e, yol: p, tur: 'dosya' }; break; }
      }
      if (bulundu) break;
    }
    if (bulundu) sonuc.push(bulundu);
  }
  return sonuc.sort((a, b) => a.bas - b.bas);
}

module.exports = { bul, tur };
