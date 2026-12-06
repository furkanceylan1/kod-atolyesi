/* Terakki Kod Atolyesi
   Scratch Foundation editoru (AGPL-3.0) uzerine Terakki arayuzu.
   Iki calisma bicimi:
   - Dogrudan: kayit bu cihazda (IndexedDB) ve dosya olarak indirme.
   - Gomulu: okul hesabiyla acilan kabuk sayfasi (Google Apps Script) icinde. Kimlik, bulut kaydi
     ve cikis karti kabuk uzerinden Drive'a gider. Ayni hesapla tabletten devam edilebilir. */
(function () {
  'use strict';

  const P = new URLSearchParams(location.search);
  const DERS_NO = P.get('ders') || '13';
  const OGRETMEN = P.has('ogretmen');
  const DERS = (window.KA_DERSLER || {})[DERS_NO];
  // Gomulu mod yalnizca okulun Apps Script kabugu icinde (googleusercontent.com) acilir.
  const UST_KOKEN = (() => {
    try {
      if (location.ancestorOrigins && location.ancestorOrigins.length) return location.ancestorOrigins[0];
      return document.referrer ? new URL(document.referrer).origin : '';
    } catch (h) { return ''; }
  })();
  const GOMULU = window.parent !== window &&
    /^https:\/\/[^/]+\.googleusercontent\.com$|^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(UST_KOKEN);
  const SUBELER = ['4A', '4B', '4C', '4D', '4E', '4F', '4G', '4H'];
  const $ = s => document.querySelector(s);
  const el = (etiket, ozellik, ...cocuk) => {
    const e = document.createElement(etiket);
    if (ozellik) for (const [k, v] of Object.entries(ozellik)) {
      if (k === 'class') e.className = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else if (v !== undefined && v !== null && v !== false) e.setAttribute(k, v === true ? '' : v);
    }
    for (const c of cocuk.flat()) if (c !== null && c !== undefined && c !== false) e.append(c.nodeType ? c : document.createTextNode(String(c)));
    return e;
  };

  if (!DERS) {
    document.body.innerHTML = '<p style="font:18px sans-serif;padding:40px">Bu ders bulunamadı. Bağlantıyı öğretmenine sor.</p>';
    return;
  }

  // ---------------------------------------------------------------- durum
  const durum = {
    ogrenci: null,          // {ad, sube, eposta?}
    tamam: new Set(),       // tamamlanan adim indeksleri
    secili: -1,             // acik gorev karti
    ipucuSayisi: {},        // adim -> gosterilen ipucu sayisi
    kirli: false,
    bulutKirli: false,
    sonKayit: null,
    bulut: false            // kabuk bulut kaydini destekliyor mu
  };

  // ---------------------------------------------------------------- kucuk yardimcilar
  let durumZamanlayici;
  function bildir(metin, sure = 2200) {
    const d = $('#durum');
    d.textContent = metin;
    d.classList.add('goster');
    clearTimeout(durumZamanlayici);
    durumZamanlayici = setTimeout(() => d.classList.remove('goster'), sure);
  }
  const bekle = ms => new Promise(r => setTimeout(r, ms));
  const saat = t => new Date(t).toLocaleTimeString('tr-TR', {hour: '2-digit', minute: '2-digit'});
  function blobB64(blob) {
    return new Promise((ok, hata) => {
      const r = new FileReader();
      r.onload = () => ok(String(r.result).split(',')[1]);
      r.onerror = hata;
      r.readAsDataURL(blob);
    });
  }
  function b64Buffer(b64) {
    const ikili = atob(b64);
    const dizi = new Uint8Array(ikili.length);
    for (let i = 0; i < ikili.length; i++) dizi[i] = ikili.charCodeAt(i);
    return dizi.buffer;
  }

  // ---------------------------------------------------------------- yerel depo (IndexedDB)
  const depo = (() => {
    let dbSoz;
    function db() {
      if (!dbSoz) dbSoz = new Promise((ok, hata) => {
        const r = indexedDB.open('kod-atolyesi', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('projeler');
        r.onsuccess = () => ok(r.result);
        r.onerror = () => hata(r.error);
      });
      return dbSoz;
    }
    async function islem(tur, f) {
      const d = await db();
      return new Promise((ok, hata) => {
        const t = d.transaction('projeler', tur);
        const istek = f(t.objectStore('projeler'));
        t.oncomplete = () => ok(istek && istek.result);
        t.onerror = () => hata(t.error);
      });
    }
    return {
      al: k => islem('readonly', s => s.get(k)).catch(() => null),
      koy: (k, v) => islem('readwrite', s => s.put(v, k)).catch(() => null),
      sil: k => islem('readwrite', s => s.delete(k)).catch(() => null)
    };
  })();
  const yerelAnahtar = () => `ders${DERS_NO}:${(durum.ogrenci && (durum.ogrenci.eposta || (durum.ogrenci.ad + '|' + durum.ogrenci.sube))) || 'misafir'}`;

  // ---------------------------------------------------------------- kabuk (gomulu mod) koprusu
  const kopru = (() => {
    let sayac = 0;
    const bekleyen = new Map();
    let kimlikCoz;
    const kimlikSoz = new Promise(r => { kimlikCoz = r; });
    window.addEventListener('message', e => {
      if (!GOMULU || e.source !== window.parent || e.origin !== UST_KOKEN) return;
      const m = e.data;
      if (!m || typeof m !== 'object' || !m.ka) return;
      if (m.ka === 'kimlik') { kimlikCoz(m); return; }
      if (m.id && bekleyen.has(m.id)) {
        bekleyen.get(m.id)(m);
        bekleyen.delete(m.id);
      }
    });
    function istek(tur, veri, sure = 30000) {
      if (!GOMULU) return Promise.resolve(null);
      const id = 'k' + (++sayac);
      return new Promise(ok => {
        bekleyen.set(id, ok);
        window.parent.postMessage(Object.assign({ka: tur, id}, veri), UST_KOKEN);
        setTimeout(() => { if (bekleyen.has(id)) { bekleyen.delete(id); ok(null); } }, sure);
      });
    }
    return {
      kimlik: async () => {
        if (!GOMULU) return null;
        window.parent.postMessage({ka: 'hazir', ders: DERS_NO}, UST_KOKEN);
        return Promise.race([kimlikSoz, bekle(15000).then(() => null)]);
      },
      istek
    };
  })();

  // ---------------------------------------------------------------- editor
  const editorEl = $('#editor');
  GUI.setAppElement(editorEl);
  const edDurum = new GUI.EditorState({locale: 'tr'});
  const kok = GUI.createStandaloneRoot(edDurum, editorEl);
  kok.render({
    basePath: globalThis.KA_GUI_BASE,
    menuBarHidden: true,
    canSave: false, canShare: false, canEditTitle: false, canCreateNew: false, canRemix: false,
    canChangeLanguage: false, canChangeTheme: false, canUseCloud: false,
    backpackVisible: false, showComingSoon: false, enableCommunity: false,
    hideTutorialProjects: true
  });
  const vm = () => edDurum.store.getState().scratchGui.vm;
  window.KA = {durum, store: edDurum.store, vm};

  async function editorHazir() {
    // Bagimsiz surumde varsayilan proje yuklenmez. Editorun kurulmasini bekleyip kendi projemizi yukleriz.
    for (let i = 0; i < 300; i++) {
      const st = edDurum.store.getState().scratchGui;
      if (st.vm && st.vm.renderer && st.vm.runtime.storage && st.fontsLoaded && document.querySelector('.blocklySvg')) {
        await bekle(200);
        return st.vm;
      }
      await bekle(100);
    }
    return vm();
  }

  async function projeYukle(veri) {
    const v = vm();
    await v.loadProject(veri);
    v.renderer && v.renderer.draw && v.renderer.draw();
    durum.kirli = false;
  }

  async function baslangicYukle(dosya) {
    const yanit = await fetch(dosya || DERS.proje, {cache: 'no-cache'});
    if (!yanit.ok) throw new Error('Proje indirilemedi');
    await projeYukle(await yanit.arrayBuffer());
  }

  // ---------------------------------------------------------------- kayit
  async function kaydet({bulut = false, sessiz = true} = {}) {
    if (OGRETMEN && !bulut) return;
    try {
      const blob = await vm().saveProjectSb3();
      const zaman = Date.now();
      const kayit = {blob, zaman, tamam: [...durum.tamam]};
      await depo.koy(yerelAnahtar(), kayit);
      durum.kirli = false;
      durum.sonKayit = zaman;
      if (bulut && durum.bulut) {
        const b64 = await blobB64(blob);
        const y = await kopru.istek('kaydet', {ders: DERS_NO, b64, tamam: [...durum.tamam]});
        if (y && y.ok) {
          durum.bulutKirli = false;
          if (!sessiz) bildir('Projen okul hesabına kaydedildi ' + saat(zaman));
          return true;
        }
        if (!sessiz) bildir('Okul hesabına kaydedilemedi, bu cihazda saklandı.');
        return false;
      }
      if (!sessiz) bildir('Projen bu cihaza kaydedildi ' + saat(zaman));
      return true;
    } catch (h) {
      console.warn('kayit hatasi', h);
      if (!sessiz) bildir('Kaydederken bir sorun oldu.');
      return false;
    }
  }

  function otomatikKayit() {
    vm().on('PROJECT_CHANGED', () => { durum.kirli = true; durum.bulutKirli = true; });
    setInterval(() => { if (durum.kirli) kaydet(); }, 15000);
    setInterval(() => { if (durum.bulutKirli && durum.bulut) kaydet({bulut: true}); }, 45000);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden' && (durum.kirli || durum.bulutKirli)) kaydet({bulut: durum.bulut});
    });
  }

  async function indir() {
    const blob = await vm().saveProjectSb3();
    const ad = durum.ogrenci ? `_${durum.ogrenci.sube}_${durum.ogrenci.ad}` : '';
    const a = el('a', {href: URL.createObjectURL(blob), download: `${DERS.dosyaAdi}${ad}.sb3`.replace(/\s+/g, '_')});
    document.body.append(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
  }

  // ---------------------------------------------------------------- ust serit
  function seritCiz() {
    $('#dersEtiket').textContent = `${DERS.ust}: ${DERS.baslik}`;
    const nav = $('#adimlar');
    nav.innerHTML = '';
    DERS.adimlar.forEach((a, i) => {
      const b = el('button', {
        type: 'button',
        class: 'adim' + (durum.tamam.has(i) ? ' tamam' : '') + (durum.secili === i ? ' secili' : '') + (a.yildiz ? ' yildiz' : ''),
        title: a.baslik,
        onclick: () => kartAc(durum.secili === i ? -1 : i)
      },
      el('span', {class: 'no'}, durum.tamam.has(i) ? '✓' : (a.yildiz ? '★' : String(i + 1))),
      el('span', {class: 'yazi'}, a.kisa === '★' ? 'Yıldızlı' : a.kisa));
      nav.append(b);
    });
    const k = $('#kimlik');
    k.innerHTML = '';
    if (OGRETMEN) k.append(el('span', {class: 'ogretmen-serit'}, 'Öğretmen modu'));
    else if (durum.ogrenci) k.append(el('b', null, durum.ogrenci.ad), el('span', null, durum.ogrenci.sube));
  }

  function kartAc(i) {
    durum.secili = i;
    const kart = $('#gorevKart');
    if (i < 0) { kart.hidden = true; seritCiz(); return; }
    const a = DERS.adimlar[i];
    const goster = durum.ipucuSayisi[i] || 0;
    kart.innerHTML = '';
    kart.append(
      el('button', {class: 'kart-kapat', type: 'button', 'aria-label': 'Kapat', onclick: () => kartAc(-1)}, '×'),
      el('button', {class: 'kart-kucult', type: 'button', 'aria-label': 'Küçült', onclick: () => {
        durum.kartKucuk = !durum.kartKucuk; kart.classList.toggle('kucuk', durum.kartKucuk);
      }}, durum.kartKucuk ? '▾' : '▴'),
      el('h3', {onclick: () => { if (durum.kartKucuk) { durum.kartKucuk = false; kart.classList.remove('kucuk'); } }}, a.baslik),
      el('div', {class: 'kukla'}, 'Kukla: ' + a.kukla),
      el('div', {class: 'ne'}, a.ne),
      el('div', {class: 'etiket'}, 'Kullanacağın bloklar'),
      el('div', {class: 'bloklar'}, a.bloklar.map(([kat, metin]) => el('span', {class: 'blok ' + kat}, el('small', null, kat), metin))),
      el('div', {class: 'etiket'}, 'Test et'),
      el('div', {class: 'test'}, a.test)
    );
    if (goster > 0) {
      kart.append(el('div', {class: 'etiket'}, 'İpuçları'),
        el('ol', {class: 'ipucu-liste'}, a.ipuclari.slice(0, goster).map(t => el('li', null, t))));
    }
    const alt = el('div', {class: 'kart-alt'});
    if (goster < a.ipuclari.length) {
      alt.append(el('button', {class: 'btn btn-cizgi', type: 'button', onclick: () => {
        durum.ipucuSayisi[i] = goster + 1; kartAc(i);
      }}, goster ? 'Bir ipucu daha' : 'İpucu göster'));
    }
    if (durum.tamam.has(i)) {
      alt.append(el('button', {class: 'btn btn-cizgi', type: 'button', onclick: () => {
        durum.tamam.delete(i); durum.kirli = durum.bulutKirli = true; kartAc(i);
      }}, 'Tekrar üzerinde çalışacağım'));
    } else {
      alt.append(el('button', {class: 'btn btn-yesil', type: 'button', onclick: () => {
        durum.tamam.add(i);
        durum.kirli = durum.bulutKirli = true;
        kaydet({bulut: durum.bulut});
        const sonraki = DERS.adimlar.findIndex((_, j) => j > i && !durum.tamam.has(j));
        bildir(sonraki >= 0 ? 'Harika! Sıradaki göreve geçebilirsin.' : 'Tüm görevler tamam! Şimdi "Bitirdim" düğmesine bas.');
        kartAc(sonraki >= 0 ? sonraki : -1);
      }}, 'Test ettim, çalışıyor ✓'));
    }
    kart.append(alt);
    kart.classList.toggle('kucuk', !!durum.kartKucuk);
    kart.hidden = false;
    kartKonum();
    seritCiz();
  }

  // Kart sahneyi kapatmasin: genis ekranda kod alaninin sag ustune yerlesir.
  function kartKonum() {
    const kart = $('#gorevKart');
    const sahne = document.querySelector('[class*="gui_stage-and-target-wrapper"]');
    const bloklar = document.querySelector('[class*="blocks_blocks"]');
    if (sahne && bloklar) {
      const s = sahne.getBoundingClientRect();
      const b = bloklar.getBoundingClientRect();
      const bosluk = s.left - 310;
      if (bosluk >= 330) {
        kart.style.right = Math.round(innerWidth - s.left + 12) + 'px';
        kart.style.top = Math.round(b.top + 10) + 'px';
        kart.style.maxHeight = `calc(100vh - ${Math.round(b.top + 60)}px)`;
        kart.style.width = Math.min(340, Math.round(bosluk - 24)) + 'px';
        return;
      }
    }
    kart.style.right = '';
    kart.style.top = '';
    kart.style.maxHeight = '';
    kart.style.width = '';
  }
  window.addEventListener('resize', () => { if (!$('#gorevKart').hidden) kartKonum(); });

  // ---------------------------------------------------------------- pencereler
  function pencere(icerik, {kapanabilir = true} = {}) {
    const p = $('#pencere');
    p.innerHTML = '';
    p.append(...icerik);
    $('#perde').hidden = false;
    $('#perde').onclick = e => { if (kapanabilir && e.target.id === 'perde') pencereKapat(); };
  }
  function pencereKapat() { $('#perde').hidden = true; }

  function hedefleriGoster(ilk = false) {
    return new Promise(ok => {
      pencere([
        el('div', {class: 'karsilama'},
          el('div', {class: 'ikili'}, el('img', {src: 'img/teri.png', alt: 'Teri'}), el('img', {src: 'img/tera.png', alt: 'Tera'})),
          el('div', null,
            el('h2', null, `${DERS.ust}: ${DERS.baslik}`),
            el('p', null, DERS.giris))),
        el('div', {class: 'etiket', style: 'font-weight:800;color:#5d6b63;margin-top:6px'}, 'BUGÜN BUNLARI YAPABİLECEĞİM'),
        el('ul', {class: 'hedef-liste'}, DERS.hedefler.map((h, i) => el('li', null, el('span', {class: 'ok'}, String(i + 1)), h))),
        el('div', {class: 'rozetler'},
          el('span', {class: 'rozet'}, 'Öğrenen profili: ' + DERS.profil),
          el('span', {class: 'rozet altin'}, 'Kavram: ' + DERS.kavram)),
        el('div', {class: 'pencere-alt'},
          el('button', {class: 'btn btn-yesil', type: 'button', onclick: () => { pencereKapat(); ok(); }}, ilk ? 'Başlayalım' : 'Tamam'))
      ]);
    });
  }

  function kimlikSor(on) {
    return new Promise(ok => {
      let sube = on && on.sube;
      const adGirdi = el('input', {type: 'text', id: 'adGirdi', maxlength: 40, autocomplete: 'off',
        placeholder: 'Örnek: Ayşe Yılmaz', value: (on && on.ad) || ''});
      const uyari = el('div', {class: 'uyari'});
      const subeKutusu = el('div', {class: 'subeler'}, SUBELER.map(s => el('button', {
        type: 'button', class: s === sube ? 'secili' : '',
        onclick: e => { sube = s; [...subeKutusu.children].forEach(c => c.classList.toggle('secili', c === e.currentTarget)); }
      }, s)));
      const adSabit = !!(on && on.adSabit);
      pencere([
        el('div', {class: 'karsilama'},
          el('div', {class: 'ikili'}, el('img', {src: 'img/teri.png', alt: 'Teri'}), el('img', {src: 'img/tera.png', alt: 'Tera'})),
          el('div', null,
            el('h2', null, 'Kod Atölyesi\'ne hoş geldin!'),
            el('p', null, on && on.eposta ?
              'Okul hesabınla giriş yaptın. Adını ve şubeni bir kez yazman yeterli. Sonra tabletten de kaldığın yerden devam edebilirsin.' :
              'Teri ve Tera seni bekliyor. Önce kendini tanıt.'))),
        adSabit ? el('p', null, el('b', null, on.ad), ' (' + on.eposta + ')') :
          el('div', {class: 'alan'}, el('label', {for: 'adGirdi'}, 'Adın ve soyadın'), adGirdi),
        el('div', {class: 'alan'}, el('label', null, 'Şuben'), subeKutusu),
        uyari,
        el('div', {class: 'pencere-alt'}, el('button', {class: 'btn btn-yesil', type: 'button', onclick: () => {
          const ad = adSabit ? on.ad : adGirdi.value.trim().replace(/\s+/g, ' ');
          if (!adSabit && ad.length < 3) { uyari.textContent = 'Lütfen adını ve soyadını yaz.'; return; }
          if (!sube) { uyari.textContent = 'Lütfen şubeni seç.'; return; }
          pencereKapat();
          ok(Object.assign({}, on || {}, {ad, sube}));
        }}, 'Devam'))
      ], {kapanabilir: false});
      if (!adSabit) setTimeout(() => adGirdi.focus(), 50);
    });
  }

  function devamSor(kayit) {
    return new Promise(ok => {
      pencere([
        el('h2', null, 'Kaldığın yerden devam et'),
        el('p', null, `Bu ders için ${saat(kayit.zaman)} saatinde kaydedilmiş bir projen var${kayit.kaynak === 'bulut' ? ' (okul hesabında)' : ''}.`),
        el('div', {class: 'pencere-alt'},
          el('button', {class: 'btn btn-cizgi', type: 'button', onclick: () => { pencereKapat(); ok(false); }}, 'Baştan başla'),
          el('button', {class: 'btn btn-yesil', type: 'button', onclick: () => { pencereKapat(); ok(true); }}, 'Devam et'))
      ], {kapanabilir: false});
    });
  }

  function onayla(baslik, metin, evet) {
    return new Promise(ok => {
      pencere([
        el('h2', null, baslik), el('p', null, metin),
        el('div', {class: 'pencere-alt'},
          el('button', {class: 'btn btn-cizgi', type: 'button', onclick: () => { pencereKapat(); ok(false); }}, 'Vazgeç'),
          el('button', {class: 'btn btn-yesil', type: 'button', onclick: () => { pencereKapat(); ok(true); }}, evet))
      ]);
    });
  }

  function cikisKarti() {
    const SECENEK = ['Yaptım', 'Yardımla yaptım', 'Henüz değil'];
    const oz = DERS.hedefler.map(() => null);
    const metinler = DERS.cikisSorulari.map((s, i) => el('textarea', {id: 'cs' + i, maxlength: 400}));
    const uyari = el('div', {class: 'uyari'});
    pencere([
      el('h2', null, 'Çıkış kartı'),
      el('p', null, 'Bugünkü hedeflerine ne kadar ulaştın? Dürüst ol, bu senin için.'),
      ...DERS.hedefler.map((h, i) => {
        const kutu = el('div', {class: 'secenek'}, SECENEK.map(s => el('button', {type: 'button', onclick: e => {
          oz[i] = s; [...kutu.children].forEach(c => c.classList.toggle('secili', c === e.currentTarget));
        }}, s)));
        return el('div', {class: 'oz'}, el('div', {class: 'soru'}, (i + 1) + '. ' + h), kutu);
      }),
      ...DERS.cikisSorulari.map((s, i) => el('div', {class: 'alan'}, el('label', {for: 'cs' + i}, s), metinler[i])),
      uyari,
      el('div', {class: 'pencere-alt'},
        el('button', {class: 'btn btn-cizgi', type: 'button', onclick: pencereKapat}, 'Geri dön'),
        el('button', {class: 'btn btn-altin', type: 'button', onclick: async e => {
          if (oz.some(x => !x)) { uyari.textContent = 'Her hedef için bir seçenek işaretle.'; return; }
          if (metinler.some(m => m.value.trim().length < 3)) { uyari.textContent = 'Lütfen soruları da yanıtla.'; return; }
          e.currentTarget.disabled = true;
          uyari.textContent = 'Gönderiliyor...';
          const veri = {
            ders: DERS_NO, ad: durum.ogrenci && durum.ogrenci.ad, sube: durum.ogrenci && durum.ogrenci.sube,
            hedefler: DERS.hedefler.map((h, i) => ({hedef: h, oz: oz[i]})),
            cevaplar: DERS.cikisSorulari.map((s, i) => ({soru: s, cevap: metinler[i].value.trim()})),
            tamamlanan: [...durum.tamam].map(i => DERS.adimlar[i].kisa),
            tamamlananNo: [...durum.tamam],
            zaman: new Date().toISOString()
          };
          await depo.koy('cikis:' + yerelAnahtar(), veri);
          await kaydet();
          let bulutta = false;
          if (durum.bulut) {
            const b64 = await blobB64(await vm().saveProjectSb3());
            const y = await kopru.istek('cikis', {veri, b64}, 60000);
            bulutta = !!(y && y.ok);
            if (bulutta) durum.bulutKirli = false;
          }
          tesekkur(bulutta);
        }}, 'Gönder'))
    ]);
  }

  function tesekkur(bulutta) {
    pencere([
      el('div', {class: 'karsilama'},
        el('div', {class: 'ikili'}, el('img', {src: 'img/teri.png', alt: 'Teri'}), el('img', {src: 'img/tera.png', alt: 'Tera'})),
        el('div', null,
          el('h2', null, 'Harika iş çıkardın!'),
          el('p', null, bulutta ? 'Çıkış kartın ve projen öğretmenine ulaştı.' : 'Çıkış kartın bu cihazda kaydedildi.'),
          el('p', null, 'Teri ve Tera senin gibi düşünen mühendislerle gurur duyuyor.'))),
      el('div', {class: 'pencere-alt'}, el('button', {class: 'btn btn-yesil', type: 'button', onclick: pencereKapat}, 'Kapat'))
    ]);
  }

  // AGPL-3.0 geregi kaynak koda ulasim. GitHub Pages adresinden depo adresi cikarilir.
  function kaynakAdresi() {
    const m = location.hostname.match(/^([^.]+)\.github\.io$/);
    if (m) {
      const depo = location.pathname.split('/').filter(Boolean)[0];
      return `https://github.com/${m[1]}/${depo || m[1] + '.github.io'}`;
    }
    return 'https://github.com/scratchfoundation/scratch-editor';
  }

  // ---------------------------------------------------------------- dugmeler
  function dugmeleriBagla() {
    $('#btnHedef').onclick = () => hedefleriGoster();
    $('#btnBitir').onclick = () => { kartAc(-1); cikisKarti(); };
    const menu = $('#dosyaMenu');
    if (OGRETMEN) {
      menu.append(el('hr'), el('div', {class: 'baslik'}, 'Öğretmen'));
      [{ad: 'Başlangıç projesi', dosya: DERS.proje}].concat(DERS.ogretmenProjeleri || []).forEach(p => {
        menu.append(el('button', {type: 'button', onclick: async () => {
          menu.hidden = true;
          await baslangicYukle(p.dosya);
          bildir(p.ad + ' açıldı');
        }}, p.ad));
      });
    }
    menu.append(el('hr'), el('a', {class: 'kaynak', href: kaynakAdresi(), target: '_blank', rel: 'noopener'}, 'Kaynak kod ve lisans'));
    $('#btnDosya').onclick = e => { e.stopPropagation(); menu.hidden = !menu.hidden; };
    document.addEventListener('click', e => { if (!menu.contains(e.target)) menu.hidden = true; });
    menu.addEventListener('click', async e => {
      const is = e.target.dataset && e.target.dataset.is;
      if (!is) return;
      menu.hidden = true;
      if (is === 'indir') indir();
      if (is === 'ac') $('#dosyaSec').click();
      if (is === 'bastan') {
        if (await onayla('Baştan başla', 'Projen silinip başlangıç projesi açılacak. Emin misin?', 'Evet, baştan başla')) {
          durum.tamam.clear();
          await baslangicYukle();
          await kaydet({bulut: durum.bulut});
          seritCiz();
          bildir('Başlangıç projesi açıldı');
        }
      }
    });
    $('#dosyaSec').onchange = async e => {
      const f = e.target.files && e.target.files[0];
      if (!f) return;
      try {
        await projeYukle(await f.arrayBuffer());
        durum.kirli = durum.bulutKirli = true;
        bildir('Proje açıldı');
      } catch (h) {
        bildir('Bu dosya açılamadı.');
      }
      e.target.value = '';
    };
  }

  // ---------------------------------------------------------------- baslat
  async function baslat() {
    seritCiz();
    dugmeleriBagla();
    const hazirSoz = editorHazir();

    // kimlik
    if (OGRETMEN) {
      durum.ogrenci = {ad: 'Öğretmen', sube: ''};
    } else if (GOMULU) {
      const k = await kopru.kimlik();
      if (k && k.eposta) {
        durum.bulut = true;
        let o = {ad: k.ad || '', eposta: k.eposta, sube: k.sube || ''};
        if (!o.ad || SUBELER.indexOf(o.sube) < 0) {
          o = await kimlikSor({eposta: k.eposta, ad: o.ad || k.tahmin || '', sube: o.sube, adSabit: !!o.ad});
          const y = await kopru.istek('kayit', {ad: o.ad, sube: o.sube});
          if (!y || !y.ok) bildir('Kaydın okul hesabına yazılamadı. Yine de çalışmaya devam edebilirsin.', 4500);
        }
        durum.ogrenci = o;
      } else {
        bildir('Okul hesabına bağlanılamadı. Projen bu cihazda saklanacak.', 5000);
      }
    }
    if (!durum.ogrenci) {
      let kayitli = null;
      try { kayitli = JSON.parse(localStorage.getItem('ka_ogrenci') || 'null'); } catch (h) { /* yok say */ }
      durum.ogrenci = kayitli && kayitli.ad ? kayitli : await kimlikSor(null);
      localStorage.setItem('ka_ogrenci', JSON.stringify(durum.ogrenci));
    }
    seritCiz();

    await hazirSoz;

    // proje: bulut ve yerel kayitlardan en yenisi
    let aday = null;
    if (!OGRETMEN) {
      const yerel = await depo.al(yerelAnahtar());
      if (yerel && yerel.blob) aday = {kaynak: 'yerel', zaman: yerel.zaman, veri: () => yerel.blob.arrayBuffer(), tamam: yerel.tamam};
      if (durum.bulut) {
        const y = await kopru.istek('yukle', {ders: DERS_NO});
        if (y && y.b64 && (!aday || y.zaman > aday.zaman)) {
          aday = {kaynak: 'bulut', zaman: y.zaman, veri: async () => b64Buffer(y.b64), tamam: y.tamam};
        }
      }
    }
    let devam = false;
    if (aday) devam = await devamSor(aday);
    try {
      if (devam) {
        await projeYukle(await aday.veri());
        (aday.tamam || []).forEach(i => durum.tamam.add(i));
      } else {
        await baslangicYukle();
        if (!OGRETMEN) await hedefleriGoster(true);
      }
    } catch (h) {
      console.error(h);
      bildir('Proje yüklenemedi. Sayfayı yenile.', 6000);
    }
    seritCiz();
    if (!OGRETMEN) {
      otomatikKayit();
      const ilkEksik = DERS.adimlar.findIndex((_, i) => !durum.tamam.has(i));
      if (ilkEksik >= 0) kartAc(ilkEksik);
    }
  }

  baslat();
})();
