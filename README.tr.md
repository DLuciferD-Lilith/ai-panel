# AI Panel

**Claude Code, Codex ve Gemini'yi tek pencerede kullanmanı sağlayan masaüstü uygulaması.**

[English](README.md) · Türkçe

AI Panel, yapay zekâ araçlarını komut ezberlemeden kullanabilmen için hazırlandı. Projeni seçip başlat düğmesine bastığında, seçtiğin araç o projenin klasöründe gerçek bir terminalde açılır. Uygulama tamamen ücretsizdir ve kaynak kodu herkese açıktır. Windows sürümünü şimdi indirebilirsin, macOS sürümü ise daha sonra eklenecek. Satılması yasaktır.

> AI Panel bağımsız bir projedir. Anthropic, OpenAI veya Google ile bir bağlantısı yoktur ve bu şirketler tarafından desteklenmez.
>
> **Not:** ChatGPT (Codex) ve Gemini bölümleri henüz test edilmedi, bu yüzden beklediğin gibi çalışmayabilir.

![AI Panel ana ekranı](docs/images/home-dark.jpg)

## Üç yapay zekâ, tek pencere

Claude, ChatGPT ve Gemini arasında sol üstteki halkalara tıklayarak ya da Ctrl+1, Ctrl+2 ve Ctrl+3 kısayollarıyla geçebilirsin. Her birinin ayrı bir terminal sekmesi ve web sekmesi vardır. Birinden diğerine geçtiğinde açık olan işlerin kapanmaz, bıraktığın yerde seni bekler.

| Codex CLI ve ChatGPT | Gemini CLI ve Gemini |
|---|---|
| ![Codex ekranı](docs/images/codex.jpg) | ![Gemini ekranı](docs/images/gemini.jpg) |

## Neler yapabilirsin?

- **Projelerini yönetebilirsin.** Projeler klasöründe gezinebilir, yeni bir proje oluşturabilir ya da son çalıştığın projeyi tek tıkla açabilirsin.
- **Aynı anda birden fazla oturum açabilirsin.** Claude Code oturumların ayrı sekmelerde yan yana çalışır.
- **Terminaldeki dosya yollarına tıklayabilirsin.** Klasörler, resimler ve PDF'ler doğrudan açılır. Diğer dosyalar güvenlik için çalıştırılmaz, yalnızca bulundukları klasörde gösterilir.
- **Dosya ve resim ekleyebilirsin.** Dosyaları pencereye sürükleyip bırakman ya da kopyaladığın bir resmi yapıştırman yeterlidir.
- **Modeli listeden seçebilirsin.** Liste, bilgisayarında kurulu olan Claude Code'dan alınır. Claude Code'u güncellediğinde yeni modeller de listeye eklenir.
- **Kullanımını takip edebilirsin.** Bugün harcadığın token miktarını, oturum limitini ve haftalık limitini ekranda görürsün.
- **Üyeliğinin yenilenmesine kaç gün kaldığını görebilirsin.** Panel bu tarihi kendisi öğrenemediği için bir kez senin girmen gerekir. Sol alttaki üyelik kartına tıklayıp tarihi seçtiğinde panel kalan günleri sayar ve her ay baştan başlar. Üyeliğini iptal ettiysen bunu da aynı menüden belirtebilirsin.
- **Birden fazla Claude hesabı kullanabilirsin.** Kendi hesaplarını ekledikten sonra çıkış yapmadan aralarında geçiş yapabilirsin.
- **Bildirim alabilirsin.** Claude işini bitirdiğinde, senden onay beklediğinde ya da yeni bir çıktı oluşturduğunda panel sana haber verir.
- **Görünümü değiştirebilirsin.** Koyu ve açık tema ile Türkçe, İngilizce ve Almanca dil seçenekleri vardır.

### Komutları ezberlemene gerek yok

`/` ile başlayan bütün komutlar, ne işe yaradıklarını anlatan açıklamalarla birlikte gruplanmış olarak listelenir. Kullanmak istediğin komuta tıkladığında komut terminale gönderilir.

<img src="docs/images/commands.jpg" alt="Komut listesi" width="420">

### Çıktıların tek yerde

Projelerinde oluşan APK, EXE, kurulum ve PDF dosyaları tek bir ekranda toplanır. Böylece bir dosyayı bulmak için klasörleri tek tek dolaşman gerekmez.

![Çıktılar ekranı, açık tema](docs/images/builds-light.jpg)

## Kurulum

Son sürümü [Releases](../../releases) sayfasından indirebilirsin.

