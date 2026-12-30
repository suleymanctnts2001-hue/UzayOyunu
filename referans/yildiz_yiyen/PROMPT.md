# YILDIZ YİYEN: haftalık dünya bossu

Önce bu dosyanın tamamını ve `iskelet.json`'u oku. TASARIM.md'ye yeni bölüm olarak yaz, çelişki görürsen sor. Sayılar DENEME, veri dosyasında dursun.
Önceki Yıldız Yiyen paketlerini ve promptlarını yok say, yalnızca bunu kullan.
Kaynaklar: `iskelet.json` (yerler, süreler), `titan_skiller.mp4` (hedef görünüm), `ekranlar/*.png` (hedef ekranlar, içindeki ad ve sayılar örnek).

## Zaman
- Pazartesi 09.00'da başlar, sonraki pazartesi 08.00'de biter (Türkiye saati). Oyuncunun bilgisayar saatine güvenme.
- Günde 3 saldırı, 09.00'da yenilenir, haklar birikmez. Haftada en çok 21.

## Savaş
- Saldırı 90 saniye ve otomatik. Gemi ölürse o ana kadarki hasar sayılır.
- Ortak can yok. Her oyuncunun bossunun canı ayrıdır ve hafta boyunca saklanır.
- Can sabit ve çok yüksek: ilk haftalarda kimse kesemesin, oyuncular güçlendikçe mümkün olsun. Önce `arac/denge` ile ölç, sonucu göster.
- Boss ölürse aynı canla yeniden gelir, hasar sayılmaya devam eder.
- Mevcut ×3 / ×2 / ×1 can barı ve NORMAL / ÖZEL / RAGE düzeni kullanılır.
- Can barı: kırmızı bossun canı, sarı saldırının kalan süresi.

## Sahne ve animasyon
- Titan beklerken bize dönük parçalı iskelettir. Skil atarken `yan_pozlar`'a geçer, bitince geri döner.
- `diziler_sn`, `gecis`, `cikis`, `suzulme`, `sahne_sirasi`, `vurus_efektleri` bölümlerini uygula. 60 kare/sn akıcı olsun.
- Titan zeminin ÖNÜNDE çizilir ve havada süzülür, zemin hiçbir yerini kapatmaz, altında gölgesi vardır.
- Göğüs yıldızı yavaş parlar, hızlı yanıp sönmez.
- Hasar ve vuruş efekti, skil gemiye değdiği anda işler.
- Gezegen haftanın gününe göre 4 aşamada yenir.
- Şerit videodan daha basık: gezegen, titan ve can barı birbirini kapatmasın.
- "Hareketi azalt" ayarına uy.

## Ekranlar
- Alt menüye "Dünya Bossu" düğmesi, kırmızı sayı = bugünkü kalan hak.
- SALDIR'a basınca pencere kapanır, savaş şeritte başlar. Bitince sonuç kartı: hasar, yeni sıra, kalan hak. Normal oyun kaldığı yerden sürer.
- Hak yoksa: "Yarın 09.00'da yenilenir". Pazartesi 08.00-09.00: "Yeni boss 09.00'da geliyor". İnternet yoksa: "Bağlantı yok".
- Oyun saldırı ortasında kapanırsa o ana kadarki hasar sayılır, hak geri verilmez.
- Pencerede 3 sekme: Saldırı (ekran_1), Sıralama (ekran_2), Ödüller (ekran_9). Ödüllerde oyuncunun o anki basamağı vurgulanır.

## Sıralama
- Haftalık toplam hasar. İlk 100 ve oyuncunun kendi sırası görünür. 60 saniyede bir yenilenir, kendi hasarı hemen görünür.
- Botlar ve admin hesapları girmez.

## Ödüller
| Sıra | Ödül |
|---|---|
| 1 | "Yıldız Kıran" unvanı, altın gemi izi, 5 boss sandığı |
| 2 | "Titan Avcısı" unvanı, gümüş gemi izi, 4 boss sandığı |
| 3 | "Gezegen Muhafızı" unvanı, bronz gemi izi, 3 boss sandığı |
| 4-10 | 2 boss sandığı, 3 Veri Kartı |
| 11-30 | 1 boss sandığı, 2 Veri Kartı |
| 31-50 | 3 normal sandık, 1 Veri Kartı |
| 51-100 | 2 normal sandık |
| 101 ve sonrası, en az 5 saldırı | 1 normal sandık |
| Bossunu en az 1 kez kesen ve 10'dan fazla saldırı yapan | Kalıcı titan rozeti ve 1 boss sandığı (sıralama ödülüne ek) |

- Herkes yalnızca en yüksek sıralama basamağını alır.
- Unvan ve gemi izi 1 hafta sürer, sonra yeni kazananlara geçer. Yalnızca görünüştür, güç vermez. Unvan adın yanında, gemi izi şeritte ve sıralamada geminin arkasında görünür.
- Titan rozeti kalıcıdır ve bir kez alınır. Bossu sonraki haftalarda yeniden kesen yalnızca sandığı alır.
- Ödüller pazartesi 08.00'de dağıtılır. Oyuncu girince ödül kartı çıkar: sırası, kazandıkları, "Al" düğmesi. Oyun kapalıysa sonraki açılışta çıkar.
- Sandık sınırı (10 normal, 5 boss) yüzünden ödül kaybolmaz: "Al" denmemiş ödüller sınıra sayılmadan bekler, yer açıldıkça alınır.
- Aynı ödül iki kez verilemez.
- Etkinlikten gelen sandıktan çıkan eşya satılamaz, Steam'e Çek'e konamaz, üstünde yazar. Birleştirmede bir tanesi bile varsa çıkan eşya da satılamaz. Bu işaret terfi, özel depo ve kayıt geri yükleme sonrasında da kalır.

## Güvenlik
- Olamayacak kadar yüksek hasarı ve günde 3'ten fazla saldırıyı sunucu reddeder.
- Sunucuya ulaşılamazsa yalnızca etkinlik kapalı görünür, oyun sürer.

## Teslim
- Yazılar tr ve en. Test yaz.
- Sırayla ilerle: 1) sahne ve bekleme, 2) skiller, 3) ekranlar, 4) sunucu ve sıralama, 5) ödüller. Her adımda ekran görüntüsü veya kısa video göster.
- Ben onaylamadan `yayin` dalına gönderme.
