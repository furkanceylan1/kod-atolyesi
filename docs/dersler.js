/* Terakki Kod Atolyesi ders icerikleri.
   Yazim kurali: metinlerde noktali virgul, sapkali a ve uzun tire kullanilmaz. */
window.KA_DERSLER = {
  '13': {
    no: '13',
    ust: '13. Hafta',
    baslik: 'Akıllı Musluk',
    dosyaAdi: 'Akilli_Musluk',
    proje: 'projeler/hafta13_baslangic.sb3',
    ogretmenProjeleri: [
      {ad: 'Hatalı örnek', dosya: 'projeler/hafta13_hatali.sb3'},
      {ad: 'Çözüm', dosya: 'projeler/hafta13_cozum.sb3'}
    ],
    giris: 'Okulumuzdaki bazı musluklar el yaklaşınca kendiliğinden su akıtıyor. Bugün sen de böyle akıllı bir musluk kodlayacaksın. Su değerli, onu korumak hepimizin sorumluluğu.',
    hedefler: [
      'Musluğun çalışma adımlarını doğru sırayla kodlayabilirim.',
      '"Eğer ... ise ... değilse" bloğuyla akıllı bir kural yazabilirim.',
      'Kodumu test edip hatayı bulabilir ve düzeltebilirim.'
    ],
    profil: 'Duyarlı',
    kavram: 'Sorumluluk',
    adimlar: [
      {
        kisa: 'Musluk',
        baslik: '1. Musluğu çalıştır',
        ne: 'Musluğa tıklanınca su aksın, 2 saniye sonra dursun.',
        kukla: 'Musluk',
        bloklar: [
          ['Olaylar', 'bu kuklaya tıklandığında'],
          ['Görünüm', 'acik kılığına geç'],
          ['Kontrol', '2 saniye bekle'],
          ['Görünüm', 'kapali kılığına geç']
        ],
        test: 'Musluğa tıkla. Su akıp 2 saniye sonra duruyor mu?',
        ipuclari: [
          'Önce sağ alttaki listeden Musluk kuklasını seç.',
          'Musluğun iki kılığı var: kapali ve acik. Kılığı bloğun üstündeki küçük oktan seçebilirsin.',
          'Sıra önemli: önce aç, sonra bekle, en son kapat.'
        ]
      },
      {
        kisa: 'Yürüt',
        baslik: '2. Karakterini yürüt',
        ne: 'Sağ ok tuşuna basınca karakterin sağa, sol ok tuşuna basınca sola gitsin.',
        kukla: 'Teri ya da Tera',
        bloklar: [
          ['Olaylar', 'sağ ok tuşuna basılınca'],
          ['Hareket', 'x konumunu 10 değiştir'],
          ['Olaylar', 'sol ok tuşuna basılınca'],
          ['Hareket', 'x konumunu -10 değiştir']
        ],
        test: 'Ok tuşlarıyla karakterini lavaboya götür, sonra geri getir.',
        ipuclari: [
          'Teri mi Tera mı? Kukla listesinde birini seç, alttaki göz simgesiyle göster. Diğerini gizleyebilirsin.',
          'Kodu karakterinin içine yazmalısın. Önce karakterine tıkla.',
          'Sola gitmek için eksi sayı kullan: -10',
          'Tablette ok tuşu yoksa karakterini sahnede parmağınla sürükleyebilirsin.'
        ]
      },
      {
        kisa: 'Akıllı',
        baslik: '3. Musluğu akıllı yap',
        ne: 'Karakterin musluğa yaklaşınca su aksın, uzaklaşınca su kendiliğinden dursun.',
        kukla: 'Musluk',
        bloklar: [
          ['Olaylar', 'yeşil bayrağa tıklandığında'],
          ['Kontrol', 'sürekli tekrarla'],
          ['Kontrol', 'eğer ... ise / değilse'],
          ['Algılama', 'Teri e değiyor mu?'],
          ['Görünüm', 'acik kılığına geç'],
          ['Görünüm', 'kapali kılığına geç']
        ],
        test: 'Yeşil bayrağa tıkla. Karakterini musluğa götür, sonra uzaklaştır. Su açılıp kapanıyor mu?',
        ipuclari: [
          'Bu kodu Musluk kuklasının içine yaz.',
          'Algılama bloğundaki menüden karakterinin adını seç.',
          'Su hiç durmuyorsa "değilse" kısmına bak. Karakter yokken musluk ne yapmalı?'
        ]
      },
      {
        kisa: '★',
        yildiz: true,
        baslik: 'Yıldızlı görev: Su sayacı',
        ne: 'Su aktıkça artan bir "harcanan su" sayacı yap. Yeşil bayrağa basınca sayaç sıfırlansın.',
        kukla: 'Musluk',
        bloklar: [
          ['Değişkenler', 'Bir Değişken Oluştur: harcanan su'],
          ['Değişkenler', 'harcanan su değişkenini 0 yap'],
          ['Değişkenler', 'harcanan su i 1 kadar değiştir'],
          ['Kontrol', '0.5 saniye bekle']
        ],
        test: 'Su akarken sayaç artıyor, su dururken sayaç da duruyor mu?',
        ipuclari: [
          'Sayacı artıran bloğu "eğer ise" bölümünün içine koy.',
          'Sayaç çok hızlı artıyorsa küçük bir bekle bloğu ekle.',
          'Daha da ileri: sayaç 20 olunca karakterin "Su çok aktı!" desin.'
        ]
      }
    ],
    cikisSorulari: [
      'Bugün hangi hatayı buldun, nasıl düzelttin?',
      'Akıllı musluk okulumuza nasıl yardım eder?'
    ]
  },

  '14': {
    no: '14',
    ust: '14. Hafta',
    baslik: 'Dünden Yarına Işık',
    dosyaAdi: 'Dunden_Yarina_Isik',
    proje: 'projeler/hafta14_baslangic.sb3',
    ogretmenProjeleri: [
      {ad: 'Hatalı örnek', dosya: 'projeler/hafta14_hatali.sb3'},
      {ad: 'Çözüm', dosya: 'projeler/hafta14_cozum.sb3'}
    ],
    giris: 'Geçmişte insanlar mumla aydınlanıyordu. Bugün düğmeye basıyoruz. Gelecekte lambalar bizi fark edip kendileri karar veriyor. Bugün dünden yarına üç ışığı sen kodlayacaksın ve hangisinin enerjiyi en akıllıca kullandığını keşfedeceksin.',
    hedefler: [
      'Mumun, düğmeli lambanın ve akıllı lambanın çalışma adımlarını kodlayabilirim.',
      'Akıllı lambanın kuralını "sürekli tekrarla" ve "eğer ... ise ... değilse" ile yazabilirim.',
      'Kodumu ve arkadaşımın kodunu test edip hatayı bulabilir, düzeltebilirim.'
    ],
    profil: 'Düşünen',
    kavram: 'Değişim',
    adimlar: [
      {
        kisa: 'Mum',
        baslik: '1. Dün: Mum',
        ne: 'Muma tıklanınca yansın, bir süre sonra kendiliğinden sönsün. Kaç saniye yanacağına sen karar ver.',
        kukla: 'Mum',
        kuklaAdi: ['Mum'],
        bloklar: [
          ['Olaylar', 'bu kuklaya tıklandığında'],
          ['Görünüm', 'yanik kılığına geç'],
          ['Kontrol', '5 saniye bekle'],
          ['Görünüm', 'sonuk kılığına geç']
        ],
        test: 'Muma tıkla. Mum yanıp kendiliğinden sönüyor mu?',
        ipuclari: [
          'Sağ alttaki kukla listesinden Mum kuklasını seç.',
          'Geçen haftaki musluğu hatırla: önce yak, sonra bekle, en son söndür.',
          'Mumun iki kılığı var: sonuk ve yanik. Kılığı bloğun üstündeki küçük oktan seçebilirsin.',
          'İstersen sahneni de seç: sağ alttaki Sahne\'ye tıkla, Dekorlar sekmesinden Evim ya da Okulum dekorunu seç.'
        ]
      },
      {
        kisa: 'Düğme',
        baslik: '2. Bugün: Düğmeli lamba',
        ne: 'Düğmeye tıklanınca lamba yansın, tekrar tıklanınca sönsün. Düğme lambaya bir haber gönderir, tıpkı ikisini birleştiren bir kablo gibi.',
        kukla: 'Önce Düğme, sonra Lamba',
        kuklaAdi: ['Düğme', 'Lamba'],
        bloklar: [
          ['Olaylar', 'Düğme: bu kuklaya tıklandığında'],
          ['Olaylar', 'Düğme: düğmeye basıldı haberini sal'],
          ['Olaylar', 'Lamba: düğmeye basıldı haberini aldığımda (hazır duruyor)'],
          ['Görünüm', 'Lamba: sonraki kostüm']
        ],
        test: 'Düğmeye iki kez tıkla. Lamba önce yanıp sonra sönüyor mu?',
        ipuclari: [
          'Bu görevde iki kukla var. İlk iki blok Düğme kuklasına yazılır. Lamba kuklasında haberi bekleyen blok hazır, altına ne yapacağını ekle.',
          '"haberini sal" bloğundaki menüden "düğmeye basıldı" haberini seç.',
          'Lambanın iki kılığı var. "sonraki kostüm" bloğu her haberde yanık ve sönük arasında geçiş yapar.'
        ]
      },
      {
        kisa: 'Akıllı',
        baslik: '3. Yarın: Akıllı lamba',
        ne: 'Karakterin sensör alanına girince lamba kendiliğinden yansın, alandan çıkınca sönsün. Teri mi Tera mı? Karakterini sen seç.',
        kukla: 'Akıllı Lamba',
        kuklaAdi: ['Akıllı Lamba'],
        bloklar: [
          ['Olaylar', 'yeşil bayrağa tıklandığında'],
          ['Kontrol', 'sürekli tekrarla'],
          ['Kontrol', 'eğer ... ise / değilse'],
          ['Algılama', 'Teri e değiyor mu?'],
          ['Görünüm', 'acik kılığına geç'],
          ['Görünüm', 'kapali kılığına geç']
        ],
        test: 'Yeşil bayrağa tıkla. Karakterini ok tuşlarıyla ya da sürükleyerek sensör alanına götür, sonra uzaklaştır.',
        arkadas: [
          'Bayrağa basınca lamba sönük başladı.',
          'Karakter alana girince lamba yandı.',
          'Karakter alandan çıkınca lamba söndü.'
        ],
        ipuclari: [
          'Bu kodu Akıllı Lamba kuklasına yaz.',
          'Sensör hiç durmadan bakmalı. Kontrolü "sürekli tekrarla" bloğunun içine koy.',
          'Algılama bloğundaki menüden karakterinin adını seç. Tera\'yı seçtiysen göz simgesiyle onu göster, Teri\'yi gizle.',
          'Lamba hiç sönmüyorsa "değilse" kısmına bak. Kimse yokken lamba ne yapmalı?'
        ]
      },
      {
        kisa: '★',
        yildiz: true,
        baslik: 'Yıldızlı görev: Birini seç',
        ne: 'A) Gerçek sensörlü lambalar gibi: karakter gidince lamba hemen değil, 3 saniye sonra sönsün. B) Enerji sayacı: lamba yandıkça artan bir "yanma süresi" sayacı yap.',
        kukla: 'Akıllı Lamba',
        kuklaAdi: ['Akıllı Lamba'],
        bloklar: [
          ['Kontrol', 'A) değilse kısmına: 3 saniye bekle'],
          ['Değişkenler', 'B) Bir Değişken Oluştur: yanma süresi'],
          ['Değişkenler', 'B) yanma süresi i 1 kadar değiştir'],
          ['Kontrol', 'B) 1 saniye bekle']
        ],
        test: 'A) Karakter gidince lamba 3 saniye sonra sönüyor mu? B) Lamba yanarken sayaç artıyor, sönükken duruyor mu?',
        ipuclari: [
          'A için: "3 saniye bekle" bloğunu "kapali kılığına geç" bloğunun üstüne koy.',
          'B için: sayacı artıran bloğu "eğer ise" bölümüne koy. Yeşil bayrağa basınca sayaç 0 olsun.',
          'İkisini de bitirdin mi? Mumun ne kadar yandığını da say ve karşılaştır.'
        ]
      }
    ],
    cikisSorulari: [
      {
        tur: 'secim',
        soru: 'Sence hangi lamba enerjiyi en akıllıca kullanıyor?',
        secenekler: ['Mum', 'Düğmeli lamba', 'Akıllı lamba'],
        neden: 'Çünkü'
      },
      {
        tur: 'coklu',
        soru: 'Kodum beklediğim gibi çalışmadığında ne yaptım?',
        secenekler: [
          'Kodu çalıştırıp nerede takıldığına baktım',
          'Blokların sırasını değiştirdim',
          'Doğru kuklaya yazdım mı diye kontrol ettim',
          'İpucu açtım',
          'Kod arkadaşıma sordum',
          'Hiç hata almadım, arkadaşımın kodunu test ettim'
        ]
      }
    ],
    karsilastir: {
      menu: 'Arduino ile karşılaştır',
      baslik: 'Senin kodun ve gerçek lamba aynı kuralı kullanıyor',
      aciklama: 'Sınıftaki hareket sensörlü lambanın içindeki Arduino kodu, senin Kod Atölyesi\'nde yazdığın blokların yazıyla yazılmış hali.',
      kodBaslik: 'Arduino (gerçek lamba)',
      satirlar: [
        {blok: ['Olaylar', 'yeşil bayrağa tıklandığında'], kod: ['void setup() {', '  pinMode(2, INPUT);', '  pinMode(13, OUTPUT);', '}'], not: 'Başta bir kez çalışır. 2. uç sensör, 13. uç lamba.'},
        {blok: ['Kontrol', 'sürekli tekrarla'], kod: ['void loop() {'], not: 'Hiç durmadan tekrar eder.'},
        {blok: ['Kontrol', 'eğer <Teri e değiyor mu?> ise'], girinti: 1, kod: ['  if (digitalRead(2) == HIGH) {'], not: 'Sensör birini görüyor mu?'},
        {blok: ['Görünüm', 'acik kılığına geç'], girinti: 2, kod: ['    digitalWrite(13, HIGH);'], not: 'Lambayı yak.'},
        {blok: ['Kontrol', 'değilse'], girinti: 1, kod: ['  } else {'], not: ''},
        {blok: ['Görünüm', 'kapali kılığına geç'], girinti: 2, kod: ['    digitalWrite(13, LOW);', '  }', '}'], not: 'Lambayı söndür.'}
      ]
    }
  }
};
