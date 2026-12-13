/* Terakki Kod Atolyesi
   Scratch Foundation editoru (AGPL-3.0) uzerine Terakki arayuzu.
   Iki calisma bicimi:
   - Dogrudan: kayit bu cihazda (IndexedDB) ve dosya olarak indirme.
   - Gomulu: okul hesabiyla acilan kabuk sayfasi (Google Apps Script) icinde. Kimlik, bulut kaydi
     ve cikis karti kabuk uzerinden Drive'a gider. Ayni hesapla tabletten devam edilebilir. */
(function () {
  'use strict';

  // Apps Script kabugu iframe adresindeki = ve & isaretlerini kodlayabiliyor (?ders%3d14%26kampus%3dlevent).
  // Bu durumda adres bir kez cozulur, yoksa ders bulunamaz ve 13. hafta acilir.
  let arama = location.search;
  if (!/[?&]ders=/i.test(arama) && /ders%3d/i.test(arama)) {
    try { arama = decodeURIComponent(arama); } catch (h) { /* yok say */ }
  }
  const P = new URLSearchParams(arama);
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
  const KAMPUSLER = {
    'Levent': ['4A', '4B', '4C', '4D', '4E', '4F', '4G', '4H'],
    'Tepeören': ['4A', '4B', '4C', '4D', '4E']
  };
  const kampusGecerli = k => Object.prototype.hasOwnProperty.call(KAMPUSLER, k);
  const subeGecerli = (k, s) => kampusGecerli(k) && KAMPUSLER[k].indexOf(s) >= 0;
  const KAMPUS_PARAM = (() => {
    const k = (P.get('kampus') || '').toLocaleLowerCase('tr');
    if (k.startsWith('lev')) return 'Levent';
    if (k.startsWith('tep')) return 'Tepeören';
    return '';
  })();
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
    ogrenci: null,          // {ad, sube, kampus, eposta?}
    tamam: new Set(),       // tamamlanan adim indeksleri
    secili: -1,             // acik gorev karti
    ipucuSayisi: {},        // adim -> gosterilen ipucu sayisi
    arkadas: {},            // adim -> isaretlenen arkadas testi maddeleri
    kirli: false,
    bulutKirli: false,
    sonKayit: null,
    bulut: false,           // kabuk bulut kaydini destekliyor mu
    yuklendi: false,        // proje editore yuklendi mi
    pasif: false,           // bu sekme kapatildi (baska sekmede acildi), artik kaydetmez
    kurtarma: false         // sahne kayboldu, yeniden yukleniyor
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
  const oturum = {
    al(k) { try { return JSON.parse(sessionStorage.getItem(k) || 'null'); } catch (h) { return null; } },
    koy(k, v) { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch (h) { /* yok say */ } },
    sil(k) { try { sessionStorage.removeItem(k); } catch (h) { /* yok say */ } }
  };
  function tarayiciAdi() {
    const u = navigator.userAgent;
    if (/Edg\//.test(u)) return 'Edge';
    if (/CriOS|Chrome\//.test(u)) return 'Chrome';
    if (/Firefox\//.test(u)) return 'Firefox';
    if (/Safari\//.test(u)) return 'Safari';
    return 'Tarayıcı';
  }
  const MAC = /Macintosh/.test(navigator.userAgent) && !(navigator.maxTouchPoints > 1);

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

  // Teknik sorunlar ogretmenin tablosundaki "Sorunlar" sayfasina yazilir (yalnizca gomulu modda).
  function olayBildir(tur, ayrinti) {
    kopru.istek('olay', {ders: DERS_NO, tur, ayrinti: String(ayrinti || '').slice(0, 300),
      tarayici: tarayiciAdi() + ' | ' + navigator.userAgent.slice(0, 160)}, 20000);
  }

  // ---------------------------------------------------------------- WebGL (sahne cizimi)
  // Editorun sahnesi WebGL ile cizilir. Tarayici WebGL veremezse editor kendi hata ekranini acar.
  // Onun yerine ogrenciye ne yapacagini anlatan kendi ekranimizi gosteririz.
  function webglDene() {
    const tuval = document.createElement('canvas');
    let mesaj = '';
    tuval.addEventListener('webglcontextcreationerror', e => { mesaj = e.statusMessage || mesaj; }, false);
    const ayar = {alpha: false, stencil: true, antialias: false};
    let gl = null;
    try { gl = tuval.getContext('webgl', ayar) || tuval.getContext('experimental-webgl', ayar); } catch (h) { mesaj = mesaj || String(h); }
    if (gl) {
      const k = gl.getExtension('WEBGL_lose_context');
      if (k) k.loseContext();
      return {ok: true};
    }
    return {ok: false, mesaj: mesaj || 'WebGL bağlamı oluşturulamadı'};
  }

  function webglYardim(tur, mesaj) {
    olayBildir(tur, mesaj);
    const adimlar = MAC ? [
      'Tarayıcıyı tamamen kapat: klavyede ⌘ Command ve Q tuşlarına birlikte bas.',
      'Tarayıcıyı yeniden aç ve Classroom\'daki bağlantıya tekrar tıkla.',
      'Yine açılmazsa öğretmenine söyle ve tabletinden aynı bağlantıyla gir.'
    ] : [
      'Tarayıcıyı tamamen kapat ve yeniden aç.',
      'Classroom\'daki bağlantıya tekrar tıkla.',
      'Yine açılmazsa öğretmenine söyle ve başka bir cihazdan aynı bağlantıyla gir.'
    ];
    const ekran = el('div', {class: 'yardim-ekran', role: 'alertdialog'},
      el('div', {class: 'yardim-kutu'},
        el('div', {class: 'karsilama'},
          el('div', {class: 'ikili'}, el('img', {src: 'img/teri.png', alt: 'Teri'}), el('img', {src: 'img/tera.png', alt: 'Tera'})),
          el('div', null,
            el('h2', null, 'Sahne şu an açılamıyor'),
            el('p', null, 'Bu tarayıcı, sahneyi çizen grafik özelliğini şu an kullanamıyor. Projen kaybolmadı, kaldığın yerden devam edeceksin.'))),
        el('ol', {class: 'yardim-adim'}, adimlar.map(a => el('li', null, a))),
        el('div', {class: 'pencere-alt'},
          el('button', {class: 'btn btn-yesil', type: 'button', onclick: () => {
            oturum.sil('ka_kurtarma');
            location.reload();
          }}, 'Tekrar dene')),
        el('p', {class: 'yardim-teknik'}, 'Öğretmen için: ' + tarayiciAdi() + ' | ' + (mesaj || 'WebGL'))));
    const eski = $('.yardim-ekran');
    if (eski) eski.remove();
    document.body.append(ekran);
  }

  const WEBGL = webglDene();
  if (!WEBGL.ok) {
    $('#dersEtiket').textContent = `${DERS.ust}: ${DERS.baslik}`;
    webglYardim('webgl-yok', WEBGL.mesaj);
    return;
  }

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
    durum.yuklendi = true;
  }

  async function baslangicYukle(dosya) {
    const yanit = await fetch(dosya || DERS.proje, {cache: 'no-cache'});
    if (!yanit.ok) throw new Error('Proje indirilemedi');
    await projeYukle(await yanit.arrayBuffer());
  }

  // Sahne kaybolursa (tarayici grafik bellegini geri alirsa) sahne beyaz kalir ve kendiliginden duzelmez.
  // Projeyi kaydedip sayfayi yeniden yukleriz, ogrenci soru gormeden kaldigi yerden devam eder.
  function sahneyiKoru() {
    const r = vm().renderer;
    const tuval = r && r.canvas;
    if (!tuval) return;
    tuval.addEventListener('webglcontextlost', async e => {
      e.preventDefault();
      if (durum.kurtarma || durum.pasif) return;
      durum.kurtarma = true;
      const yakin = (oturum.al('ka_kurtarma') || []).filter(t => Date.now() - t < 180000);
      pencere([
        el('h2', null, 'Sahne yeniden hazırlanıyor'),
        el('p', null, 'Projen kaydediliyor. Birkaç saniye içinde kaldığın yerden açılacak.')
      ], {kapanabilir: false});
      if (!OGRETMEN) await Promise.race([kaydet({zorla: true}), bekle(6000)]);
      if (yakin.length >= 2) {
        pencereKapat();
        webglYardim('sahne-tekrar-kayboldu', 'Sahne üç dakikada üç kez kayboldu');
        return;
      }
      olayBildir('sahne-kayboldu', 'Sayfa kendiliğinden yenilendi');
      oturum.koy('ka_kurtarma', yakin.concat(Date.now()));
      oturum.koy('ka_otomatikDevam', true);
      await bekle(300);
      location.reload();
    }, false);
  }

  // ---------------------------------------------------------------- tek sekme
  // Ayni ogrenci editoru ikinci bir sekmede acarsa eski sekme kaydedip kapanir. Boylece iki sekme
  // birbirinin kaydinin uzerine yazmaz ve bilgisayarin grafik bellegi bosuna dolmaz.
  const SEKME = Math.random().toString(36).slice(2);
  const ACILIS = Date.now();
  const kanal = (!OGRETMEN && 'BroadcastChannel' in window) ? new BroadcastChannel('kod-atolyesi') : null;
  let digerSekmeBekle = Promise.resolve();
  if (kanal) {
    let kaydettiCoz;
    const kaydetti = new Promise(r => { kaydettiCoz = r; });
    kanal.onmessage = async e => {
      const m = e.data || {};
      if (m.sekme === SEKME) return;
      if (m.tur === 'kaydettim') { kaydettiCoz(); return; }
      // Iki sekme ayni anda acilirsa yalnizca eski olan kapanir.
      const digeriEski = m.zaman < ACILIS || (m.zaman === ACILIS && m.sekme < SEKME);
      if (m.tur === 'yeni' && !durum.pasif && !digeriEski) {
        if (durum.yuklendi && !durum.kurtarma) await Promise.race([kaydet({zorla: true}), bekle(4000)]);
        durum.pasif = true;
        kanal.postMessage({tur: 'kaydettim', sekme: SEKME});
        sekmeyiKapat();
      }
    };
    kanal.postMessage({tur: 'yeni', sekme: SEKME, zaman: ACILIS});
    digerSekmeBekle = Promise.race([kaydetti, bekle(1500)]);
  }

  function sekmeyiKapat() {
    try {
      const v = vm();
      v.stopAll();
      const gl = v.renderer && v.renderer.gl;
      const k = gl && gl.getExtension('WEBGL_lose_context');
      if (k) k.loseContext();
    } catch (h) { /* yok say */ }
    pencere([
      el('h2', null, 'Kod Atölyesi başka bir sekmede açıldı'),
      el('p', null, 'Projen kaydedildi. Çalışmana diğer sekmede devam et. Bu sekmeyi kapatabilirsin.'),
      el('div', {class: 'pencere-alt'},
        el('button', {class: 'btn btn-cizgi', type: 'button', onclick: () => location.reload()}, 'Bu sekmede devam et'))
    ], {kapanabilir: false});
  }

  // ---------------------------------------------------------------- kayit
  async function kaydet({bulut = false, sessiz = true, zorla = false} = {}) {
    if (OGRETMEN && !bulut) return;
    if (durum.pasif || (durum.kurtarma && !zorla) || !durum.yuklendi) return false;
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
      el('div', {class: 'kukla-uyari', id: 'kuklaUyari', hidden: true}),
      el('div', {class: 'ne'}, a.ne),
      el('div', {class: 'etiket'}, 'Kullanacağın bloklar'),
      el('div', {class: 'bloklar'}, a.bloklar.map(([kat, metin]) => el('span', {class: 'blok ' + kat}, el('small', null, kat), metin))),
      el('div', {class: 'etiket'}, 'Test et'),
      el('div', {class: 'test'}, a.test)
    );
    if (a.arkadas && a.arkadas.length) {
      const isaret = durum.arkadas[i] || (durum.arkadas[i] = new Set());
      kart.append(el('div', {class: 'etiket'}, 'Kod arkadaşın test etsin'),
        el('div', {class: 'arkadas-test'}, a.arkadas.map((m, j) => {
          const kutu = el('input', {type: 'checkbox', id: `at${i}_${j}`});
          kutu.checked = isaret.has(j);
          kutu.onchange = () => { if (kutu.checked) isaret.add(j); else isaret.delete(j); };
          return el('label', {for: `at${i}_${j}`}, kutu, el('span', null, m));
        })));
    }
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
    kuklaDenetle();
  }

  // 13. haftada en sik hata kodun yanlis kuklaya yazilmasiydi. Kart, secili kukla goreve uymuyorsa uyarir.
  function kuklaDenetle() {
    const u = $('#kuklaUyari');
    if (!u) return;
    const a = DERS.adimlar[durum.secili];
    const v = durum.yuklendi && vm();
    const hedef = v && v.editingTarget;
    if (!a || !a.kuklaAdi || !hedef) { u.hidden = true; return; }
    const ad = hedef.isStage ? 'Sahne' : (hedef.getName ? hedef.getName() : '');
    if (!ad || a.kuklaAdi.indexOf(ad) >= 0) { u.hidden = true; return; }
    u.textContent = `Şu an ${hedef.isStage ? 'Sahnenin' : '"' + ad + '" kuklasının'} kodundasın. Bu görevin kodu ${a.kuklaAdi.map(k => '"' + k + '"').join(' ve ')} kuklasına yazılır. Sağ alttaki listeden seç.`;
    u.hidden = false;
  }
  setInterval(kuklaDenetle, 700);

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
  function pencere(icerik, {kapanabilir = true, genis = false} = {}) {
    const p = $('#pencere');
    p.innerHTML = '';
    p.classList.toggle('genis', genis);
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
      let kampus = (on && kampusGecerli(on.kampus) && on.kampus) || KAMPUS_PARAM || '';
      let sube = on && subeGecerli(kampus, on.sube) ? on.sube : '';
      const adGirdi = el('input', {type: 'text', id: 'adGirdi', maxlength: 40, autocomplete: 'off',
        placeholder: 'Örnek: Ayşe Yılmaz', value: (on && on.ad) || ''});
      const uyari = el('div', {class: 'uyari'});
      const subeKutusu = el('div', {class: 'subeler'});
      function subeleriCiz() {
        subeKutusu.innerHTML = '';
        if (!kampus) { subeKutusu.append(el('span', {class: 'not'}, 'Önce kampüsünü seç.')); return; }
        KAMPUSLER[kampus].forEach(s => subeKutusu.append(el('button', {
          type: 'button', class: s === sube ? 'secili' : '',
          onclick: e => { sube = s; [...subeKutusu.children].forEach(c => c.classList.toggle('secili', c === e.currentTarget)); }
        }, s)));
      }
      const kampusKutusu = el('div', {class: 'subeler kampusler'}, Object.keys(KAMPUSLER).map(k => el('button', {
        type: 'button', class: k === kampus ? 'secili' : '',
        onclick: e => {
          kampus = k;
          if (!subeGecerli(kampus, sube)) sube = '';
          [...kampusKutusu.children].forEach(c => c.classList.toggle('secili', c === e.currentTarget));
          subeleriCiz();
        }
      }, k)));
      subeleriCiz();
      const adSabit = !!(on && on.adSabit);
      pencere([
        el('div', {class: 'karsilama'},
          el('div', {class: 'ikili'}, el('img', {src: 'img/teri.png', alt: 'Teri'}), el('img', {src: 'img/tera.png', alt: 'Tera'})),
          el('div', null,
            el('h2', null, 'Kod Atölyesi\'ne hoş geldin!'),
            el('p', null, on && on.eposta ?
              'Okul hesabınla giriş yaptın. Kampüsünü ve şubeni bir kez seçmen yeterli. Sonra tabletten de kaldığın yerden devam edebilirsin.' :
              'Teri ve Tera seni bekliyor. Önce kendini tanıt.'))),
        adSabit ? el('p', null, el('b', null, on.ad), ' (' + on.eposta + ')') :
          el('div', {class: 'alan'}, el('label', {for: 'adGirdi'}, 'Adın ve soyadın'), adGirdi),
        el('div', {class: 'alan'}, el('label', null, 'Kampüsün'), kampusKutusu),
        el('div', {class: 'alan'}, el('label', null, 'Şuben'), subeKutusu),
        uyari,
        el('div', {class: 'pencere-alt'}, el('button', {class: 'btn btn-yesil', type: 'button', onclick: () => {
          const ad = adSabit ? on.ad : adGirdi.value.trim().replace(/\s+/g, ' ');
          if (!adSabit && ad.length < 3) { uyari.textContent = 'Lütfen adını ve soyadını yaz.'; return; }
          if (!kampus) { uyari.textContent = 'Lütfen kampüsünü seç.'; return; }
          if (!sube) { uyari.textContent = 'Lütfen şubeni seç.'; return; }
          pencereKapat();
          try { localStorage.setItem('ka_kampus', kampus); } catch (h) { /* yok say */ }
          ok(Object.assign({}, on || {}, {ad, sube, kampus}));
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

  // Anlamsiz yanitlari (asd, aaaa, evet evet) kibarca geri cevirir.
  function anlamliMi(metin, enAzKelime) {
    const t = metin.trim().toLocaleLowerCase('tr');
    if (/(.)\1{3,}/.test(t)) return false;
    const kelimeler = t.split(/[^a-zçğıöşü]+/).filter(k => k.length >= 2 && /[aeıioöuü]/.test(k));
    if (kelimeler.length < enAzKelime) return false;
    if (new Set(kelimeler).size < Math.min(enAzKelime, 2)) return false;
    return true;
  }

  function cikisKarti() {
    const SECENEK = ['Yaptım', 'Yardımla yaptım', 'Henüz değil'];
    const oz = DERS.hedefler.map(() => null);
    const sorular = DERS.cikisSorulari.map(s => (typeof s === 'string' ? {tur: 'metin', soru: s} : s));
    const cevap = sorular.map(s => ({secim: null, coklu: new Set(), metin: null}));
    const uyari = el('div', {class: 'uyari'});
    const soruOgeleri = sorular.map((s, i) => {
      if (s.tur === 'secim') {
        const kutu = el('div', {class: 'secenek'}, s.secenekler.map(x => el('button', {type: 'button', onclick: e => {
          cevap[i].secim = x; [...kutu.children].forEach(c => c.classList.toggle('secili', c === e.currentTarget));
        }}, x)));
        const t = el('textarea', {id: 'cs' + i, maxlength: 300, placeholder: 'Cümleni tamamla'});
        cevap[i].metin = t;
        return el('div', {class: 'oz'}, el('div', {class: 'soru'}, s.soru), kutu,
          el('div', {class: 'neden'}, el('label', {for: 'cs' + i}, s.neden || 'Çünkü'), t));
      }
      if (s.tur === 'coklu') {
        const kutu = el('div', {class: 'secenek coklu'}, s.secenekler.map(x => el('button', {type: 'button', onclick: e => {
          if (cevap[i].coklu.has(x)) cevap[i].coklu.delete(x); else cevap[i].coklu.add(x);
          e.currentTarget.classList.toggle('secili', cevap[i].coklu.has(x));
        }}, x)));
        return el('div', {class: 'oz'}, el('div', {class: 'soru'}, s.soru),
          el('div', {class: 'aciklama'}, 'Birden fazla seçebilirsin.'), kutu);
      }
      const t = el('textarea', {id: 'cs' + i, maxlength: 400});
      cevap[i].metin = t;
      return el('div', {class: 'alan'}, el('label', {for: 'cs' + i}, s.soru), t);
    });
    pencere([
      el('h2', null, 'Çıkış kartı'),
      el('p', null, 'Bugünkü hedeflerine ne kadar ulaştın? Dürüst ol, bu senin için.'),
      ...DERS.hedefler.map((h, i) => {
        const kutu = el('div', {class: 'secenek'}, SECENEK.map(s => el('button', {type: 'button', onclick: e => {
          oz[i] = s; [...kutu.children].forEach(c => c.classList.toggle('secili', c === e.currentTarget));
        }}, s)));
        return el('div', {class: 'oz'}, el('div', {class: 'soru'}, (i + 1) + '. ' + h), kutu);
      }),
      ...soruOgeleri,
      uyari,
      el('div', {class: 'pencere-alt'},
        el('button', {class: 'btn btn-cizgi', type: 'button', onclick: pencereKapat}, 'Geri dön'),
        el('button', {class: 'btn btn-altin', type: 'button', onclick: async e => {
          if (oz.some(x => !x)) { uyari.textContent = 'Her hedef için bir seçenek işaretle.'; return; }
          for (let i = 0; i < sorular.length; i++) {
            const s = sorular[i];
            if (s.tur === 'secim' && !cevap[i].secim) { uyari.textContent = 'Lütfen bir lamba seç.'; return; }
            if (s.tur === 'coklu' && !cevap[i].coklu.size) { uyari.textContent = 'Son soruda en az bir seçenek işaretle.'; return; }
            if (cevap[i].metin && !anlamliMi(cevap[i].metin.value, s.tur === 'secim' ? 3 : 2)) {
              uyari.textContent = 'Cümleni biraz daha açık yaz. Arkadaşın okuyunca ne demek istediğini anlamalı.';
              cevap[i].metin.focus();
              return;
            }
          }
          e.currentTarget.disabled = true;
          uyari.textContent = 'Gönderiliyor...';
          const veri = {
            ders: DERS_NO, ad: durum.ogrenci && durum.ogrenci.ad, sube: durum.ogrenci && durum.ogrenci.sube,
            kampus: durum.ogrenci && durum.ogrenci.kampus,
            hedefler: DERS.hedefler.map((h, i) => ({hedef: h, oz: oz[i]})),
            cevaplar: sorular.map((s, i) => {
              let c = '';
              if (s.tur === 'secim') c = `${cevap[i].secim}. ${s.neden || 'Çünkü'} ${cevap[i].metin.value.trim()}`;
              else if (s.tur === 'coklu') c = [...cevap[i].coklu].join(', ');
              else c = cevap[i].metin.value.trim();
              return {soru: s.soru, cevap: c};
            }),
            tamamlanan: [...durum.tamam].sort((a, b) => a - b).map(i => DERS.adimlar[i].kisa),
            tamamlananNo: [...durum.tamam],
            arkadasTesti: Object.entries(durum.arkadas).map(([i, s]) => `${DERS.adimlar[i].kisa}: ${s.size}/${DERS.adimlar[i].arkadas.length}`).join(', '),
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

  // Ogretmen modu: ogrencinin blok kodu ile gercek devrenin kodunu yan yana gosterir.
  function karsilastirmaGoster() {
    const k = DERS.karsilastir;
    if (!k) return;
    pencere([
      el('h2', null, k.baslik),
      el('p', {class: 'karsilastir-alt'}, k.aciklama),
      el('div', {class: 'karsilastir'},
        el('div', {class: 'k-baslik'}, 'Kod Atölyesi'),
        el('div', {class: 'k-baslik'}, k.kodBaslik),
        el('div', {class: 'k-baslik'}, 'Ne demek?'),
        ...k.satirlar.flatMap(s => [
          el('div', {class: 'k-blok'}, s.blok ?
            el('span', {class: 'blok ' + s.blok[0], style: `margin-left:${(s.girinti || 0) * 22}px`}, s.blok[1]) : ''),
          el('pre', {class: 'k-kod'}, s.kod.join('\n')),
          el('div', {class: 'k-not'}, s.not || '')
        ])),
      el('div', {class: 'pencere-alt'}, el('button', {class: 'btn btn-yesil', type: 'button', onclick: pencereKapat}, 'Kapat'))
    ], {genis: true});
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
      // Ogretmen ornekleri Dosya menusunde kaybolmasin diye ust cubukta ayri bir menu.
      const om = el('div', {class: 'acilir', hidden: true});
      om.append(el('div', {class: 'baslik'}, 'Sınıfta göstermek için'));
      [{ad: 'Başlangıç projesi', dosya: DERS.proje}].concat(DERS.ogretmenProjeleri || []).forEach(p => {
        om.append(el('button', {type: 'button', onclick: async () => {
          om.hidden = true;
          await baslangicYukle(p.dosya);
          bildir(p.ad + ' açıldı');
        }}, p.ad));
      });
      if (DERS.karsilastir) {
        om.append(el('button', {type: 'button', onclick: () => { om.hidden = true; karsilastirmaGoster(); }}, DERS.karsilastir.menu));
      }
      const ob = el('button', {class: 'btn btn-altin', type: 'button'}, 'Öğretmen ▾');
      ob.onclick = e => { e.stopPropagation(); menu.hidden = true; om.hidden = !om.hidden; };
      document.addEventListener('click', e => { if (!om.contains(e.target)) om.hidden = true; });
      const kap = el('div', {class: 'menu-kap'}, ob, om);
      $('#btnDosya').parentNode.before(kap);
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
    const otomatikDevam = !!oturum.al('ka_otomatikDevam');
    oturum.sil('ka_otomatikDevam');
    let yerelKampus = '';
    try { yerelKampus = localStorage.getItem('ka_kampus') || ''; } catch (h) { /* yok say */ }

    // kimlik
    if (OGRETMEN) {
      durum.ogrenci = {ad: 'Öğretmen', sube: ''};
    } else if (GOMULU) {
      const k = await kopru.kimlik();
      if (k && k.eposta) {
        durum.bulut = true;
        let o = {ad: k.ad || '', eposta: k.eposta, sube: k.sube || '', kampus: k.kampus || ''};
        if (!o.ad || !subeGecerli(o.kampus, o.sube)) {
          o = await kimlikSor({eposta: k.eposta, ad: o.ad || k.tahmin || '', sube: o.sube,
            kampus: o.kampus || yerelKampus, adSabit: !!o.ad});
          const y = await kopru.istek('kayit', {ad: o.ad, sube: o.sube, kampus: o.kampus});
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
      durum.ogrenci = kayitli && kayitli.ad && subeGecerli(kayitli.kampus, kayitli.sube) ? kayitli : await kimlikSor(kayitli);
      localStorage.setItem('ka_ogrenci', JSON.stringify(durum.ogrenci));
    }
    seritCiz();

    await hazirSoz;
    sahneyiKoru();
    await digerSekmeBekle;
    if (durum.pasif) return;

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
    if (aday) devam = otomatikDevam ? true : await devamSor(aday);
    try {
      if (devam) {
        await projeYukle(await aday.veri());
        (aday.tamam || []).forEach(i => durum.tamam.add(i));
        if (otomatikDevam) {
          durum.bulutKirli = true;
          bildir('Sahne yenilendi. Kaldığın yerden devam ediyorsun.', 4000);
        }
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
