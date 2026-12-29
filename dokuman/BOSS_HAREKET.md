# Boss hareketleri

Örnekler: `referans/boss_bekleme_15.mp4` (15 boss, bekleme), `referans/boss_savas_ornegi.mp4` (savaşta saldırı, vurulma, faz geçişi).
Veri: `gorseller/bosslar/hareket.json`. Parlayan yerler: `gorseller/bosslar/<sektör>/<boss>_isik.png` (beyaz = parlar). Boss resimleri DEĞİŞMEZ.
Hesabın çalışan örneği `referans/ornek_hesap.py`; oyuna eklenmez, yalnızca formüller için okunur.

## Bekleme hareketi
Tek resim, bölge bölge esnetilir. Her hareketin ağırlığı `w = exp(-0.75 * (((u-mx)/rx)^2 + ((v-my)/ry)^2))`; bütün hareketlerin kaydırması toplanır.
- `don`: bölge `p` noktası çevresinde `a*sin` kadar döner (çene, kol, kanat, kuyruk).
- `nefes`: bölge merkezinden büyür ve küçülür (göğüs, göz, yumurta kesesi).
- `dalga`: ilerleyen dalga (bayrak, dokunaç, yılan gövdesi, pelerin).
- Bütün frekanslar 6 saniyelik döngünün tam katıdır, başa dönüşte sıçrama olmaz.
- Ayrıca bütün boss hafifçe yükselip alçalır (genişliğin %1,2'si) ve 0,9 derece yatar. `agir` olanlarda üçte biri kadar.
- Işık maskesi toplamalı renkle yavaşça parlar. Demirdiş'in testerelerinde dönen parıltı vardır.
- Parçacıklar, boss başına en fazla 12: kıvılcım (Hurda), kar (Buzul), spor (Kovan), kor (Güneş), içe çekilen ışık (Boşluk).

## Tepkiler
| An | Hareket |
|---|---|
| Saldırı | 0,45 sn geri çekilir, 0,15 sn öne atılır, 0,6 sn'de yerine döner. Çene, kol, kanat açılır. Mevcut 45 skill efekti tam atılma anında çıkar, hasar zamanı değişmez |
| Vurulma | 0,08 sn hafif beyazlama, 7 piksel geri itilme. Üst üste vuruşlarda birikmez, tavanı 10 piksel |
| Faz geçişi | Kükrer: her yeri açılır, %7 büyür, 1,3 sn sarsılır, faz renginde halka yayılır |
| ÖZEL (×2) | Çevresinde turuncu hale, parçacık 1,6 kat |
| RAGE (×1) | Kırmızı hale, bekleme hareketi 1,7 kat hızlı ve %35 daha geniş, parçacık 2,4 kat |
| Ölüm | Mevcut ölüm efekti kalır, öncesinde 0,6 sn titreme eklenir |

## Uygulama
- Tercih: ekran kartında 32x20 ızgara (mesh) veya shader. İşlemciyle her karede piksel piksel hesaplanmaz.
- Ekran kartı yolu yoksa: boss savaşı yüklenirken 6 saniyelik bekleme döngüsü ekrandaki boyda 30 kare/sn olarak bir kez belleğe çizilir, yalnızca o anki boss tutulur, savaş bitince silinir.
- Hız geçen süreden hesaplanır. Hız değişince (RAGE) hareket sıçramaz, faz sürekli ilerletilir.
- Kenarlarda kesilme olmasın diye resmin çevresine genişliğin %10'u kadar boşluk bırakılır.
- Vuruş alanı ve denge değişmez. Boss barının ve boss adının üstüne taşmaz.
- Şerit gizliyken veya tam ekran oyun varken hareket durur. Hareketi azalt açıksa yalnızca yükselip alçalma ve ışık kalır, sarsıntı olmaz.
