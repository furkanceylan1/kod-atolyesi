/**
 * Terakki Kod Atölyesi okul hesabı katmanı (Google Apps Script web uygulaması).
 *
 * Yayın ayarı: Yürütme "Ben" (öğretmen), Erişim "terakki.k12.tr alanındaki herkes".
 * Öğrenci okul hesabıyla açar, editör (GitHub Pages) bu sayfanın içinde çalışır.
 * Projeler ve çıkış kartları öğretmenin Drive'ındaki "Kod Atölyesi" klasörüne gider.
 *
 * İlk kurulum: EDITOR_URL değerini yazın, kurulum() fonksiyonunu bir kez çalıştırıp izin verin.
 */

const EDITOR_URL = 'https://furkanceylan1.github.io/kod-atolyesi/';
const KOK_ADI = 'Kod Atölyesi';
const KAMPUSLER = {
  'Levent': ['4A', '4B', '4C', '4D', '4E', '4F', '4G', '4H'],
  'Tepeören': ['4A', '4B', '4C', '4D', '4E']
};
const SUBELER = KAMPUSLER['Levent'];
const OGRENCI_BASLIK = ['E-posta', 'Ad Soyad', 'Şube', 'İlk giriş', 'Son giriş', 'Kampüs'];
const CIKIS_BASLIK = ['Zaman', 'Ders', 'Şube', 'Ad Soyad', 'E-posta', 'Tamamlanan görevler',
  'Hedef 1', 'Hedef 2', 'Hedef 3', 'Soru 1', 'Cevap 1', 'Soru 2', 'Cevap 2', 'Proje dosyası', 'Kampüs', 'Arkadaş testi'];
const SORUN_BASLIK = ['Zaman', 'E-posta', 'Kampüs', 'Şube', 'Ders', 'Tür', 'Ayrıntı', 'Tarayıcı'];
const DERS_ADLARI = {'13': '13. Hafta Akıllı Musluk', '14': '14. Hafta Dünden Yarına Işık'};

function kurulum() {
  // Web uygulaması öğretmen adına çalıştığı için öğrenci de bu işlevi çağırabilirdi. Yalnızca sahibi çalıştırabilir.
  if (String(Session.getActiveUser().getEmail()) !== String(Session.getEffectiveUser().getEmail())) {
    throw new Error('Bu işlemi yalnızca öğretmen çalıştırabilir.');
  }
  const props = PropertiesService.getScriptProperties();
  const kok = klasorBul_(props, 'KOK_ID', () => DriveApp.createFolder(KOK_ADI));
  klasorBul_(props, 'OTOMATIK_ID', () => kok.createFolder('Otomatik kayıtlar (dokunmayın)'));
  let tablo = null;
  try { tablo = props.getProperty('TABLO_ID') ? SpreadsheetApp.openById(props.getProperty('TABLO_ID')) : null; } catch (h) { tablo = null; }
  if (!tablo) {
    tablo = SpreadsheetApp.create('Kod Atölyesi Kayıtları');
    DriveApp.getFileById(tablo.getId()).moveTo(kok);
    props.setProperty('TABLO_ID', tablo.getId());
  }
  sayfa_(tablo, 'Öğrenciler', OGRENCI_BASLIK);
  sayfa_(tablo, 'Çıkış Kartları', CIKIS_BASLIK);
  sayfa_(tablo, 'Sorunlar', SORUN_BASLIK);
  const ilk = tablo.getSheetByName('Sayfa1') || tablo.getSheetByName('Sheet1');
  if (ilk && tablo.getSheets().length > 1) tablo.deleteSheet(ilk);
  Logger.log('Klasör: ' + kok.getUrl());
  Logger.log('Tablo: ' + tablo.getUrl());
}

