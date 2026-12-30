# 2. Galaksi: Organix

Kaynak `referans/organix/PROMPT.md` ve `galaksi2.json`. Yalnızca 2. galaksi için geçerlidir.

## 99 (en yüksek seviye) ve 150 (bölüm sayısı) nerede geçiyor

| Yer | Bugün | Ne olacak |
|---|---|---|
| `src/veri/ekonomi.json` `enYuksekSeviye` | 99 | 114 |
| `src/mantik/ekonomi.ts` seviye eşikleri | 99'da durur | 114'e uzar, 1-99 arası aynı kalır |
| Yetenek puanı (`yetenek.ts`) | seviye başına 1 | 99'dan sonra verilmez |
| `src/mantik/bolum.ts` `BOLUM_SAYISI` | 150 | 1. galaksinin sayısı olarak kalır, 2. galaksi ayrı hesaplanır |
| `src/mantik/kayit.ts` bölüm sınırı | en çok 149 | aynı kalır, yanına `gezegen + aşama + geçilen bölüm` kaydı gelir |
| `src/mantik/oyun.ts` bölüm geçişi ve ilk Zor zaferi | 149'da durur | 2. galaksiye geçiş açılır |
| `src/mantik/reset.ts`, terfi ekranı `envanter/reset.ts` | 150 bölüm biter | terfi şartı aynı, 2. galaksi de sıfırlanır |
| `src/mantik/siralama.ts` skor denetimi | seviye ≤ 99, bölüm ≤ 150 | 114 ve 2. galaksinin sırası |
| `envanter/siralama.ts`, `filoEkrani.ts` bölüm adı | 150'den sonrası "Zor · Boşluk 10" görünür | "Yüzey · Organix 7" |
| `src/mantik/ornekSiralama.ts` | 99 ve 150 | 114 ve yeni sıra |
| `src/mantik/admin.ts`, `envanter/admin.ts` | 99 ve 150 | 114, 2. galaksi düğmeleri |
| `src/veri/ilerleme.json` eşya seviyeleri | 95'te biter | 100, 105, 110 |
| `src/mantik/esyaSeviyesi.ts` `seviyeYolu` | 95 seviye tam yol sayılır | 95'ten sonra aynı eğimle sürer |
| `src/mantik/uretim.ts` seviye grupları | 90-95'te biter | 100-105 ve 110 |
| `src/veri/esyalar.json` seriler, `src/cizim/esyaAdi.ts` klasörleri | 5 seri | 6. seri Organik |
| `src/veri/gelisimProfili.json` | 99. seviye = 150. bölüm | 114'e uzar (düşman gücünü bu tablo belirler) |
| `src/veri/steamEsya.json`, `arac/steamEsya.ts` | seviye 95'e kadar | yeni seviyelerin eşya tanımları |
| `src/veri/korsan.json` hasar tablosu | 99'da biter | 114'e kadar ölçülür |
| `arac/denge.ts`, `arac/hasarOlc.ts` | 99 ve 150 | yeni bölümler ve seviyeler |
| Testler | 99 ve 150 | yeni sınırlar |

Sunucuda (`sunucu/`) 99 ya da 150 sınırı yoktur. Destek gemilerinin en yüksek seviyesi de 99'dur, PROMPT ondan söz etmediği için 99 kalır.

## 5 gezegene göre kurulum (KURAL, kullanıcı kararı 30.12.2026)

Buz, Mantar, Lav ve Hiçlik henüz hazır değil ama yapı onlar gelecekmiş gibi kurulur:

- Gezegenler veri dosyasındaki bir listedir. Yeni gezegen eklemek yaratıklarını, sahnelerini, savaşını ve metinlerini ekleyip `acik: true` yapmaktır, oyunun akışını yazan kod değişmez.
- Sıra ve düşman gücü açık gezegenlerden hesaplanır: önce hepsinin Yüzey'i, sonra Tüneller'i, sonra Çekirdek'i. Kod hiçbir yerde "30 bölüm" ya da "Organix sonuncudur" demez.
- Kayıt `gezegen + aşama + geçilen bölüm` tutar. Yeni gezegen araya girince eski ilerleme, açılmış aşamalar ve kazanılmış gezegen savaşları kalır.
- En yüksek gemi seviyesi açık gezegenlerden hesaplanır: Organix ile 114, sonraki her gezegen 9 ekler, beşi birden 150.
- Her gezegenin kendi eşya serisi, direnci, sahneleri ve gezegen savaşı olabilir. Bunlar gezegenin kaydından okunur.
- Bellekte yalnızca oynanan gezegenin oynanan aşaması durur, gezegen sayısı oyunu ağırlaştırmaz.
- Sıralama 2. galaksinin yerini gezegen eklenince bozulmayacak biçimde tutar.
- Kapalı gezegen haritada karartılmış, kilitli ve "Yakında" yazılıdır, ilerleme onu beklemez.
- Testler deneme verisiyle 2 ve 5 açık gezegeni de dener.

