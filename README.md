# Terakki Kod Atölyesi

Terakki Vakfı Okulları 4. sınıf Bilişim Teknolojileri dersleri için hazırlanmış blok tabanlı kodlama atölyesi.
Scratch Foundation'ın açık kaynak editörü ([scratch-editor](https://github.com/scratchfoundation/scratch-editor), AGPL-3.0) üzerine kuruludur.

## Bağlantılar

| Kim | Adres |
| --- | --- |
| Öğrenci | `https://furkanceylan1.github.io/kod-atolyesi/?ders=14&kampus=levent` |
| Öğretmen (hatalı örnek, çözüm ve Arduino karşılaştırması menüde) | `https://furkanceylan1.github.io/kod-atolyesi/?ders=14&ogretmen=1` |

`ders` hafta numarasıdır (13, 14). `kampus` (levent ya da tepeoren) öğrencinin ilk girişte kampüs seçimini hazır getirir.

## Neler var

* Okulun renkleriyle üst şerit, görev adımları, kademeli ipuçları ve "Hedeflerim" penceresi
* Ad ve şube girişi, tarayıcıda otomatik kayıt, sayfa yenilenince kaldığı yerden devam
* Bilgisayara indirme ve dosyadan açma (bilgisayar bozulursa tablette devam etmek için)
* Ders sonunda öz değerlendirme ve çıkış kartı (seçmeli sorular, anlamsız yanıtları geri çevirir)
* Kampüs (Levent, Tepeören) ve şube seçimi, projeler kampüs klasörlerine kaydedilir
* Sahne kaybolursa (WebGL) proje kaydedilir ve sayfa kendiliğinden kaldığı yerden açılır
* WebGL hiç açılamazsa öğrenciye ne yapacağını anlatan yardım ekranı
* Aynı öğrenci ikinci sekmede açarsa eski sekme kaydedip kapanır
* Görev kartı, kod yanlış kuklaya yazılırken uyarır
* Türkçe arayüz, iPad ve Android tabletlerde Chrome ile çalışır

## Klasörler

* `docs/` GitHub Pages ile yayınlanan site
* `docs/dersler.js` derslerin görev, ipucu ve hedef metinleri
* `docs/projeler/` başlangıç, hatalı örnek ve çözüm projeleri (.sb3)
* `araclar/gui_kopyala.py` editör paketini `docs/gui` altına kopyalar ve yol ayarlarını yapar
* `araclar/proje_uret.py` ders projelerini üretir

## Yerelde çalıştırma

```
npm install
npm run gui
npm run projeler
npm run sunucu
```

Ardından tarayıcıda `http://127.0.0.1:4180/?ders=13` adresini açın.

## Lisans ve marka

Bu proje GNU Affero Genel Kamu Lisansı 3.0 (AGPL-3.0) ile lisanslanmıştır. Ayrıntılar `LICENSE` dosyasındadır.

Scratch adı, Scratch logosu ve Scratch Kedisi Scratch Foundation'ın markalarıdır. Bu projede kullanılmazlar.
Bu proje Scratch Foundation tarafından hazırlanmamış, desteklenmemiş ve onaylanmamıştır.

Teri ve Tera, Terakki Vakfı Okulları'nın maskotlarıdır.
