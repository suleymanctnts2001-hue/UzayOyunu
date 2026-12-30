# 2. GALAKSİ: Organix

Önce bu dosyanın tamamını ve `galaksi2.json`'u oku. TASARIM.md'ye yeni bölüm olarak yaz, 1. galaksinin KURAL'larıyla çelişen yerde burası yalnızca 2. galaksi için geçerlidir. Başka çelişki görürsen sor. Sayılar DENEME, veri dosyasında dursun.

Kaynaklar:
- `videolar/*.mp4`: hedef görünüm. Yaratıklar gösterim için sırayla gelir.
- `ekranlar/ekran_15_galaksi2.png`, `ekran_16_organix.png`: hedef ekranlar, içindeki sayılar örnek.
- `kaynak/*.py.txt`: videoları çizen kod. Çalıştırma; hareket süreleri, kare sıraları ve konumlar için oku.

## Düzen
- 5 yaşayan gezegen, zorluk yerine 3 aşama: **Yüzey, Tüneller, Çekirdek**. Her gezegenin her aşaması 10 bölüm.
- Sıra 1. galaksideki gibidir: önce bütün gezegenlerin yüzeyi, sonra tünelleri, sonra çekirdekleri.
- **Şimdilik yalnızca Organix açıktır:** 30 bölüm + gezegen savaşı. Öteki 4 gezegen haritada karartılmış, kilitli ve "Yakında" yazılı durur, seçilemez, ilerlemeyi beklemez. Sayaç yalnızca açık gezegenleri sayar.
- 2. galaksi, Zor Boşluk Efendisi yenilince açılır. Oyuncu o anda terfi edebilir ya da 2. galaksiye geçebilir. Terfi 2. galaksinin ilerlemesini de sıfırlar.

## İlerleme kaydı (önemli)
- İleride araya yeni gezegen girecek. Bu yüzden 2. galaksinin ilerlemesini tek bir bölüm numarasıyla TUTMA. Kayıt `gezegen + aşama + geçilen bölüm` olsun. Yeni gezegen eklenince eski oyuncunun Organix ilerlemesi ve açılmış aşamaları bozulmamalı. Bunun için test yaz: Organix'i bitirmiş kayda 2. gezegeni ekle.
- Gücün sırası veriden hesaplansın: açık gezegenler ve aşamalar yukarıdaki sırayla 150'den başlayarak dizilir.
- Var olan kayıtlar aynen açılmalı. 1. galaksinin bölüm numaraları değişmez.

## Boss yok
- Bu galakside mini, orta ve ana boss YOKTUR. Her bölümün son dalgası o bölümün en kalabalık dalgasıdır.
- 5. ve 10. bölümün son dalgası boss sandığı ilerlemesini 1. galaksideki orta ve ana boss kadar doldurur. Toplam gücü de onlara yakın olsun.
- Tek büyük savaş, Çekirdek 10'dan sonra açılan **gezegen savaşıdır**.

## Yaratıklar
- Hepsi var olan 8 düşman görevini kullanır (`galaksi2.json` içindeki `gorev`). Can, saldırı ve hız oradan gelir, yeni denge kurma. Davranış ve animasyon yenidir.
- Bir görevin o aşamada yaratığı yoksa yerine o aşamadaki sürü ya da hızlı yaratık gelir, dalganın toplam gücü korunur.
- Yerdeki yaratıklar zeminde yürür, uçanlar havada durur. Diken Sürüngeni ve Asit Tükürücü dışında kimse mermi atmaz, hasar temas anında verilir. Bu ikisinin mermileri kodla çizilir (`kaynak/1b_*`). Asit Tükürücü'de var olan kırmızı nişan ışını yerine ağzında biriken ışık uyarı olur.
- Yürürken adımla birlikte 2-3 piksel yaylanırlar, kaymış gibi durmasınlar.
- Her yaratık `yaratiklar/<ad>_<hareket>_1..8.png` karelerini kullanır. Hepsi sola bakar, ayakları aynı çizgidedir.
- Zırhlı Kovan canlıyken mermiler arkasındakilere geçmez, var olan kalkancı kuralı geçerlidir.

## Zeminde büyüyenler
- Dokunaç ve Kese zeminden büyür, üstünde "BÜYÜYOR" çubuğu dolar.
- **Tam büyüyene kadar ne o saldırabilir ne biz ona:** hedef alınmaz, alan hasarı ve destek gemileri dahil hasar almaz. Boş kalan silah başka hedefe döner.
- Büyürken zemindeki kökü yerinde durur, boyu yavaşça uzar. Kareler arasında boy sıçraması olmasın.
- Aynı anda en fazla 1 dokunaç ve 1 kese. Dalgada yalnızca büyüyen şey kalırsa oyun boşta beklemesin diye büyüme 3 kat hızlanır.

