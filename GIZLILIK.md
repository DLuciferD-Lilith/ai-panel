# AI Panel: Gizlilik ve Sorumluluk

Son güncelleme: 29.12.2026 (sürüm 1.2.4)

## Kısaca

- AI Panel'in kendi sunucusu yoktur. Geliştirici senden hiçbir veri almaz: istatistik, reklam, izleme ve otomatik hata raporu yoktur.
- Panelin tuttuğu veriler kendi bilgisayarında durur.
- Panel; Claude, ChatGPT ve Gemini'yi açan bir arayüzdür. Bu hizmetlere yazdıkların doğrudan ilgili şirkete gider ve o şirketin koşullarına tabidir.

## Bilgisayarında saklananlar

- Panel ayarları, son açılan projeler ve eklediğin hesapların listesi.
- Kullanım limiti bilgisi ve hangi sohbetin hangi hesapla açıldığı.
- Hata günlüğü (`hata.log`). Dosya yolları, komut çıktıları ve Windows kullanıcı adın geçebilir. Kendiliğinden hiçbir yere gönderilmez; birine göndermeden önce içini kontrol et.
- Claude Web, ChatGPT ve Gemini girişlerinin çerezleri.
- Claude Code, Codex ve Gemini araçlarının kendi verileri: giriş bilgileri, ayarlar, hafıza ve konuşma geçmişi. Bunları araçların kendisi yazar. Panel; hesabı göstermek, hesapları ayrı tutmak ve token saymak için bir kısmını okur ve düzenler.
- Mesaja yapıştırdığın resimler (geçici dosya olarak) ve web'den indirdiğin resimler.

**Yeri**

- Windows'ta C: dışındaki bir diske kurulduysa: kurulum klasörünün yanındaki `AI Panel Verileri\<kullanıcı adı>`.
- Windows'ta C: diskine kurulduysa: `%APPDATA%\Claude Panel`. Araçların verileri kendi klasörlerinde kalır (`.claude`, `.codex`, `.gemini`).
- macOS'ta: `~/Library/Application Support/Claude Panel`.
- İndirilen resimler, Ayarlar'da seçili resim klasöründe durur.

**Taşıma:** Panel C: dışındaki bir diske kurulduysa ilk açılışta `.claude`, `.codex` ve `.gemini` klasörlerini `AI Panel Verileri` içine taşır. Eski yerde bir bağlantı kalır, böylece bu araçlar panel dışındaki terminallerde de aynı veriyi kullanır.

## İnternet bağlantıları

Panelin kendi yaptığı bağlantılar:

- **claude.ai kullanım bilgisi:** Panelin içindeki Claude Web'de giriş yaptıysan, panel açıkken senin oturumunla kullanım limitin sorulur. Bu istek kendiliğinden gider (en fazla dakikada bir, ayrıca her yanıttan sonra). Claude Web'de bir sohbet açıkken yaklaşık token sayısı için o sohbet de claude.ai'den okunur. Sonuçlar bilgisayarında kalır. İstemiyorsan Ayarlar > Web oturumlarını temizle > Claude ile çıkış yap.
- **Eksik araçların kurulumu:** Yalnızca "Kur" düğmesine basarsan Node.js, Git, Claude Code, Codex veya Gemini kendi resmi kaynaklarından ya da paket depolarından (winget, npm) indirilir.

Senin açtığın hizmetlerin bağlantıları:

- Claude Code, Codex ve Gemini terminalleri ile Claude, ChatGPT ve Gemini web sayfaları kendi sunucularına bağlanır. Bu araçlar kendi istatistiklerini toplayabilir. Ayrıntılar Anthropic, OpenAI ve Google'ın gizlilik politikalarındadır.

## Verilerini silmek

- **Web girişleri:** Ayarlar > Web oturumlarını temizle.
- **Panel verileri:** Windows'ta program kaldırılırken verilerin silinip silinmeyeceği sorulur. "Hayır" dersen yerinde kalır. "Evet" dersen kalıcı olarak silinir. Panel C: dışındaki bir diske kuruluysa buna Claude Code, Codex ve Gemini'nin hafızası ve konuşma geçmişi de dahildir.
- **macOS'ta** yukarıdaki klasörü elle silebilirsin.
- **Hizmetlerin sunucularındaki veriler** için ilgili şirketin hesap ayarlarını kullan.

## Sorumluluk

- AI Panel ücretsizdir ve **olduğu gibi** sunulur; hiçbir garanti verilmez. Yasaların izin verdiği ölçüde, kullanımdan doğan zararlardan geliştirici sorumlu değildir. Geçerli metin `LICENSE` dosyasındadır.
- Yapay zekâ araçları bilgisayarında dosya değiştirebilir, silebilir ve komut çalıştırabilir. Onay vermeden önce ne yapacağını oku ve önemli dosyalarını yedekle.
- Yapay zekâ yanıtları yanlış olabilir.
- Kullandığın hizmetlerin koşullarına uymak ve ücretlerini ödemek sana aittir.

## Bağımsızlık

AI Panel bağımsız bir projedir. Anthropic, OpenAI veya Google ile bağlantılı değildir; bu şirketlerce desteklenmez veya onaylanmaz. Claude, ChatGPT, Codex ve Gemini adları ilgili sahiplerinin markalarıdır ve yalnızca uyumluluğu anlatmak için kullanılır.

## Değişiklikler ve iletişim

Bu metin değişirse yeni hâli programla ve GitHub deposuyla birlikte yayımlanır. Soruların için GitHub deposunda "Issue" açabilirsin. Oraya parola, anahtar veya konuşma içeriği yazma, herkes görebilir.
