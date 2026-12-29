// Terminaldeki dosya ve klasör yollarını tıklanabilir yapar: klasör, resim ve PDF açılır, diğer dosyalar klasöründe seçili gösterilir.
/* global bildir, t */

// Satırın yazısı ve her harfin sütunu (geniş karakterler iki sütun kaplar)
function yolSatiri(term, y) {
  const s = term.buffer.active.getLine(y);
  if (!s) return null;
  let metin = '';
  const yer = [];
  for (let x = 0; x < term.cols; x++) {
    const h = s.getCell(x);
    if (!h || h.getWidth() === 0) continue;
    const k = h.getChars() || ' ';
    for (let i = 0; i < k.length; i++) yer.push({ x: x + 1, y: y + 1 });
    metin += k;
  }
  const uzun = metin.trimEnd().length;
  return { metin: metin.slice(0, uzun), yer: yer.slice(0, uzun), devam: s.isWrapped };
}

// Uzun yol alt satıra taşmış olabilir. Claude satırı kendisi böldüğü için satırlar iki türlü birleştirilir:
// boşluksuz (yol ortadan bölünmüş) ve boşluklu (addaki boşluktan bölünmüş).
function yolMetni(term, y, ara) {
  let metin = '';
  let yer = [];
  for (let k = y - 2; k <= y + 2; k++) {
    const s = k >= 0 ? yolSatiri(term, k) : null;
    if (!s || !s.metin.trim()) { if (k < y) { metin = ''; yer = []; continue; } break; }
    const gir = metin && !s.devam ? s.metin.length - s.metin.trimStart().length : 0;
    if (metin && ara && !s.devam) { metin += ' '; yer.push(yer[yer.length - 1]); }
    metin += s.metin.slice(gir);
    yer = yer.concat(s.yer.slice(gir));
  }
  return { metin, yer };
}

function yolBagla(term, cwdAl) {
  const ac = async (yol) => {
    if (term.hasSelection()) return;            // yazı seçilirken açılmasın
    if (!(await window.panel.yolAc(yol))) bildir(t('Klasör bulunamadı'), true);
  };
  // Claude Code tam ekranda fareyi kendisi dinler: tıklama ona da giderse kendi önizlemesini açar (resmin yalnızca adı ve
  // boyutu görünür), ekranı yeniden çizdiği için bağlantı da kaybolabilir. Bu yüzden yolun üstündeki sol tık ona iletilmez.
  let uzerinde = null;   // { yol, bas, son, bitti }: bitti = bağlantının ekrandan kalktığı an (yeniden çizimde kısa süre kalkar)
  let basilan = null;
  const yakin = (p, e) => Math.abs(p.x - e.clientX) < 5 && Math.abs(p.y - e.clientY) < 5;
  const ustunde = (a, e) => {   // tıklanan hücre yolun içinde mi
    const k = term.element.querySelector('.xterm-screen').getBoundingClientRect();
    const x = Math.floor((e.clientX - k.left) / (k.width / term.cols)) + 1;
    const y = Math.floor((e.clientY - k.top) / (k.height / term.rows)) + 1 + term.buffer.active.viewportY;
    const sira = (p) => p.y * 10000 + p.x;
    return x >= 1 && x <= term.cols && sira({ x, y }) >= sira(a.bas) && sira({ x, y }) <= sira(a.son);
  };
  term.element.addEventListener('mousedown', (e) => {
    basilan = null;
    if (e.button !== 0 || e.shiftKey || e.altKey || term.modes.mouseTrackingMode === 'none') return;
    if (!uzerinde || (uzerinde.bitti && Date.now() - uzerinde.bitti > 500) || !ustunde(uzerinde, e)) return;
    basilan = { yol: uzerinde.yol, x: e.clientX, y: e.clientY };
    e.preventDefault();
    e.stopPropagation();
    term.focus();
  }, true);
  term.element.addEventListener('mouseup', (e) => {
    const b = basilan;
    basilan = null;
    if (!b || e.button !== 0) return;
    e.stopPropagation();
    if (yakin(b, e)) ac(b.yol);
  }, true);
  term.registerLinkProvider({
    provideLinks(no, geri) {
      const y = no - 1;
      const satir = yolSatiri(term, y);
      if (!satir || !satir.metin.trim()) { geri(undefined); return; }
      const denemeler = [yolMetni(term, y, false), yolMetni(term, y, true)];
      Promise.all(denemeler.map((d) => window.panel.yolBul(cwdAl() || '', d.metin))).then((sonuclar) => {
        const l = [];
        sonuclar.forEach((bulunan, n) => bulunan.forEach((b) => {
          const bas = denemeler[n].yer[b.bas];
          const son = denemeler[n].yer[b.son - 1];
          if (bas && son && bas.y <= no && son.y >= no) l.push({ ...b, bas, son, boy: b.son - b.bas });
        }));
        // çakışanlardan en uzunu kalır
        l.sort((a, b) => b.boy - a.boy);
        const sira = (p) => p.y * 10000 + p.x;
        const kalan = [];
        for (const a of l) if (!kalan.some((b) => sira(a.bas) <= sira(b.son) && sira(b.bas) <= sira(a.son))) kalan.push(a);
        geri(kalan.length ? kalan.map((a) => ({
          range: { start: a.bas, end: a.son },
          text: a.yol,
          activate: (e) => { if (!e || e.button === 0) ac(a.yol); },
          hover: () => { uzerinde = { yol: a.yol, bas: a.bas, son: a.son }; },
          leave: () => { if (uzerinde && uzerinde.yol === a.yol) uzerinde.bitti = Date.now(); },
        })) : undefined);
      }).catch(() => geri(undefined));
    },
  });
}
