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
