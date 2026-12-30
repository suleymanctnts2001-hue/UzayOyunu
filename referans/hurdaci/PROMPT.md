# HURDACI MARKETİ

Önce bu dosyanın tamamını ve `market.json`'u oku. TASARIM.md'ye yeni bölüm olarak yaz, çelişki görürsen sor. Sayılar DENEME, veri dosyasında dursun.
Hedef görünüm: `ekranlar/ekran_12_hurdaci.png` (içindeki sayılar örnek).

Amaç: oyuncunun biriken altınına harcama yeri açmak. Hurdacı oyuncuya EŞYA ve MATERYAL satar, oyuncu ona YALNIZCA MATERYAL satabilir. Market yalnızca altınla ve yalnızca oyuncu ile hurdacı arasında çalışır. **Oyuncudan oyuncuya satış YOKTUR**, bunun için hiçbir altyapı kurma.

## Eşya satın alma
- Her hafta 4 eşya, her birinden 1 tane: 1 Nadir, 2 Epik, 4. yer %80 Epik, %20 Efsanevi. Sıradan, Sıra dışı, Kadim ve Kozmik çıkmaz.
- Seviye: oyuncunun ulaştığı en ileri bölümde düşen eşya seviyesi, ama en yüksek seviyeli gemisinin takabileceğinden yüksek olamaz.
- 4 eşya farklı parçadır. En fazla 1'i silahtır ve oyuncunun en yüksek seviyeli gemisinin silahıdır. Sahip olunmayan DLC sınıfının silahı çıkmaz.
- Eşyalar oyuncuya özeldir, hafta başında belirlenip kaydedilir. Ekranı kapatıp açmak değiştirmez, yenileme düğmesi yoktur.
- Karta basınca eşya kartı açılır: özellikler ve takılı eşyayla karşılaştırma. Satın alma kart üstündeki düğmeyledir, Epik ve Efsanevi'de onay sorulur. Çantada yer yoksa alınamaz ve "Çantada yer aç" yazar.
- **Hurdacıdan alınan eşya satılamaz işaretlidir:** Steam'e Çek'e konamaz, üstünde yazar. Birleştirmede bir tanesi bile varsa çıkan eşya da satılamaz. İşaret terfi, özel depo ve kayıt geri yükleme sonrasında da kalır. Etkinlik eşyalarında aynı işaret varsa onu kullan. Sebep: altın Steam'de paraya çevrilebilir hâle gelmesin.
- Parçalanabilir ve birleştirilebilir. Parçalama altını hiçbir durumda alış fiyatını geçemez, test et.

## Materyal satın alma
- 5 materyal, ürün başına haftalık stok. Pazartesi 09.00'da (Türkiye saati) stok, fiyat ve fırsat yenilenir. Alınmayan stok birikmez.
- Her düğme bir paket alır (örneğin 100 Dişli). Bir haftalık stok bitince "Tükendi" ve "Haftaya yenilenir" yazar. Altın yetmiyorsa düğme soluk olur.
- Haftanın fırsatı: eşya veya materyallerden rastgele 1 ürün %30 indirimli, altın çerçeve ve "-%30" etiketiyle. Aynı ürün iki hafta üst üste fırsat olmaz.
- **Fiyatlar oyuncuya göre artar** (eşya ve materyal): oyuncu güçlendikçe altın kazancı da fiyat da birlikte büyür. Fiyat, hafta başında oyuncunun en yüksek seviyeli gemisine göre hesaplanır ve hafta boyunca DEĞİŞMEZ. Hafta içinde seviye atlamak veya terfi etmek fiyatı ve stoğu değiştirmez.
- Yeni oyuncuda ilk hesap marketi ilk açtığında yapılır.

