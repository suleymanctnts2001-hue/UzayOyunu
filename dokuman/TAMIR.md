# Destek gemisi vurulunca: tamir

Örnek: `referans/destek_tamir.mp4` (18 saniye, videoda kısaltılmıştır), `destek_tamir_serit.png`, `destek_tamir_yakin.png`.
YALNIZCA GÖRÜNÜŞ değişir. Bekleme süresi, dönüş canı ve savaş kuralları oyundaki hâliyle kalır.

1. **Vurulma (0,5 sn):** turuncu patlama, halka, kıvılcım. Gemi kaybolmaz, yerinde kararmış enkaz olarak kalır ve hafif duman çıkarır. Can barı gizlenir.
2. **Tamir (bekleme süresi boyunca):** iki `tamir_drone.png` geminin üstünde ve altında çalışır, mavi ışınla kaynak yapar, kıvılcım çıkar. Gemi SOLDAN SAĞA yeniden renklenir. Renklenen kısım = geçen süre / toplam süre. Sınırda ince mavi çizgi vardır.
3. **Etiket:** geminin altında mavi çerçeveli küçük kutu, "Tamir" ve "9 sn", altında dolan ince çizgi. Tek başına "18s" yazısı kalkar.
4. **Dönüş (0,7 sn):** mavi halka ve parlama, "GERİ DÖNDÜ" yazısı, can barı dolarak gelir, dronlar uzaklaşır.

- Enkaz ayrı resim değildir: gemi resmi griye yakın koyu maviye çekilir (kod veya açılışta bir kez üretilip bellekte tutulur). Beş destek gemisinin hepsinde ve ileride eklenenlerde çalışır.
- Tamirdeki gemi hedef alınmaz, saldırmaz, destek etkisi vermez (şimdiki kural neyse o). Dronlar yalnızca süstür.
- Süreyi kısaltan bonus varsa dolum gerçek kalan süreye göre hızlanır.
- İki destek aynı anda tamirdeyse ikisi de ayrı gösterilir, etiketler üst üste binmez ve can barı alanına taşmaz.
- Savaş biter, bölüm değişir veya oyuncu gemisi yenilirse tamir görüntüsü temizlenir, dron ekranda kalmaz.
- Üstüne gelince: "Şifacı tamir ediliyor, 9 sn sonra dönecek."
- Efektler hafif tutulur: gemi başına en fazla 7 duman, 2 kıvılcım.

## Küçük sandık simgeleri (düzeltme)
Şerit gibi 40 pikselden küçük yerlerde `gorseller/sandiklar/normal_kucuk_*.png` ve `boss_kucuk_*.png` kullanılır (28, 40, 64). Büyük resimler küçülünce ikisi birbirine benziyordu; bunlar daha parlak ve boss kırmızıdır. SANDIK.md'deki `_64` kuralının yerine geçer. Büyük açılış resimleri aynı kalır.
