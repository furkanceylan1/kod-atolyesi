# Yayına alma adımları

## 1. GitHub Pages (editör)

1. github.com üzerinde kendi hesabınızda **herkese açık** yeni bir depo açın, adı `kod-atolyesi` olsun. README eklemeyin, boş kalsın.
2. Bu klasör depoya gönderilir (`git push`).
3. Depoda **Settings > Pages** bölümüne girin. Source: **Deploy from a branch**, Branch: **main**, klasör: **/docs**. Kaydedin.
4. Bir iki dakika sonra site `https://furkanceylan1.github.io/kod-atolyesi/?ders=13` adresinde açılır.

## 2. Okul hesabı katmanı (Apps Script)

1. Okul hesabıyla script.google.com adresinde **Yeni proje** açın, adını "Kod Atölyesi" yapın.
2. `Kod.gs` içeriğini varsayılan dosyaya yapıştırın. `EDITOR_URL` satırına GitHub Pages adresini yazın (sonunda `/` olsun).
3. **+ > HTML** ile `Kabuk` adında bir dosya açın, `Kabuk.html` içeriğini yapıştırın. Kaydedin.
4. Üstteki işlev listesinden `kurulum` seçip **Çalıştır**'a basın, izinleri verin. Drive'da "Kod Atölyesi" klasörü ve "Kod Atölyesi Kayıtları" tablosu oluşur.
5. **Dağıt > Yeni dağıtım > Web uygulaması**. Yürütme: **Ben**. Erişimi olanlar: **Terakki içindeki herkes**. Dağıtın.
6. Verilen `/exec` adresinin sonuna `?ders=14&kampus=levent` (Tepeören için `kampus=tepeoren`) ekleyip Classroom'da paylaşın.

## Bağlantılar

* Öğrenci (okul hesabıyla): `.../exec?ders=14&kampus=levent`
* Öğrenci (yedek, okul hesabı olmadan): `https://furkanceylan1.github.io/kod-atolyesi/?ders=14&kampus=levent`
* Öğretmen (akıllı tahta): `https://furkanceylan1.github.io/kod-atolyesi/?ders=14&ogretmen=1`

## Güncelleme

Apps Script kodu değiştiğinde `Kod.gs` ve `Kabuk.html` yeniden yapıştırılır, sonra **Dağıt > Dağıtımları yönet > Düzenle > Sürüm: Yeni sürüm** ile aynı adres korunarak dağıtılır. Yeni sayfa ve sütunlar (Sorunlar sayfası, Kampüs sütunu) ilk kullanımda kendiliğinden eklenir.

## Drive düzeni

* `Kod Atölyesi / Levent / 14. Hafta Dünden Yarına Işık / 4H / 4H Ad Soyad.sb3`
* `Kod Atölyesi / Tepeören / ...` (Tepeören klasörü o kampüsün öğretmeniyle ayrıca paylaşılabilir)
* Kampüsü seçilmemiş eski kayıtlar (13. hafta) kök klasördeki hafta klasöründe kalır.
* "Kod Atölyesi Kayıtları" tablosu: Öğrenciler (Kampüs sütunu), Çıkış Kartları (Kampüs ve Arkadaş testi sütunları), Sorunlar (WebGL ve sahne kaybolması kayıtları, tarayıcı bilgisiyle).

## İçerik

Ders içeriği `docs/dersler.js`, projeler `araclar/proje_uret.py` ile değişir. Değişiklikten sonra `docs/index.html` içindeki `?v=` sayılarını bir artırın, sonra depoya gönderin.