function doGet(e) {
  const t = HtmlService.createTemplateFromFile('Kabuk');
  const ders = String((e && e.parameter && e.parameter.ders) || '13').replace(/[^0-9]/g, '').slice(0, 3) || '13';
  // Classroom bağlantısındaki kampus=levent ya da kampus=tepeoren, öğrencinin ilk girişte kampüs seçimini hazır getirir.
  const kampus = String((e && e.parameter && e.parameter.kampus) || '').toLowerCase().replace(/[^a-zçğıöşü]/g, '').slice(0, 12);
  t.ders = ders;
  t.sorgu = 'ders=' + ders + (kampus ? '&kampus=' + encodeURIComponent(kampus) : '');
  t.editor = EDITOR_URL;
  // XFrameOptions varsayılanda kalır: sayfa başka sitelerin içine gömülemez.
  return t.evaluate()
    .setTitle('Terakki Kod Atölyesi')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

// ------------------------------------------------------------------ istemciden çağrılanlar

function kimlik() {
  const eposta = eposta_();
  const o = ogrenci_(eposta);
  if (o.satir) {
    o.sayfa.getRange(o.satir, 5).setValue(new Date());
    return {eposta: eposta, ad: o.ad, sube: o.sube, kampus: o.kampus};
  }
  return {eposta: eposta, ad: '', sube: '', kampus: '', tahmin: adTahmin_(eposta)};
}

function kayit(ad, sube, kampus) {
  const eposta = eposta_();
  ad = temiz_(ad, 50);
  if (ad.length < 3) throw new Error('Ad soyad gerekli.');
  kampus = kampus == null ? '' : String(kampus);
  if (kampus && !KAMPUSLER.hasOwnProperty(kampus)) throw new Error('Kampüs geçersiz.');
  if ((kampus ? KAMPUSLER[kampus] : SUBELER).indexOf(sube) < 0) throw new Error('Şube geçersiz.');
  sinir_(eposta, 'kayit', 5);
  const kilit = LockService.getScriptLock();
  kilit.waitLock(20000);
  try {
    const s = ogrenciSayfasi_();
    const satir = satirBul_(s, eposta);
    if (satir) {
      s.getRange(satir, 2, 1, 2).setValues([[hucre_(ad, 50), sube]]);
      if (kampus) s.getRange(satir, 6).setValue(kampus);
    } else {
      s.appendRow([eposta, hucre_(ad, 50), sube, new Date(), new Date(), kampus]);
    }
  } finally {
    kilit.releaseLock();
  }
  return {ok: true};
}

/** Editördeki teknik sorunları (WebGL, sahnenin kaybolması) öğretmenin tablosuna yazar. */
function olay(ders, tur, ayrinti, tarayici) {
  const eposta = eposta_();
  tur = temiz_(tur, 40);
  sinir_(eposta, 'olay_' + tur.replace(/[^a-z-]/g, ''), 15);
  const o = ogrenci_(eposta);
  const s = sayfa_(tablo_(), 'Sorunlar', SORUN_BASLIK);
  s.appendRow([new Date(), eposta, o.kampus, o.sube, hucre_(ders, 5), hucre_(tur, 40), hucre_(ayrinti, 300), hucre_(tarayici, 200)]);
  return {ok: true};
}

/** Otomatik kayıt: her öğrenci ve ders için tek bir metin dosyası, üzerine yazılır. */
function kaydet(ders, b64, tamam) {
  const eposta = eposta_();
  sinir_(eposta, 'kaydet', 3);
  return kaydetIc_(eposta, ders, b64, tamam);
}

function kaydetIc_(eposta, ders, b64, tamam) {
  ders = dersNo_(ders);
  if (typeof b64 !== 'string' || b64.length > 8000000) throw new Error('Proje çok büyük.');
  const icerik = JSON.stringify({zaman: Date.now(), tamam: (tamam || []).slice(0, 10), b64: b64});
  const klasor = DriveApp.getFolderById(prop_('OTOMATIK_ID'));
  const ad = 'ders' + ders + '_' + eposta + '.json';
  const it = klasor.getFilesByName(ad);
  if (it.hasNext()) it.next().setContent(icerik);
  else klasor.createFile(ad, icerik, MimeType.PLAIN_TEXT);
  return {ok: true};
}

function yukle(ders) {
  const eposta = eposta_();
  ders = dersNo_(ders);
  const klasor = DriveApp.getFolderById(prop_('OTOMATIK_ID'));
  const it = klasor.getFilesByName('ders' + ders + '_' + eposta + '.json');
  if (!it.hasNext()) return {ok: true};
  try {
    const d = JSON.parse(it.next().getBlob().getDataAsString());
    return {ok: true, zaman: d.zaman, tamam: d.tamam || [], b64: d.b64};
  } catch (h) {
    return {ok: true};
  }
}

/** Bitirdim: çıkış kartı tabloya, proje .sb3 olarak şube klasörüne. */
function cikis(veri, b64) {
  const eposta = eposta_();
  const ders = dersNo_(veri && veri.ders);
  sinir_(eposta, 'cikis', 20);
  const ogr = ogrenci_(eposta);
  const kampus = KAMPUSLER.hasOwnProperty(ogr.kampus) ? ogr.kampus : '';
  const sube = (kampus ? KAMPUSLER[kampus] : SUBELER).indexOf(ogr.sube) >= 0 ? ogr.sube : 'Şubesiz';
  const ad = ogr.ad || eposta;
  let dosyaAdi = '';
  if (typeof b64 === 'string' && b64.length && b64.length < 8000000) {
    kaydetIc_(eposta, ders, b64, veri.tamamlananNo || []);
    // Kampüs bilinen öğrencinin projesi kendi kampüs klasörüne gider: Kod Atölyesi / Levent / 14. Hafta ... / 4A
    const kok = DriveApp.getFolderById(prop_('KOK_ID'));
    const ust = kampus ? altKlasor_(kok, kampus) : kok;
    const klasor = altKlasor_(altKlasor_(ust, DERS_ADLARI[ders] || (ders + '. Hafta')), sube);
    dosyaAdi = (sube + ' ' + ad).replace(/[\\/:*?"<>|]/g, '') + '.sb3';
    const eski = klasor.getFilesByName(dosyaAdi);
    while (eski.hasNext()) eski.next().setTrashed(true);
    klasor.createFile(Utilities.newBlob(Utilities.base64Decode(b64), 'application/x.scratch.sb3', dosyaAdi));
  }
  const h = (veri.hedefler || []).slice(0, 3);
  const c = (veri.cevaplar || []).slice(0, 2);
  const kilit = LockService.getScriptLock();
  kilit.waitLock(20000);
  try {
    sayfa_(tablo_(), 'Çıkış Kartları', CIKIS_BASLIK).appendRow([
      new Date(), ders, sube, hucre_(ad, 60), eposta, hucre_((veri.tamamlanan || []).join(', '), 100),
      hucre_(h[0] && h[0].oz, 30), hucre_(h[1] && h[1].oz, 30), hucre_(h[2] && h[2].oz, 30),
      hucre_(c[0] && c[0].soru, 200), hucre_(c[0] && c[0].cevap, 600),
      hucre_(c[1] && c[1].soru, 200), hucre_(c[1] && c[1].cevap, 600), hucre_(dosyaAdi, 80),
      kampus, hucre_(veri.arkadasTesti, 100)
    ]);
  } finally {
    kilit.releaseLock();
  }
  return {ok: true};
}

// ------------------------------------------------------------------ yardımcılar

function eposta_() {
  const e = String(Session.getActiveUser().getEmail() || '').toLowerCase();
  if (!e) throw new Error('Okul hesabı bulunamadı. Tarayıcıda okul hesabınla oturum aç.');
  return e;
}

function dersNo_(d) {
  const n = String(d || '').replace(/[^0-9]/g, '').slice(0, 3);
  if (!n) throw new Error('Ders numarası yok.');
  return n;
}

function temiz_(v, n) {
  return String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, n);
}

/** Tabloya yazılacak öğrenci metni. = + - @ ile başlayan metin formül olarak çalışmasın diye başına ' eklenir. */
function hucre_(v, n) {
  const s = temiz_(v, n);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

/** Aynı öğrencinin aynı işlemi kısa aralıklarla tekrar tekrar çağırmasını engeller (Drive ve tabloyu doldurmasın). */
function sinir_(eposta, is, saniye) {
  const onbellek = CacheService.getScriptCache();
  const anahtar = 'sinir_' + is + '_' + eposta;
  if (onbellek.get(anahtar)) throw new Error('Çok sık istek gönderildi. Biraz bekleyip yeniden dene.');
  onbellek.put(anahtar, '1', saniye);
}

function adTahmin_(eposta) {
  return eposta.split('@')[0].split(/[._-]+/).filter(p => p && !/^\d+$/.test(p))
    .map(p => p.charAt(0).toUpperCase() + p.slice(1)).join(' ');
}

function prop_(k) {
  const v = PropertiesService.getScriptProperties().getProperty(k);
  if (!v) throw new Error('Kurulum yapılmamış. Öğretmen kurulum() fonksiyonunu çalıştırmalı.');
  return v;
}

function tablo_() {
  return SpreadsheetApp.openById(prop_('TABLO_ID'));
}

function sayfa_(tablo, ad, basliklar) {
  let s = tablo.getSheetByName(ad);
  if (!s) s = tablo.insertSheet(ad);
  if (s.getLastRow() === 0) {
    s.appendRow(basliklar);
    s.getRange(1, 1, 1, basliklar.length).setFontWeight('bold').setBackground('#e8f1ea');
    s.setFrozenRows(1);
  } else if (s.getLastColumn() < basliklar.length) {
    // Sonradan eklenen sütunların (Kampüs gibi) başlığını tamamlar, eski satırlara dokunmaz.
    const n = s.getLastColumn();
    s.getRange(1, n + 1, 1, basliklar.length - n).setValues([basliklar.slice(n)])
      .setFontWeight('bold').setBackground('#e8f1ea');
  }
  return s;
}

function ogrenciSayfasi_() {
  return sayfa_(tablo_(), 'Öğrenciler', OGRENCI_BASLIK);
}

/** Öğrenciler sayfasındaki satırı okur, hiçbir şey yazmaz. */
function ogrenci_(eposta) {
  const s = ogrenciSayfasi_();
  const satir = satirBul_(s, eposta);
  if (!satir) return {sayfa: s, satir: 0, ad: '', sube: '', kampus: ''};
  const v = s.getRange(satir, 1, 1, 6).getValues()[0];
  return {sayfa: s, satir: satir, ad: String(v[1] || ''), sube: String(v[2] || ''), kampus: String(v[5] || '')};
}

function satirBul_(s, eposta) {
  const n = s.getLastRow();
  if (n < 2) return 0;
  const liste = s.getRange(2, 1, n - 1, 1).getValues();
  for (let i = 0; i < liste.length; i++) if (String(liste[i][0]).toLowerCase() === eposta) return i + 2;
  return 0;
}

function klasorBul_(props, anahtar, olustur) {
  let f = null;
  try { f = props.getProperty(anahtar) ? DriveApp.getFolderById(props.getProperty(anahtar)) : null; } catch (h) { f = null; }
  if (!f) {
    f = olustur();
    props.setProperty(anahtar, f.getId());
  }
  return f;
}

function altKlasor_(ust, ad) {
  const it = ust.getFoldersByName(ad);
  return it.hasNext() ? it.next() : ust.createFolder(ad);
}
