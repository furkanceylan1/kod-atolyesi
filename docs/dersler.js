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
  }
};
