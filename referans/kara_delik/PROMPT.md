# KARA DELİK GEÇİDİ: hafta sonu etkinliği

Önce bu dosyanın tamamını ve `dalgalar.json`'u oku. TASARIM.md'ye yeni bölüm olarak yaz, çelişki görürsen sor. Sayılar DENEME, veri dosyasında dursun.
Kaynaklar: `dalgalar.json` (karışım, yerler, süreler, ödül), `kara_delik_savas.mp4` (hedef görünüm; 10, 18, 30, 45, 50 ve 58. dalgalar art arda gösterilir), `ekranlar/*.png` (hedef ekranlar, içindeki ad ve sayılar örnek).

## Zaman
- Cumartesi 09.00'da açılır, pazartesi 08.00'de kapanır (Türkiye saati). Oyuncunun bilgisayar saatine güvenme.
- Günde 2 giriş, 09.00'da yenilenir, haklar birikmez. Pazartesi 08.00'e kadar pazar günü sayılır.

## Nasıl oynanır
- Oyuncu önce 3 güçten birini seçer, güç yalnızca o girişte geçerlidir. 3 güç, 6 güçlük listeden rastgele gelir ve o gün değişmez.
- Savaş şeritte ve otomatiktir. Dalga temizlenince hemen sonraki başlar. Normal oyun durur, bitince kaldığı yerden sürer.
- Gemi ölünce, 8 dakika dolunca ya da 60. dalga bitince giriş biter. Yarım kalan dalga sayılmaz.
- Toplam 60 dalga vardır. Zorluk herkese aynıdır, gemiye göre ayarlanmaz.
- Başlangıç dalgası: son terfiden beri ulaşılan en iyi dalganın 10 gerisi, en az 1. Atlanan dalgaların altını da verilir, ama en az 1 dalga temizlenmişse.
- Her hafta sonu 4 kuraldan biri sırayla geçerlidir (`haftanin_kurali`), herkeste aynıdır.
- Oyun giriş ortasında kapanırsa o ana kadarki dalgalar sayılır, hak geri verilmez.

## Kara delikler
- Küçük kara delik açılır, içinden TEK düşman çıkar, düşman tamamen çıkınca delik kapanır. Sonra başka bir yerde yenisi açılır, akış durmaz.
- Düşman deliğin ortasından çıkıyormuş gibi görünür: deliğin gerisinde kalan kısmı çizilmez.
- Aynı anda en fazla açık delik ve düşman sayısı `dusman_karisimi_yuzde` içindedir. Sınır doluysa sıradaki bekler.
- Her 10. dalga baskındır: düşman sayısı normalin 1,5 katıdır.

## Düşmanlar
- 1-15 yalnızca kurtçuk. 16'da arı az sayıda başlar, 45'e kadar artar, kurtçuk azalır. 26'da zırhlı arı, 46'da kurtçuk binicisi başlar.
- **Kurtçuk:** yakıncıdır, gemiye gelip bir yere yapışır ve ölene kadar ısırır. Boş yer yoksa uzakta bekler ve sık sık çok zayıf tükürür. Yer açılınca en yakındaki hemen oraya geçer.
- **Arı:** havada süzülür, 2 iğne atar, yer varsa geminin üstüne dalıp 2 kez sokar, geri çekilir, baştan başlar. İğne atarken karnını öne kıvırır.
- **Binici:** 2 mızrak fırlatır, iz bırakarak hücum eder, önce mızrakla vurur sonra bineği ısırır, geri çekilir. Öteki düşmanların önünde çizilir.
- Kurtçuk, arı ve binicinin gemi çevresindeki yerleri ayrıdır (`yerler`), birbirinin yerini kapmazlar. Bekleyenler üst üste binmez, dağınık durur.
- **Ana Kurtçuk:** 30. dalgada 1, 60. dalgada 2 tane. Kurtçuğun 3 kat büyüğüdür, ölünce 6 kurtçuğa bölünür.
- `guc_orani` aynı dalgadaki düşmanların birbirine oranıdır, dalga ilerledikçe hepsi birlikte artar.
- Hasar, efekt gemiye değdiği anda işler.

## Dalga göstergesi
- Şeridin üst ortasında `dalga_gostergesi.svg` tasarımı. İki yandaki çizgiler dalgada ölen düşman oranına göre ortadan dışa dolar. Yeni dalgada altıgen kısa süre büyüyüp parlar.
- Türkçede "DALGA", İngilizcede "WAVE" yazar.

## Ekranlar
- Etkinlik açıkken alt menüde "Kara Delik" düğmesi çıkar, kırmızı sayı = bugünkü kalan hak. Kapalıyken düğme gizlidir.
- `ekran_10_kara_delik`: giriş. GİRİŞ YAP'ın altında başlangıç dalgası yazar. Hak yoksa: "Yarın 09.00'da yenilenir", pazar günü: "Cumartesi 09.00'da açılır". İnternet yoksa: "Bağlantı yok".
- `ekran_11_kara_delik_sonuc`: giriş bitince çıkar. Oyun kapandıysa sonraki açılışta çıkar.
- Filosu olmayanda "Filonun rekorları" yerine kendi en iyi dalgaları görünür. Filo sistemi henüz yoksa hep böyle olsun.

## Ödül: YALNIZCA ALTIN
- Sandık, eşya, materyal, Veri Kartı, öz, tecrübe veya unvan verilmez. Düşman öldürmek ayrıca altın vermez.
- **Dalga altını:** her girişte, geçilen her dalga için `0,5 + 0,05 × dalga` dakikalık altın.
- **Rekor ödülü:** hafta sonu boyunca bir kez, 10 / 20 / 30 / 40 / 50 / 60. dalga için 15 / 30 / 45 / 60 / 90 / 180 dakikalık altın.
- "Dakikalık altın", kapalıyken kazançta kullanılan dakikalık kazancın aynısıdır (yarısı değil tamamı). Altın bonusları bunun içindedir, ikinci kez eklenmez. Kazanç giriş başlarken sabitlenir.
- Aynı ödül iki kez verilemez. Sıralama ödülü yoktur.

## Güvenlik ve performans
- Giriş hakkı ve rekorlar sunucuda tutulur. Günde 2'den fazla girişi ve olamayacak dalgayı sunucu reddeder.
- Sunucuya ulaşılamazsa yalnızca etkinlik kapalı görünür, oyun sürer.
- En kalabalık anda (19 düşman) 60 kare/sn akıcı kalmalı, ölç ve göster. Kareler bir kez yüklensin.
- "Hareketi azalt" ayarına uy.

## Denge
Önce `arac/denge` ile ölç, sonucu göster. Hedef: ilk terfiden önceki oyuncu 10-20, düzenli oynayan 20-40, çok güçlü oyuncu 50 ve üstü. İlk haftalarda 60'ı kimse bitirememeli.

## Teslim
- Yazılar tr ve en. Test yaz.
- Sırayla ilerle: 1) kara delik ve kurtçuk, 2) arı ve binici, 3) ekranlar, 4) sunucu ve altın, 5) denge. Her adımda ekran görüntüsü veya kısa video göster.
- Ben onaylamadan `yayin` dalına gönderme.