### Seviye ve terfi (kullanıcı kararı 30.12.2026)
- Öteki 4 gezegenin eşyaları henüz hazır değil, kullanıcı sonra verecek. Seviye eğrisi, eşya seviyeleri ve güç hesabı şimdiden 5 gezegene (seviye 150'ye) göre kurulur, yalnızca açık gezegenlerin payı kullanılır.
- Terfi şimdilik KAPALI (kullanıcı kararı 30.12.2026, `ekonomi.json` `terfiAcik`). Zor Boşluk Efendisi'nden sonraki tek yol 2. galaksidir. Terfi, yeni gezegenler ve seviyeler geldikten sonra yeniden ele alınır. O gün 2. galaksiye geçen oyuncunun daha hızlı terfi etmesi isteniyor.

## Adımlar

1. Kayıt ve ilerleme yapısı: BİTTİ (30.12.2026). `src/veri/galaksi2.json`, `src/mantik/galaksi2.ts`, `test/galaksi2.test.ts`.
   - `galaksi2.json` içindeki `acik: false` olduğu sürece 2. galaksi oyunda hiç görünmez. Hepsi bitince `true` olur.
   - Bölüm numaraları oyun açıkken 150'den sürer, diske `gezegen + aşama + bölüm` yazılır (`kayitMetni`). Gezegen savaşı son aşamanın 11. yeridir.
   - Aşama bitince sırada bitmemiş olana geçilir, bitmiş aşamalar yeniden dolaşılmaz.
   - Sıralama puanı 1. galakside 1-150, 2. galakside 200 + aşama × 100 + gezegen × 20 + bölümdür.
   - Yaratıklar gelene kadar düşman ve sahne Zor Boşluk'unkidir, düşen eşya seviye 95'tir.
2. Harita ekranları: YAPILDI, onay bekliyor (30.12.2026). `src/cizim/envanter/galaksi2Haritasi.ts`, görseller `gorseller/galaksi2/`.
   - Galaksi: solda üç aşama satırı, ortada sayaç, 5 gezegen, sağda bilgi paneli. Zor Boşluk Efendisi yenilmeden aşamalar ve giriş kilitlidir.
   - Gezegen: 10 bölüm, son aşamada ayrıca gezegen savaşı. "Bu bölümde kal" anahtarı sağ üstte kaldı, örnek resimde yoktu.
   - Bu ekranlarda alt çubuk (altın, sandıklar) görünmez.
   - Yaratık listesi hazırdır ama şeritte henüz Zor Boşluk düşmanları vardır. Kazançlar ve eşya seviyesi 7. adımda yerini bulur.
   - Kullanıcı isteğiyle önizleme olarak yayında (`onizleme: true`): harita ve üç aşama ekranı gezilir, savaş "Yakında"dır. `acik: true` olunca önizleme kendiliğinden biter.
3-5. Yüzey, Tüneller, Çekirdek: YAPILDI (30.12.2026). Mantık `src/mantik/organik.ts`, sayılar `src/veri/organik.json`, çizim `src/cizim/organikSahne.ts`, kareler `gorseller/galaksi2/organix/kare/`.
   - Şeridin alt paneli zemini örttüğü için sahne ve yaratıklar örnek videodan %14 küçüktür, zemin panelin hemen üstündedir.
   - Bölüm etkisi zehirdir: Organik seri zehre dirençlidir.
   - Son dalga en kalabalık dalgadır. 5. bölümün son dalgası orta boss, 10.'nunki ana boss gücünde ve ödülündedir.
6. Gezegen savaşı: YAPILDI (30.12.2026). Kurallar `src/mantik/gezegenSavasi.ts`, sayılar `src/veri/gezegenSavasi.json`, çizim `src/cizim/gezegenCizimi.ts`, görseller `gorseller/galaksi2/organix/savas/`.
   - Saldırılar sırayla gelir, gezegen ayrıca lazer atmaz. Spor topu ve yer dikenleri kodla çizilir (pakette görselleri yoktu).
   - Çökerken gemi hasar almaz. Patlamadan sonra 7,5 saniye parçalar izlenir.
   - İlk zaferin kesin boss sandığı etkinlik sandıkları gibidir: içinden çıkan Steam'de satılamaz.
7. Seviye, eşya ve denge: YAPILDI (30.12.2026).
   - En yüksek seviye `EN_YUKSEK_SEVIYE` (`gelisimProfili.ts`) açık gezegenlerden hesaplanır. Yetenek puanı 99'da durur.
   - 99'dan sonraki seviyeler uzundur, ama 2. galaksi 4 kat tecrübe verir (`ekonomi.json` `sonrakiSaat`, `galaksi2Kati`): asıl hız Organix'tedir.
   - Eşya seviyeleri ve seri `galaksi2.json`da gezegenin kaydındadır. Steam numarası seviyenin sırasından gelir, yeni gezegenin seviyeleri öncekilerden büyük olmalıdır.
   - Düşman 2. galakside bölüm başına 1. galaksinin %60'ı kadar güçlenir (`gucEgimi`), çünkü seviye ve eşya da daha yavaş artar. Kara Delik bundan etkilenmez.
   - Ölçüm (`GEMI` ve `ORGANIX`, `arac/denge.ts`, 3 oyuncu): bölümler 45-105 saniye, Zor 33-41. günde 102-105. seviyede bitti, Organix 5,4 / 6,6 / 7,4 gün sürdü, bitişte seviye 112-114, gezegen savaşı yaklaşık 4 dakika. Duvarlar aşamaların 10. bölümleridir.
   - Terfi kapalı olduğu için terfi ile karşılaştırma yapılmadı.
