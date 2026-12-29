# AI Panel

**Claude Code, Codex ve Gemini tek masaüstü uygulamasında.**

[English](README.md) · Türkçe

Projeni seç, başlat ve komut ezberlemeden yapay zekâ ajanınla gerçek bir terminalde çalış. Ücretsiz ve kaynak kodu herkese açık; Windows ve macOS için.

> Resmî olmayan bir projedir. Anthropic, OpenAI ve Google ile bağlantılı değildir; onlar tarafından desteklenmez.
>
> **Not:** ChatGPT (Codex) ve Gemini bölümleri henüz test edilmedi; beklendiği gibi çalışmayabilir.

![AI Panel ana ekranı](docs/images/home-dark.jpg)

## Üç yapay zekâ, tek pencere

Sol üstteki halkalarla Claude, ChatGPT ve Gemini arasında geç (Ctrl+1 / 2 / 3). Her birinin terminal ve web sekmesi var; geçiş yapınca hiçbir şey kapanmaz.

| Codex CLI ve ChatGPT | Gemini CLI ve Gemini |
|---|---|
| ![Codex ekranı](docs/images/codex.jpg) | ![Gemini ekranı](docs/images/gemini.jpg) |

## Özellikler

- **Projeler:** Projeler klasöründe gezin, yeni proje oluştur ya da son projeni tek tıkla aç.
- **Sekmeler:** Birkaç Claude Code oturumunu yan yana çalıştır.
- **Tıklanan yollar:** Terminaldeki yola tıkla; klasör, resim ya da PDF açılsın. Diğer dosyalar çalıştırılmaz, yalnızca klasöründe gösterilir.
- **Dosya ve resim:** Dosyaları sürükleyip bırak ya da panodan resim yapıştır.
- **Model seçimi:** Liste kurulu Claude Code'dan gelir; onu güncelleyince yeni modeller de görünür.
- **Kullanım takibi:** Bugünkü token, oturum limiti ve haftalık limit.
- **Üyelik yenileme:** Panel yenileme tarihini kendisi öğrenemez, tarihi senin belirlemen gerekir: sol alttaki üyelik kartına tıkla ve menüden tarihi seç. Sonrasında kalan günü sayar ve her ay tekrarlar. Üyeliğini iptal ettiysen aynı menüden işaretle.
- **Birden fazla hesap:** Kendi Claude hesaplarını ekle, çıkış yapmadan geçiş yap.
- **Bildirimler:** Claude işini bitirince, onay bekleyince ya da yeni bir çıktı oluşunca haber verir.
- **Görünüm:** Koyu ve açık tema; Türkçe, İngilizce ve Almanca.

### Bütün komutlar elinin altında

`/` komutları gruplu ve açıklamalı. Tıkla, terminale gönderilsin.

<img src="docs/images/commands.jpg" alt="Komut listesi" width="420">

### Çıktılarını bul

Projelerindeki APK, EXE, kurulum ve PDF dosyaları tek yerde toplanır.

![Çıktılar ekranı, açık tema](docs/images/builds-light.jpg)

## Kurulum

Son sürümü [Releases](../../releases) sayfasından indir.

**Gerekenler:** [Claude Code](https://code.claude.com/docs), [Node.js](https://nodejs.org), [Git](https://git-scm.com) ve kullanacağın servislerde kendi hesabın. Bu araçlardan biri eksikse panel kurmayı önerir. Codex CLI ve Gemini CLI isteğe bağlıdır.

### Windows

`AIPanel-Setup-x.y.z.exe` dosyasını çalıştır. Uygulama henüz imzalı olmadığı için "Windows bilgisayarınızı korudu" uyarısı çıkabilir. **Ek bilgi**'ye, sonra **Yine de çalıştır**'a tıkla.

İkinci bir dahili diskin varsa uygulama oraya kurulur. İlk açılışta Claude Code, Codex ve Gemini verilerini (ayarlar, geçmiş ve girişler) C diskinden uygulamanın yanına taşır; böylece format atınca kaybolmaz. **Önce `.claude` klasörünü yedekle.**

Kaldırırken verilerinin silinip silinmeyeceği sorulur. Varsayılan yanıt **Hayır**'dır. Uygulama ikinci diskteyse **Evet** demek Claude Code, Codex ve Gemini geçmişini ve girişlerini de kalıcı olarak siler.

### macOS (12 ve üstü)

`.dmg` dosyasını aç, AI Panel'i Applications'a sürükle. macOS engellerse **Sistem Ayarları → Gizlilik ve Güvenlik** bölümünde **Yine de Aç**'a bas. Intel'de denendi, Apple işlemcide henüz denenmedi.

### İndirdiğin dosyayı doğrula

Her sürümde bir `.sha256` dosyası bulunur. PowerShell'de:

```powershell
Get-FileHash .\AIPanel-Setup-x.y.z.exe -Algorithm SHA256
```

## Gizlilik ve güvenlik

- Panelin sunucusu, istatistik takibi ve reklamı yok. Geliştiriciye hiçbir veri gitmez.
- Ayarlar ve girişler bilgisayarında kalır. Ayrıntılar: [Gizlilik ve sorumluluk](GIZLILIK.md).
- Claude Web sekmesinde giriş yaparsan panel, kullanım limitlerini ve açık sohbetin uzunluğunu claude.ai'den bu oturumla okur. Bu resmî bir API değildir, çalışmayı bırakabilir.
- Claude, ChatGPT ya da Gemini'ye gönderdiklerin o şirketlerin koşullarına tabidir.
- Kamera ve mikrofon izni hiçbir zaman verilmez.
- Proje klasöründeki bir program gerçek `claude`, `codex` ya da `gemini` yerine geçemez. Windows'ta panelin terminalinde betik çalıştırmak için `.\betik.bat` yaz.
- Otomatik güncelleme yoktur. Yeni sürümler için Releases sayfasına bak.

Güvenlik açığı bulursan lütfen **Security** sekmesinden gizli olarak bildir. Ayrıntılar: [SECURITY.md](SECURITY.md).

## Kaynaktan derleme

```
npm install
npm start
npm run dist       # Windows kurulumu
npm run dist:mac   # macOS .dmg (Mac'te)
```

Arayüz düz JavaScript; Electron, xterm.js ve node-pty kullanır. Kod açıklamaları Türkçedir.

## Lisans

[MIT + Commons Clause](LICENSE). AI Panel'i ücretsiz kullanabilir, değiştirebilir ve paylaşabilirsin; ancak onu ya da temelde ona dayanan bir ürünü veya hizmeti satamazsın. Paylaşırken lisans metnini koru.

Claude, ChatGPT, Codex, Gemini ve diğer adlar sahiplerine aittir, yalnızca uyumluluğu anlatmak için kullanılır.
