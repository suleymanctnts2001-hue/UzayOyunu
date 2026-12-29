# STARBELT açılış ekranı

Örnek: `referans/starbelt_acilis.mp4` ve `referans/acilis_ornek.png`. Parçalar `gorseller/acilis/`, ölçü ve süreler `yerlesim.json` (1416x796 tuvale göre). Logo `gorseller/logo/`, gemiler `gorseller/gemiler/*_yan.png`.

VİDEO OYNATILMAZ. Mp4 yalnızca örnektir, ekran parçalardan canlı çizilir, çünkü bar gerçek yüklemeyi gösterir.

## Akış
1. Karanlıktan açılır. Arka plan çok yavaş büyür, küçük yıldız tozu ve `asteroit_1/2.png` farklı hız ve dönüşle sola kayar.
2. Avcı, Bombacı ve Muhafız soldan sağa geçer, arkalarında mavi iz bırakır. Logo Avcı'nın arkasında soldan sağa belirir.
3. Logodaki yıldız parlar, sonra hafif nabız gibi atar. Logonun üstünden bir kez ışık geçer.
4. Bar alttan gelir. `enerji.png` sağa doğru kesintisiz kayar, `bar_ici_maske.png` ile çerçevenin içine kırpılır. Dolum ucunda parlama vardır. Çerçeve en üste çizilir.
5. Yazılar: %0 "Motorlar ısınıyor...", %30 "Filo hazırlanıyor...", %62 "Yıldız kuşağı taranıyor...", %93 "Hazır!". Dil sistemi varsa oradan gelir.
6. %100 olunca yıldızdan ışık ve halka yayılır, ekran kapanır, oyun açılır.

## Kurallar
- Yüzde gerçek yükleme adımlarından gelir. Dolum yumuşak ilerler, geri gitmez. Yükleme hızlı biterse animasyon tamamlansın diye en az 3,4 saniye bekler.
- Yükleme uzarsa bar bekler, arka plan, enerji ve yıldız hareket etmeye devam eder. Yükleme ayrı yürür, animasyon takılmaz.
- Basınca veya Esc ile geçilir: yükleme bittiyse hemen, bitmediyse biter bitmez.
- Oyun Windows açılışında kendiliğinden başladıysa ekran HİÇ gösterilmez, oyun sessizce şeritte açılır.
- Pencere kenarlıksız, ekranın ortasında, 944x531 (ekran ölçeğine göre büyür). Başka pencerenin önüne zorla geçmez, yazı yazarken odağı çalmaz.
- Ayarlar'a "Açılış animasyonu" anahtarı eklenir, varsayılan açık. Kapalıyken yalnızca logo ve bar kısa süre görünür. Hareketi azalt veya sarsıntı kapalı ayarı varsa patlama yerine yumuşak kararma olur.
- Yüklemede hata olursa ekran donup kalmaz, hata yazar ve "Yeniden dene" ile "Kapat" çıkar.
- Eski açılış ekranı kaldırılır.
