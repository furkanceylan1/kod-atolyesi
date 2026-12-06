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
6. Verilen `/exec` adresinin sonuna `?ders=13` ekleyip Classroom'da paylaşın.

## Bağlantılar

* Öğrenci (okul hesabıyla): `.../exec?ders=13`
* Öğrenci (yedek, okul hesabı olmadan): `https://furkanceylan1.github.io/kod-atolyesi/?ders=13`
* Öğretmen (akıllı tahta): `https://furkanceylan1.github.io/kod-atolyesi/?ders=13&ogretmen=1`

## Güncelleme

Ders içeriği `docs/dersler.js`, projeler `araclar/proje_uret.py` ile değişir. Değişiklikten sonra `docs/index.html` içindeki `?v=` sayılarını bir artırın, sonra depoya gönderin.
