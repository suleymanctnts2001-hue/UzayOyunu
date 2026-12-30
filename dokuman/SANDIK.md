# Yeni sandıklar ve açılış

Örnek: `referans/sandik_acilislari.mp4` (önce normal, sonra boss; 60 kare/sn), küçük simgeler: `referans/envanter_yeni_sandik.png`.
Parçalar `gorseller/sandiklar/`: `<tur>_kapak.png`, `<tur>_govde.png`, `<tur>_kapak_isik.png` ve `<tur>_govde_isik.png` (parlayan yerlerin maskesi), `<tur>_kapali[_256|_128|_64].png`, ölçüler `yerlesim.json`. Efektler `efekt/`: beyaz ve saydam, renk oyunda verilir.

## Neden takılıyordu
Eski açılış 8 resimlik kare dizisiydi. `*_acilis_8kare.png` artık KULLANILMAZ. Yeni açılış kare dizisi DEĞİLDİR, video da oynatılmaz: parçalar canlı hareket ettirilir.
- Hareket geçen gerçek süreden hesaplanır (kare sayısından değil), ekran yenileme hızında çizilir. Hedef 60 kare/sn.
- Resimler oyun açılırken belleğe alınır, açılış sırasında dosya okunmaz. Eşya hesabı, kayıt ve Steam çağrısı animasyonu bekletmez.
- Işıklar toplamalı (additive) karışımla çizilir. Mümkünse ekran kartıyla. Bulanıklık her karede yeniden hesaplanmaz.

## Yapı
Kapalıyken kapak gövdenin üstüne oturur, `binme` piksel kadar iç içe girer, gövde önde çizilir. Çizim sırası: karartma, arka ışınlar, ışık sütunu, kapak, gövde, dikiş ışığı, şimşek, halka, kıvılcım, toz, eşya, yazı.

## Normal sandık (kapak 0,85 sn'de açılır)
| Süre | Olan |
|---|---|
| 0-0,28 | Sandık belirir, arkası kararır |
| 0,25-0,85 | Titreme artar, kristal parlar, kapağın altından nadirlik renginde ışık sızar |
| 0,85 | Hafif çökme, sonra kapak yukarı kalkar ve havada asılı kalır; kısa parlama, halka, kıvılcım |
| 0,97-1,6 | Eşya beyaz siluetten açılarak ışığın içinden yükselir |
| 1,55 | Adı, nadirliği ve seviyesi çıkar |

## Boss sandığı (kapak 1,45 sn'de açılır)
0,45, 0,80 ve 1,10'da üç ağır sarsıntı; gözler ve çatlaklar giderek yanar; 0,3'ten itibaren kırmızı şimşekler. Kapak fırlar, ekran kısa sarsılır, biri nadirlik renginde biri kırmızı iki halka. Boss sandığından ayrıca materyal çıkıyorsa eşyanın altında küçük simgelerle sırayla belirir.

## Nadirliğe göre
Bütün ışıklar çıkan eşyanın nadirlik rengindedir; oyunun mevcut nadirlik renkleri kullanılır.
- Sıradan ve Sıra dışı: arka ışın yok, ışık ve kıvılcım yarı güçte.
- Nadir: ışınlar var. Epik: örnekteki gibi.
- Efsanevi: ışık kapak açılmadan daha güçlü sızar, ikinci halka çıkar, eşya yükselirken 0,3 sn yavaşlama olur.
- Oranlar DEĞİŞMEZ, bu yalnızca görüntüdür. Eşya açılış başlamadan belirlenir ve kaydedilir; oyun yarıda kapanırsa eşya kaybolmaz, iki kez verilmez.

## Kullanım
- Animasyon bitene kadar tıklama hiçbir şey yapmaz (30.12.2026), bitince basınca kapanır. Kapanmazsa sonuç ekranda kalır, kendiliğinden kaybolmaz.
- "Tekrar aç" düğmesi varsa art arda açılışta süre yarıya iner.
- Otomatik aç bu ekranı AÇMAZ. Şeritteki sandık simgesinde küçük ışık ve mevcut bildirim yeter. Oyuncunun işini bölmez.
- Ayarlarda sarsıntı kapalıysa titreme ve ekran sarsıntısı olmaz; hareketi azalt açıksa beyaz parlama da olmaz. Parlama saniyede 3'ü geçmez, şimşekler tam ekran parlatmaz.
- Envanter altındaki iki düğme, savaş şeridi ve bütün eski sandık simgeleri yeni resimlerle değişir. 64 pikselden küçük yerde `_64` kullanılır.
- Sesler: mevcut sandık sesleri yeni sürelere hizalanır (açılış 0,85 ve 1,45 sn).

> Güncelleme: küçük simgelerde `_64` yerine `normal_kucuk_*` ve `boss_kucuk_*` kullanılır (`dokuman/TAMIR.md`).
