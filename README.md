# Kalradia Team — Sekme Ses Ayarı

Tarayıcı sekmesinde çalan HTML medya öğeleri için konsoldan başlatılan ses kontrol paneli.

**berk0_07 tarafından yapılmıştır.**

---

## Genel Bakış

Sekme Ses Ayarı, geçerli sayfadaki HTML `<audio>` ve `<video>` öğelerini Web Audio API üzerinden işler. Tek dosyalık `page-audio-booster.js` betiği, sayfaya sürüklenebilir ve boyutlandırılabilir bir arayüz ekler. Kurulum veya ek paket gerekmez.

> **Uyarı:** Yüksek ses ve güçlü EQ işitmeye zarar verebilir. **%400 kazanç ve +20 dB EQ çok yüksek seviyelere ulaşabilir.** Kompresör ve limiter işitme koruması garantisi vermez. Sesi düşük seviyeden başlatın.

## Özellikler

| Kontrol | Aralık | Açıklama |
| --- | ---: | --- |
| Ses seviyesi | %50–%400 | Medya sinyaline kazanç uygular |
| Bas | −20 dB – +20 dB | 120 Hz low-shelf EQ |
| Tiz | −20 dB – +20 dB | 4 kHz high-shelf EQ |

- Kompresör ve limiter ile dinamik kontrol
- Media Session veya sayfa bilgisi sağlıyorsa başlık, sanatçı ve kapak görseli
- Oynatma süresi, ilerleme çubuğu ve ses görselleştiricisi
- Ses sinyalinin algılanma durumunu gösteren mesaj
- Taşınabilir, yeniden boyutlandırılabilir ve küçültülebilir panel

Ses yüzdesi, sinyale uygulanan kazanç çarpanıdır; algılanan ses yüksekliğiyle birebir aynı ölçü değildir.

## Gereksinimler

- Web Audio API destekleyen güncel bir tarayıcı
- Sayfada işlenebilir bir HTML `<audio>` veya `<video>` öğesi
- DevTools Console erişimi

## Kullanım

1. Sesi çalan web sayfasını açın ve oynatmayı başlatın.
2. `page-audio-booster.js` dosyasının içeriğini kopyalayın.
3. Chrome DevTools'u `F12` veya `Ctrl+Shift+J` ile açıp **Console** sekmesine geçin.
4. Betiği konsola yapıştırıp çalıştırın. Tarayıcı yapıştırma onayı gösterirse ekrandaki talimatları izleyin.
5. Panelde **Ses kontrolünü başlat** düğmesine basın ve ayarları yapın.

### Panel kontrolleri

- **Taşıma:** başlık çubuğunu sürükleyin.
- **Boyutlandırma:** sağ alt köşeyi sürükleyin.
- **Küçültme/büyütme:** `−` / `+` düğmesini kullanın.
- **İşlemeyi kapatma:** **Ses kontrolünü kapat** düğmesine basın; medya öğeleri normal ses yoluna döner.

## Teknik notlar ve sınırlamalar

- İşleme zinciri bas/tiz filtreleri, kompresör, kazanç ve limiter aşamalarından oluşur.
- Betik yalnızca çalıştırıldığı sekmedeki HTML medya öğelerini etkiler. İşletim sistemi sesini veya diğer uygulamaları değiştirmez.
- CORS, DRM veya tarayıcı politikaları nedeniyle medya işlenemeyebilir ya da sessiz kalabilir. Betik bu kısıtlamaları aşmaz.
- Uygun medya öğesi yoksa panel ses kontrolü sağlayamaz.
- Davranış, kullanılan tarayıcıya ve web sayfasının medya uygulamasına bağlıdır.

## Lisans

Bu depoda bir lisans belirtilmemiştir. Bir `LICENSE` dosyası eklenene kadar yeniden kullanım ve dağıtım koşulları tanımlı değildir.