## Hurdacıya satış
- Yalnızca materyal satılır: Dişli, Mavi Kristal, Mor Kristal, Veri Kartı. Eşya, sandık ve Yaşam Özü satılamaz, seçim listesinde hiç görünmez.
- Bir satış bir yuvadır ve en fazla `yuva_adedi` kadar tek tür materyal alır, daha azı da konabilir. Aynı tür iki yuvada satılabilir.
- Günlük satış hakkı: DLC'siz 2, Pazar DLC ile 5. Her gün 09.00'da yenilenir, birikmez.
- Hurdacı, o materyalin indirimsiz alış fiyatının %20'sini öder. Vergi bundan düşülür: DLC'siz %5, Pazar DLC ile %3. Kuruş çıkarsa aşağı yuvarla.
- Satış fiyatında, haftanın seviyesi ile oyuncunun o anki en yüksek gemi seviyesinden DÜŞÜK olan kullanılır. Böylece terfiden sonra eski yüksek fiyattan satılamaz.
- Boş yuvaya basınca satılabilir materyaller açılır, seçilen yuvanın sağında tutar, vergi ve alacağı altın görünür. SAT'a basınca hemen satılır, geri alınamaz. Veri Kartı satarken ayrıca onay sor.
- Satıştan gelen altın hiçbir altın bonusuyla artmaz.

## Pazar DLC
- Sahiplik öteki DLC'ler gibi `src/pencere/dlc.ts`'den sorulur, Steam bağlanana kadar Ayarlar'daki geliştirme anahtarıyla açılır.
- Ekranda 5 yuva vardır. DLC yoksa 3, 4 ve 5. yuva kilitli ve "DLC" yazılı görünür, basınca Steam sayfası açılır. Baskıcı reklam, geri sayım veya açılır pencere yok.
- DLC yalnızca satışı etkiler: 3 ek hak ve düşük vergi. DLC sahibi olmak tezgâhtaki eşyaları, materyalleri, stoğu ve fiyatları değiştirmez.

## Ekran
- Alt menüye "Hurdacı" düğmesi. Haftalık tezgâh yenilenince oyuncu ekranı açana kadar küçük nokta görünür.
- Sol panel üç katmandır, sırayla: `hurdaci_dukkan` (arka plan), `hurdaci_adam`, `hurdaci_tezgah` (önde). Böylece adam tezgâhın arkasında durur. Ölçüler `market.json` `panel` bölümünde.
- Adam hafifçe nefes alır gibi hareket eder, lambalar yavaşça parlar, hızlı yanıp sönme yok. "Hareketi azalt" ayarına uy.
- Hurdacının 6 kısa sözü olsun, ekran açılınca biri görünsün: selam, fırsat haftası, satın alma sonrası, satış sonrası, tezgâh bitince, altın yetmeyince.
- Terfi materyalleri sildiği için, terfi onay ekranına "Hurdacıdan aldığın eşya ve materyaller de silinir" satırını ekle.

## Güvenlik
- Haftalık stok ve günlük satış hakkı bilgisayar saati ileri veya geri alınarak yenilenemez. Zamanı sunucudan al. İnternet yoksa son bilinen hafta ve gün geçerli kalır, yenilenme bağlantı gelince olur.
- Alış ve satış tek işlemdir: altın ve materyal birlikte değişir, oyun ortada kapansa bile biri eksik kalmaz. Hızlı çift tıklama iki kez almaz.
- Satış fiyatı hiçbir durumda (indirim dahil) alış fiyatını geçemez, bunun testi olsun.

## Denge
`arac/denge` ile ölç, sonucu göster: marketi tamamen alan, hiç kullanmayan ve yalnızca satan oyuncunun ilerlemesi. Market ilk terfi süresini %10'dan fazla kısaltmamalı. Kısaltıyorsa fiyatı değil önce stoğu azaltmayı öner.

## Teslim
- Yazılar tr ve en. Test yaz.
- Sırayla ilerle: 1) ekran, 2) eşya ve materyal satın alma, haftalık yenilenme, 3) satış ve DLC, 4) denge. Her adımda ekran görüntüsü göster.
- Ben onaylamadan `yayin` dalına gönderme.
