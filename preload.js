// Arayüze açılan tek kapı: yalnızca aşağıdaki işlevler kullanılabilir (Node / dosya sistemi erişimi yok).
const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('panel', {
  ayarOku: () => ipcRenderer.invoke('ayar:oku'),
  ayarYaz: (a) => ipcRenderer.invoke('ayar:yaz', a),
  tema: (t) => ipcRenderer.invoke('tema', t),
  pencere: (islem) => ipcRenderer.invoke('pencere:kontrol', islem),   // kucult | buyut | kapat
  klasorSec: () => ipcRenderer.invoke('klasor:sec'),
  klasorVar: (p) => ipcRenderer.invoke('klasor:var', p),
  klasorAc: (p) => ipcRenderer.invoke('klasor:ac', p),
  yolBul: (cwd, metin) => ipcRenderer.invoke('yol:bul', cwd, metin),   // yazıdaki, diskte var olan yollar
  yolAc: (p) => ipcRenderer.invoke('yol:ac', p),                       // klasörü aç / dosyayı klasöründe göster
  klasorListele: (p) => ipcRenderer.invoke('klasor:listele', p),
  klasorOlustur: (ust, ad) => ipcRenderer.invoke('klasor:olustur', ust, ad),
  dosyaSec: (p) => ipcRenderer.invoke('dosya:sec', p),
  dosyaYolu: (f) => webUtils.getPathForFile(f),  // sürükle-bırak edilen dosyanın yolu
  disari: (u, tarayici) => ipcRenderer.invoke('disari', u, tarayici),
  tarayicilar: () => ipcRenderer.invoke('tarayicilar'),   // kurulu tarayıcılar (giriş için seçim)
  panoOku: () => ipcRenderer.invoke('pano:oku'),
  panoYaz: (t) => ipcRenderer.invoke('pano:yaz', t),
  panoResim: () => ipcRenderer.invoke('pano:resim'),
  hesap: () => ipcRenderer.invoke('hesap'),
  hesapCikis: () => ipcRenderer.invoke('hesap:cikis'),
  hesaplar: () => ipcRenderer.invoke('hesaplar'),                  // { aktif, liste: [{ id, eposta, ad }] }
  hesapEkle: () => ipcRenderer.invoke('hesap:ekle'),               // yeni hesabın kimliği (giriş ayrıca yapılır)
  hesapKaldir: (id) => ipcRenderer.invoke('hesap:kaldir', id),
  sekmeDurum: () => ipcRenderer.invoke('sekmeler:durum'),          // sohbet kimliği, sürmekte olan iş
  kullanim: () => ipcRenderer.invoke('kullanim'),
  sistem: () => ipcRenderer.invoke('sistem'),   // işlemci, ekran kartı ve Claude Code süreçlerinin kullanımı
  kullanimDegisti: (fn) => ipcRenderer.on('kullanim:degisti', () => fn()),   // claude.ai'den yeni limit geldi
  ciktilar: (projeler) => ipcRenderer.invoke('ciktilar', projeler),
  dosyaGoster: (p) => ipcRenderer.invoke('dosya:goster', p),
  ciktiYukle: (p) => ipcRenderer.invoke('cikti:yukle', p),   // exe/msi çalıştır, apk telefona kur
  projeKlasorleri: (kok) => ipcRenderer.invoke('projeKlasorleri', kok),
  komutlar: (cwd) => ipcRenderer.invoke('komutlar', cwd),
  modeller: (zorla) => ipcRenderer.invoke('modeller', zorla),  // kurulu Claude Code'daki güncel modeller
  ev: () => ipcRenderer.invoke('ev'),
  ptyAc: (o) => ipcRenderer.invoke('pty:ac', o),
  ptyYaz: (id, v) => ipcRenderer.send('pty:yaz', id, v),
  ptyBoyut: (id, c, r) => ipcRenderer.send('pty:boyut', id, c, r),
  ptyKapat: (id) => ipcRenderer.send('pty:kapat', id),
  ptyVeri: (fn) => ipcRenderer.on('pty:veri', (_e, id, d) => fn(id, d)),
  ptyBitti: (fn) => ipcRenderer.on('pty:bitti', (_e, id, kod) => fn(id, kod)),
  aktifSekme: (id) => ipcRenderer.send('aktifSekme', id),
  webGorunur: (v) => ipcRenderer.send('webGorunur', v),
  olay: (fn) => ipcRenderer.on('olay', (_e, o) => fn(o)),          // Claude işi bitirdi / onay bekliyor
  git: (fn) => ipcRenderer.on('git', (_e, h) => fn(h)),            // bildirime tıklanınca gidilecek sekme
  sohbetToken: (fn) => ipcRenderer.on('sohbet:token', (_e, t) => fn(t)),   // Code sekmesindeki sohbetin tokenleri
  webSohbetToken: (url) => ipcRenderer.invoke('web:sohbetToken', url),      // Claude Web sohbetinin tokenleri (yaklaşık)
  webYanitBitti: (fn) => ipcRenderer.on('web:yanitBitti', () => fn()),
  baslangicKlasoru: () => ipcRenderer.invoke('baslangicKlasoru'),       // sağ tık menüsünden gelen klasör
  klasorGeldi: (fn) => ipcRenderer.on('klasorGeldi', (_e, k) => fn(k)),  // panel açıkken sağ tıktan gelen klasör
  // ChatGPT / Gemini bölümleri (saglayici: 'gpt' | 'gemini')
  cliVar: (s) => ipcRenderer.invoke('cli:var', s),                 // Codex / Gemini CLI kurulu mu
  cliAc: (o) => ipcRenderer.invoke('cli:ac', o),                   // { saglayici, cwd, cols, rows, kur }
  resimler: (s) => ipcRenderer.invoke('resimler', s),              // { klasor, toplam, liste: [{ yol, ad, zaman, boyut, onizleme }] }
  resimAc: (p) => ipcRenderer.invoke('resim:ac', p),
  resimGoster: (p) => ipcRenderer.invoke('resim:goster', p),
  resimKopyala: (p) => ipcRenderer.invoke('resim:kopyala', p),
  resimSil: (p) => ipcRenderer.invoke('resim:sil', p),
  resimKlasor: (s) => ipcRenderer.invoke('resim:klasor', s),
  resimKoku: () => ipcRenderer.invoke('resimKoku'),
  resimKokuSec: () => ipcRenderer.invoke('resimKoku:sec'),
  resimKokuSifirla: () => ipcRenderer.invoke('resimKoku:sifirla'),
  webTemizle: (s) => ipcRenderer.invoke('web:temizle', s),          // 'claude' | 'gpt' | 'gemini'
  arkaPlanVar: () => ipcRenderer.invoke('arkaPlan:var'),             // Arka Plan Silici kurulu mu
  arkaPlanSil: (p) => ipcRenderer.invoke('arkaPlan:sil', p),         // resmi Arka Plan Silici'de aç
  gereksinimDurum: () => ipcRenderer.invoke('gereksinim:durum'),     // Node.js / Git / Claude Code kurulu mu
  gereksinimKur: (id) => ipcRenderer.invoke('gereksinim:kur', id),
  surum: () => ipcRenderer.invoke('surum'),
  yasalAc: (hangi) => ipcRenderer.invoke('yasal:ac', hangi),         // 'gizlilik' | 'lisans'
  yenidenBaslat: () => ipcRenderer.invoke('yenidenBaslat'),
  resimYeni: (fn) => ipcRenderer.on('resim:yeni', (_e, r) => fn(r)),   // web'den indirilen resim kaydedildi
});
