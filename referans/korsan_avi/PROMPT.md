# KORSAN AVI: korsan parası etkinliği

Önce bu dosyanın tamamını ve `korsan.json`'u oku. TASARIM.md'ye yeni bölüm olarak yaz, çelişki görürsen sor. Sayılar DENEME, veri dosyasında dursun.
Kaynaklar: `korsan_avi.mp4` (hedef görünüm, gemiler gösterim için art arda gelir), `ekranlar/*.png` (hedef ekranlar, içindeki sayılar örnek), `korsan.json`.

## Temel kural: ya av ya ilerleme
- Etkinlik her zaman açıktır, oyuncu istediği an girer ve çıkar. Süre veya giriş sınırı yoktur.
- İçerideyken normal savaş durur: altın, tecrübe, materyal, sandık ve bölüm ilerlemesi KAZANILMAZ. Çıkınca bölüm kaldığı yerden sürer.
- Oyun kapalıyken korsan parası kazanılmaz. Oyun avdayken kapandıysa kapalıyken kazanç normal kuralla verilir, açılınca oyuncu normal savaştadır.
- Avdayken Yıldız Yiyen veya Kara Delik'e girilirse av biter.

## Gemiler
- Korsan gezegeninden rastgele zamanda gemi çıkar: 2-12 dakika arası, çoğunlukla 3-7. Kalan süre ekranda, ipucunda veya günlükte GÖSTERİLMEZ.
- Süre her girişte baştan çekilir. Çıkıp girmek gemiyi hızlandırmaz.
- Aynı anda tek gemi olur. Gemi ateş etmez, oyuncunun gemisi hasar almaz.
- Kaçış süresi gemi yerini alınca başlar. Dolmadan patlarsa para kazanılır, dolarsa gemi kaçar ve hiçbir şey vermez.
- Oyuncu gemi varken çıkarsa gemi kaçmış sayılır.
- **Gemilerin canı oyuncunun seviyesine göre artar:** o seviyedeki ORTALAMA ekipmanlı oyuncunun saniyelik hasarına göre hesaplanır, oyuncunun kendi hasarına göre DEĞİL. Böylece iyi ekipman daha çok gemi patlatır. Seviye, avdaki geminin seviyesidir.
- Para miktarı ve kaçış süresi seviyeyle değişmez.
- Destek gemileri ve skiller normal çalışır. Altın veya materyal bonusları korsan parasını artırmaz.

## Sahne
- Sağda gezegen, solda oyuncu. Lavlar ağır ağır parlar, bayraklar dalgalanır.
- **Uyarı:** gemiden 1,6 sn önce kurukafanın gözleri parlar, kısa bir alarm sesi çalar. Ses Ayarlar'dan kapatılabilir.
- **Çıkış:** gemi BİRDEN BELİRMEZ. Limandan sıcak beyaz bir ışık patlar, gemi ışığın içinden küçük ve ışıkla kaplı çıkar, yaklaşıp büyüdükçe üstündeki ışık silinir. Liman ışığı yavaşça söner.
- Gemi yerini alınca üstünde kırmızı can çubuğu ve altında "IŞIK HIZI" çubuğu görünür, turuncudan maviye dolar.
- **Kaçış:** sürenin yarısında gemi sırtını döner (`kacis/*` 2-7), son bölümde motoru ve kalkanı mavi parlar (7-9), süre dolunca derinliğe atlar (10-12) ve küçülerek kaybolur. "KAÇTI!" yazar. Gemi yana doğru kaçmaz.
- **Patlama:** `patlama/normal_*`. Sandıklı kareler (`patlama/sandikli_*`) YALNIZCA Amiral Gemisi içindir. Paralar saçılır, dönerek (`para/don_*`) sol üstteki sayaca uçar.
- Avdayken şeritte küçük bir "Avdan çık" düğmesi hep görünür.
- 60 kare/sn akıcı olsun. "Hareketi azalt" ayarında ışık patlaması ve ekran sarsıntısı kapanır. Hızlı yanıp sönen ışık kullanma.

## Mağaza
- Yalnızca korsan parasıyla alınır. Korsan parası altına çevrilemez, satılamaz, Hurdacı'ya verilemez. Terfide sıfırlanmaz.
- Haftalık ürünler pazartesi 09.00'da (Türkiye saati) yenilenir, alınmayan birikmez. Fiyatlar herkeste aynıdır.
- Sandıklar alınınca hemen açılır, sandık sınırına sayılmaz. Çantada yer yoksa alınamaz.
- Eşya seviyesi: oyuncunun ulaştığı en ileri bölümde düşen seviye, ama en yüksek seviyeli gemisinin takabileceğinden yüksek olamaz.
- Korsan seti parçası: var olan Korsan setinden Efsanevi parça, 10 parçadan hangisi olacağını oyuncu seçer. Silahsa oynanan geminin silahıdır.
- **Yağma Kartı:** kullanılınca 4 saat altın ve tecrübe +%50. Yalnızca normal savaşta geçerlidir ve yalnızca normal savaş sürerken azalır. Kapalıyken kazancı, Kara Delik altınını, Hurdacı fiyatını etkilemez. Üst üste kullanınca süre eklenir.
- Kalıcı ürünler bir kez alınır, güç vermez, terfide silinmez: "Korsan Avcısı" unvanı, para saçan Ganimet izi, 7 sınıf için Korsan kaplaması. Kaplamayı geminin renklerini koyu metal ve kırmızıya çevirerek yap, bana göster. Ayarlardan açılıp kapatılır.
- **Buradan gelen her eşya satılamaz işaretlidir:** Steam'e Çek'e konamaz, üstünde yazar. Birleştirmede bir tanesi bile varsa çıkan da satılamaz. Hurdacı ve etkinlik eşyalarındaki işaretin aynısını kullan.

## Ekranlar
- Alt menüye "Korsan Avı" düğmesi.
- `ekran_13_korsan_av`: AVA ÇIK'a basınca pencere kapanır, av şeritte başlar. Avdayken düğme "AVDAN ÇIK" olur.
- `ekran_14_korsan_magaza`: parası yetmeyenin düğmesi soluktur. 500 paradan pahalı ürünlerde onay sor.
- Kayıt bölümü yalnızca oyuncunun kendisine görünür, sıralama yoktur.

## Güvenlik
- Para kazancı ve haftalık stok bilgisayar saati değiştirilerek hızlandırılamaz. Gemi süresi çalışan oyun süresiyle ölçülür.
- Saatte olamayacak kadar çok para kazanımını reddet. Alışverişte para ve eşya birlikte değişir, çift tıklama iki kez almaz.

## Denge
`arac/denge` ile ölç, sonucu göster:
- Gemilerin can katsayısını `patlama_hedefi` tablosuna ±%5 yaklaşacak şekilde ayarla. Seviye 5, 25, 50, 75 ve 95'te ayrı ölç.
- Ortalama oyuncu saatte 55-70 korsan parası kazanmalı.
- Bütün zamanını avda geçiren oyuncu, normal oynayandan belirgin GERİDE kalmalı. Zamanının dörtte birini avda geçiren en fazla %10 öne geçebilir. Aşıyorsa önce haftalık stoğu azaltmayı öner.

## Teslim
- Yazılar tr ve en. Test yaz.
- Sırayla ilerle: 1) sahne ve gemi çıkışı, 2) patlama ve kaçış, 3) ekranlar, 4) mağaza ve ödüller, 5) denge. Her adımda ekran görüntüsü veya kısa video göster.
- Ben onaylamadan `yayin` dalına gönderme.