Panelin çalışması için bilgisayarında [Claude Code](https://code.claude.com/docs), [Node.js](https://nodejs.org) ve [Git](https://git-scm.com) bulunmalıdır. Eksik olan varsa panel bunu fark eder ve kurmayı önerir. Codex CLI ve Gemini CLI isteğe bağlıdır. Kullanacağın her hizmet için kendi hesabının olması gerekir.

### Windows

İndirdiğin `AIPanel-Setup-x.y.z.exe` dosyasını çalıştır. Uygulama henüz dijital olarak imzalanmadığı için Windows "Windows bilgisayarınızı korudu" uyarısını gösterebilir. Bu durumda önce **Ek bilgi**, ardından **Yine de çalıştır** seçeneğine tıkla.

Bilgisayarında ikinci bir dahili disk varsa uygulama o diske kurulur. Panel kendi ayarlarını ve giriş bilgilerini uygulamanın yanındaki `AI Panel Verileri` klasöründe tutar. Mevcut Claude Code, Codex ve Gemini verilerini taşımaz, bu dosyalar oldukları yerde kalır.

Uygulamayı kaldırırken verilerinin de silinip silinmeyeceği sorulur ve varsayılan yanıt **Hayır**'dır. **Evet** seçeneği panelin veri klasöründeki her şeyi kalıcı olarak siler. 1.2.6 veya daha eski bir sürüm Claude Code, Codex ya da Gemini verilerini bu klasöre taşıdıysa o geçmiş ve giriş bilgileri de silinir.

### macOS (12 ve üzeri)

> macOS sürümü henüz yayımlanmadı. Hazır olduğunda `.dmg` dosyası Releases sayfasına eklenecek. Beklemek istemezsen uygulamayı kendi Mac'inde [kaynak koddan derleyebilirsin](#kaynak-koddan-derleme).

Dosya yayımlandığında `.dmg` dosyasını aç ve AI Panel'i Applications klasörüne sürükle. macOS uygulamanın açılmasını engellerse **Sistem Ayarları → Gizlilik ve Güvenlik** bölümüne girip **Yine de Aç** düğmesine bas. Uygulama Intel işlemcili Mac'lerde denendi, Apple işlemcili Mac'lerde ise henüz denenmedi.

### İndirdiğin dosyayı doğrulama (isteğe bağlı)

Bu adım zorunlu değildir, uygulama bunu yapmadan da kurulur. Her sürümle birlikte bir `.sha256` dosyası yayımlanır. İndirdiğin dosyanın bozulmadığından ve değiştirilmediğinden emin olmak için PowerShell'de aşağıdaki komutu çalıştırıp çıkan değeri bu dosyadaki değerle karşılaştırabilirsin.

```powershell
Get-FileHash .\AIPanel-Setup-x.y.z.exe -Algorithm SHA256
```

## Gizlilik ve güvenlik

- Panelin kendine ait bir sunucusu yoktur. Reklam göstermez, kullanımını izlemez ve geliştiriciye hiçbir veri göndermez.
- Ayarların ve giriş bilgilerin kendi bilgisayarında saklanır. Ayrıntıları [Gizlilik ve Sorumluluk](GIZLILIK.md) sayfasında okuyabilirsin.
- Claude Web sekmesinde giriş yaparsan panel, kullanım limitlerini ve açık olan sohbetin uzunluğunu bu oturum üzerinden claude.ai'den okur. Bu resmî bir yöntem olmadığı için ileride çalışmayabilir.
- Claude, ChatGPT ve Gemini'ye yazdıkların ilgili şirketin kullanım koşullarına tabidir.
- Panel, web sayfalarının kamera ve mikrofon isteklerini her zaman reddeder.
- Proje klasöründeki bir program, gerçek `claude`, `codex` veya `gemini` komutunun yerine geçemez. Windows'ta panelin terminalinde kendi betiğini çalıştırmak istersen adını `.\betik.bat` biçiminde yazmalısın.
- Panel kendini otomatik olarak güncellemez. Yeni sürüm çıkıp çıkmadığını Releases sayfasından takip edebilirsin.

Bir güvenlik açığı bulursan lütfen herkese açık bir yerde paylaşmak yerine **Security** sekmesinden gizli olarak bildir. Nasıl yapacağın [SECURITY.md](SECURITY.md) dosyasında anlatılıyor.

## Kaynak koddan derleme

```
npm install
npm start
npm run dist       # Windows kurulum dosyasını oluşturur
npm run dist:mac   # macOS .dmg dosyasını oluşturur (Mac'te çalıştırılmalıdır)
```

Arayüz düz JavaScript ile yazıldı. Uygulama Electron, xterm.js ve node-pty kullanır. Koddaki açıklamalar Türkçedir.

## Lisans

**AI Panel ücretsizdir ve satılması yasaktır.** Uygulamayı ücretsiz olarak kullanabilir, değiştirebilir ve başkalarıyla paylaşabilirsin. Ancak AI Panel'i ya da değerini büyük ölçüde ondan alan bir ürünü veya hizmeti para karşılığında sunamazsın. Paylaşırken lisans metnini de eklemen gerekir. Geçerli metin [LICENSE](LICENSE) dosyasındadır (Commons Clause koşullu MIT Lisansı).

Claude, ChatGPT, Codex, Gemini ve diğer ürün adları sahiplerine aittir. Bu adlar yalnızca uygulamanın hangi araçlarla çalıştığını anlatmak için kullanılmıştır.