## Sahneler
- Arka planlar `harita/organix_*.png`. Sol ve sağ ucu 90 piksellik geçişle birleştir (`kaynak/arka_plan_birlestirme`).
- Damarlar ve keseler nabız gibi ağır ağır parlar. Çekirdekte arkadaki kalp 1,15 sn'de bir çift atar, havada kor taneleri yükselir. Orta alan yaratıklar seçilsin diye karartılır.
- Ölümde `efektler/olum_patlamasi`, yerdekilerde ardından `yigin_1`, `yigin_2`. Vuruşta `carpma_*`, pençede `kesik_*`.

## Gezegen savaşı
- Hedef `videolar/4_gezegen_savasi.mp4`. Var olan 3 katlı can barını ve UYARI girişini kullan.
- Her can barı kırılınca gezegen hâl değiştirir (`gezegen/hal1..3.png`), can bitince `hal4` olur. Saldırılar json'daki aşamalara göre açılır. Kolları sürekli dalgalanır, göz vururken gemiyi izler.
- 5 saldırısı vardır: spor topları, dokunaç pençesi, yerden dikenler, göz ışını, yanan kayalar (yalnızca çatladıktan sonra).
- Can bitince çöker, içine çekilir ve patlar. Parçalar (`parca_*`) ve kayalar şerit boyunca savrulur. Bu, oyunun en büyük patlaması olsun.
- Yenilirse Çekirdek 9'a döner.
- İlk zaferde garanti 1 boss sandığı ve şeritte "ORGANIX YOK EDİLDİ" kutlaması. Sonra haritadan yeniden savaşılabilir, o zaman normal ana boss ödülü verir.

## Harita ekranı
- Oklarla 2. galaksiye geçilince arka plan `galaksi2_arka_plan.png`. Zorluk düğmesinin yerinde aşama menüsü durur, aynı bileşeni kullan (`asama_*.png`).
- Gezegenin görünüşü ilerlemeyi gösterir: Yüzey ve Tüneller'de `organix_saglam`, Çekirdek açılınca `organix_catlak`, savaş kazanılınca `organix_enkaz`.
- `ekran_16`: 10 bölüm düğümü ve sağ üstte ayrı "Organix savaşı" düğümü.
- Şeritte bölüm yazısı "Yüzey · Organix 7", dar yerde `Y1-7`, `T1-7`, `Ç1-7`. İngilizce: Surface, Tunnels, Core: `S`, `T`, `C`.

## Seviye ve eşya
- En yüksek gemi seviyesi 99'dan 114'e çıkar. 99'dan sonraki seviyeler can, saldırı ve Yaşam Özü verir, yetenek puanı VERMEZ.
- Yeni eşya seviyeleri 100, 105, 110. Yeni seri "Organik", 14 görseli `esyalar/` içindedir, dosya adları öteki serilerle aynıdır. Seri direnci: zehre karşı.
- Hayat ağacı kuralları değişmez.
- 99 ve 150 sayısı koda, sıralamaya, hile kontrolüne, Steam eşya tanımlarına, terfi ekranına ve denge aracına yazılmış olabilir. Hepsini bul, bana liste ver, sonra değiştir.
- Sıralamada 2. galaksi 1. galaksinin üstünde sayılır.

## Denge
`arac/denge` ile ölç, sonucu göster:
- Bölüm süreleri 1. galaksinin hedefleri içinde kalsın. Gezegen savaşı 3-4 dakika sürsün.
- Zor'u yeni bitiren ortalama oyuncu Yüzey 1'i geçebilmeli. Organix'in tamamı günde 8 saat açık oyunda 5-7 gün sürsün.
- Terfi etmek ile 2. galaksiye geçmek arasında biri belirgin kârlı çıkıyorsa bana söyle.

## Teslim
- Yazılar tr ve en. Test yaz.
- Görselleri oyundaki boylarına küçült, paket gereksiz büyümesin. Yüklenen bellek yalnızca oynanan aşamanın görsellerini tutsun.
- Sırayla ilerle: 1) kayıt ve ilerleme yapısı, 2) harita ekranları, 3) Yüzey, 4) Tüneller, 5) Çekirdek, 6) gezegen savaşı, 7) seviye, eşya ve denge. Her adımda ekran görüntüsü veya kısa video göster ve onayımı bekle.
- Ben onaylamadan `yayin` dalına gönderme.
