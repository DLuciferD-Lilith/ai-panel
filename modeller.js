// Model listesi: önce Claude Code'a sorulur (komutlar.js, sor); yanıt yoksa exe taranır.
// Kurulu Claude Code'dan okunur (Claude Code güncellenince yeni modeller setup gerekmeden gelir).
// Her aileden (Opus, Sonnet, Fable, Haiku) en yüksek sürüm alınır. Yalnızca hem kimliği (claude-opus-5-5) hem de
// menü adı (Opus 5.5) exe'de geçenler sayılır; böylece kodda adı geçen ama henüz çıkmamış modeller listeye girmez.
const fs = require('fs');
const path = require('path');
const { Worker } = require('worker_threads');
const { claudeExe, sor } = require('./komutlar');

// Menüdeki sıra; exe okunamazsa bu sürümler kullanılır
const VARSAYILAN = [['opus', 5, 5], ['sonnet', 5, 5], ['fable', 5, 1], ['haiku', 5, 5]];

const TARAYICI = `
const { parentPort, workerData } = require('worker_threads');
const fs = require('fs');
const s = fs.readFileSync(workerData).toString('latin1');
const kimlik = {};
for (const m of s.matchAll(/claude-(opus|sonnet|fable|haiku)-(\\d{1,2})(?:-(\\d{1,2})(?!\\d))?(?!\\d)/g)) {
  const k = m[1] + ' ' + m[2] + (m[3] ? '.' + m[3] : '');
  kimlik[k] = (kimlik[k] || 0) + 1;
}
const adlar = new Set();
for (const m of s.matchAll(/(Opus|Sonnet|Fable|Haiku) (\\d{1,2}(?:\\.\\d{1,2})?)(?![\\d.])/g)) adlar.add(m[1].toLowerCase() + ' ' + m[2]);
parentPort.postMessage(Object.keys(kimlik).filter((k) => kimlik[k] >= 3 && adlar.has(k)));
`;

function tara(exe) {
  return new Promise((ok) => {
    const w = new Worker(TARAYICI, { eval: true, workerData: exe });
    w.once('message', ok);
    w.once('error', () => ok([]));
  });
}

function olustur(bulunan) {
  const enIyi = new Map(VARSAYILAN.map(([a, b, k]) => [a, [b, k]]));
  for (const s of bulunan) {
    const [aile, surum] = s.split(' ');
    const [b, k = 0] = surum.split('.').map(Number);
    const eski = enIyi.get(aile);
    if (!eski || b > eski[0] || (b === eski[0] && k > eski[1])) enIyi.set(aile, [b, k]);
  }
  return [...enIyi].map(([aile, [b, k]]) => ({
    id: `claude-${aile}-${b}${k ? `-${k}` : ''}`,
    aile,
    ad: `Claude ${aile[0].toUpperCase()}${aile.slice(1)} ${b}${k ? `.${k}` : ''}`,
  }));
}

// zorla: önbelleği atla (arayüzdeki yenile düğmesi)
async function liste(veriDir, zorla = false, ortam) {
  const yanit = await sor(ortam, zorla);
  const sorulan = ((yanit && yanit.modeller) || []).map((x) => /^claude-(opus|sonnet|fable|haiku)-(\d{1,2})(?:-(\d{1,2}))?$/.exec((x && x.resolvedModel) || ''))
    .filter(Boolean).map((r) => `${r[1]} ${r[2]}${r[3] ? `.${r[3]}` : ''}`);
  if (sorulan.length) return olustur(sorulan);
  const exe = claudeExe();
  if (!exe) return olustur([]);
  const st = fs.statSync(exe);
  const anahtar = `${exe}|${st.size}|${st.mtimeMs}`;
  const onbellek = path.join(veriDir, 'model-onbellek.json');
  if (!zorla) {
    try {
      const o = JSON.parse(fs.readFileSync(onbellek, 'utf8'));
      if (o.anahtar === anahtar) return olustur(o.bulunan);
    } catch { /* yok */ }
  }
  const bulunan = await tara(exe);
  if (bulunan.length) {
    fs.mkdirSync(veriDir, { recursive: true });
    fs.writeFileSync(onbellek, JSON.stringify({ anahtar, bulunan }));
  }
  return olustur(bulunan);
}

module.exports = { liste };
