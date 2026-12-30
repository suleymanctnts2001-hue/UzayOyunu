# Uzay temalı görev çubuğu oyunu: tasarım dokümanı

**Adı:** Starbelt. Logo ve amblem `gorseller/logo/` içindedir. Amblem tepsi ve exe simgesidir.
**Tür:** Tam otomatik (idle) yatay 2D uzay RPG'si
**Platform:** Windows, Steam. Görev çubuğunun üstünde duran ince şerit.
**Diller:** Türkçe ve İngilizce. Hiçbir yazı koda veya görsele gömülmez.

**Arayüz (29.12.2026):** Ekranların görünüşü ve onlarla gelen kurallar `dokuman/ARAYUZ.md` içindedir ve çeliştiği yerde bu dosyanın yerine geçer. Örnekler `referans/arayuz/`. Aşama aşama uygulanıyor; biten: 1. aşama (ortak bileşenler, savaş şeridi). Sonraki ekranların bu dosyadaki tarifi, kendi aşaması bitince yenilenir.

Sayılar iki türdür:
- **KURAL:** Karar verilmiş tasarım. Değiştirmeden önce sor.
- **DENEME:** Başlangıç değeri. Denge simülasyonuyla ayarlanır. Hepsi veri dosyalarında durur.

---

## 1. Oyunun özü

Oyuncunun gemisi ekranın altındaki şeritte kendi kendine savaşır. Oyuncu savaşa karışmaz; hazırlık yapar: sınıf, 2 destek gemisi, 10 modül, 2 aktif yetenek, pasifler ve hayat ağacı.

**Döngü:** Savaş → altın, materyal, tecrübe, sandık → gemiyi güçlendir → daha zor bölüm → Zor zorluk bitince istenirse terfi → kalıcı hayat ağacı → yeni tur.

**Hedef süre (DENEME):** Oyuncunun seviyesi düşen eşyanın seviyesinin önünde gider, en yüksek seviyeye turun sonuna doğru ulaşılır (29.12.2026). 1. gün Sv 20, 7. gün Sv 65, ilk tur 25-30 gün, günde ortalama 8 saat açık varsayımıyla. Eski 30 gün hedefi seviyeyi eşyanın gerisinde bırakıyordu.

| Zorluk bitişi | Beklenen seviye |
|---|---|
| Kolay | 35 |
| Normal | 65 |
| Zor | 95 |

## 2. İlerleme (KURAL)

- 3 zorluk × 5 sektör × 10 bölüm = **150 bölüm** (28.12.2026'da sıra değişti).
- Sıra: **Kolay**'da 5 sektör, sonra **Normal**'de 5, sonra **Zor**'da 5. Sektörler: Hurda, Buzul, Kovan, Güneş, Boşluk.
- Kolay Boşluk bossu yenilince Normal, Normal Boşluk bossu yenilince Zor açılır. Terfi, Zor'daki Boşluk Efendisi yenilince açılır. Yeni zorluk açılınca şeritte "NORMAL ZORLUK AÇILDI" kutlaması çıkar.
- Gösterim: "Kolay · Hurda 7", dar yerde `K1-7`, `N1-7`, `Z1-7`. Baştaki sayı sektördür. İngilizcede `E`, `N`, `H`.
- **Her bölümün son dalgası bosstur:** normal bölümde **mini boss**, 5. bölümde **orta boss**, 10. bölümde **o zorluğun kendi bossu** (Bölüm 4).
- Orta ve ana bossun geldiği dalgada boss odası açılır.
- Bölümler **6-10 dalgadır**, bölüm ilerledikçe dalga sayısı artar.
- Bölüm geçilince bizim gemiler sağa uçup haritadan çıkar, sonra yeni bölüm gelir.
- Gemi yenilirse **2 bölüm geri** gider ve oradan devam eder. Bulunduğu sektörün 1. bölümünden geriye düşmez.
- Oyuncu açtığı herhangi bir bölümü seçebilir ve "bu bölümde kal" seçeneğini açabilir.

### Kapalıyken kazanç (KURAL)
- En fazla **8 saat**, normal kazancın **%50**'si. Hayat ağacıyla süre 13 saate çıkabilir, oran hep %50 kalır.
- Altın, tecrübe ve materyal verir. Sandık ve boss ilerlemesi vermez.
- Hesap, oyuncunun son kararlı bölümündeki dakikalık kazancına göre yapılır.

## 3. Savaş

### Özellikler
Saldırı, Can, Savunma, Saldırı Hızı, Kritik Şansı, Kritik Hasarı, Can Yenileme, Yetenek Hasarı, Bekleme Süresi azaltma, Boss Hasarı, Kaçınma.

**Enerji diye bir özellik yoktur.** Örnek ekranlardaki "Enerji" dikkate alınmaz.

### Formüller (DENEME)
`n` = sıfırdan başlayan genel bölüm numarası (0-149), `r` = yapılan reset sayısı.

```
dusmanCan(n)     = 52  * 1.0315^n * (1 + 0.05*r) * tip.can
dusmanSaldiri(n) = 17.5 * acemi(n) * 1.0235^n * (1 + 0.05*r) * tip.saldiri
acemi(n)         = 0.18'den başlar, 40. bölümde 1 olur (ilk bölümler yumuşak)
K(n)             = 10  * 1.022^n
alinanHasar      = saldiri * K / (K + savunma)
kritik           = hasar * kritikHasari
oldurmeAltini(n) = 5 * 1.030^n * (1 + 0.05*r)
```

Güç yalnızca bölüm numarasıyla artar, zorluk ayrıca çarpan eklemez.

Can artışını %3'ün belirgin üstüne çıkarma: %4,7 denendi, 60. bölümden sonra oyun geçilemez oluyor.

### Hedef süreler
DENEME, 6-10 dalgaya göre güncellendi:
- Normal bölüm 45-110 sn, orta bosslu bölüm 70-130 sn, ana bosslu bölüm 90-170 sn (dalgalar dahil).

### Düşman tipleri
Her sektörde aynı 8 görev vardır. Sayılar DENEME, `src/veri/dusmanlar.json` içindedir.

| Tip | Can | Saldırı | Hız | Davranış |
|---|---|---|---|---|
| Sürü | 0,5 | 0,6 | 1,0 | Kalabalık gelir |
| Hızlı | 0,8 | 0,8 | 1,6 | Çok ateş eder |
| Ağır | 2,0 | 1,3 | 0,6 | Yavaş, zırhlı |
| Elit | 1,6 | 1,0 | 0,9 | Yanındakilere +%20 hasar veya iyileştirme verir |
| Kamikaze | 0,4 | 2,5 | 1,8 | Gemiye uçar, çarpınca bir kez patlar. Yolda vurulursa hasar vermez, EMP durdurur. |
| Nişancı | 0,7 | 2,2 | 0,35 | En arkada durur. Ateşten 1 sn önce namlusunda ışık birikir ve ince kırmızı ışın hedefe uzanır, ateşte kalın lazer vurur (`src/cizim/nisanLazeri.ts`). Hedefin üstüne daire çizilmez. |
| Kalkancı | 1,8 | 0,5 | 0,7 | En önde durur, canının %60'ı kadar kalkanı vardır. Kalkan kırılana kadar arkasındakilere giden mermileri karşılar. Alan hasarı ve Plazma Mızrağı kalkanı deler. |
| Yuva | 2,5 | 0,4 | 0,5 | 6 sn'de bir sürü çıkarır, toplam en fazla 3. Çıkanlar altın, tecrübe ve sandık ilerlemesi vermez. |
| Mini boss | 5 | 1,4 | 0,8 | Normal bölümlerin sonunda gelir, mekaniği yok. Elit görselinin büyüğü. |
| Orta boss | 10 | 1,7 | 0,8 | 5. bölümün sonunda gelir. Öfke, Normal'den sonra ayrıca Hurda Zırhı. Ağır görselinin büyüğü. |
| Boss | 15 / 15 / 25 | 2,0 / 2,0 / 2,5 | 0,8 | 10. bölümün sonunda gelir, zorluğa göre (Bölüm 4). |

Kovan sektöründe nadir çıkan **Dikenli Av** (`dusmanlar/ozel/dikenli_av.png`) bol materyal bırakır, az saldırır.

**Yeni düşmanların dalgalara girişi:**
- Bir dalgada en fazla 2 kamikaze, 1 nişancı, 1 kalkancı, 1 yuva.
- Kolay Hurda'da sırayla tanıtılır: kamikaze 3., nişancı 5., kalkancı 6., yuva 8. bölümden başlar. Buzul'dan sonra hepsi karışıktır.
- Elit düşman Normal'de %25, Zor'da %50 daha sık gelir. Elit, küçük bir düşmanın yerine geçer, dalganın toplam gücü değişmez.
- Bütün düşmanların çevresinde ince kırmızı, bizim gemilerin çevresinde ince mavi ışık vardır. Haritalar %70-80 parlaklıktadır, Zor'da biraz daha koyudur (`ilerleme.json`).
- Düşman sayısı değişmez, yeniler eskilerin yerine geçer (`savas.json`: `dalgalar` eski, `yeniDalgalar` oynanan).
- Dalganın toplam gücü eskisiyle aynı tutulur: yeni dizilişin toplam canı ve saldırısı eski dizilişinkine bölünür, dalgadaki herkes bu oranda güçlenir ya da zayıflar. Hesapta kalkan cana, çıkacak sürüler (ortalama 1,5) yuvaya, kamikazenin tek vuruşu uçuş süresine yayılarak sayılır.
- **İlk bölümlerde hızlı kesim** (30.12.2026, DENEME, `savas.json`: `hizliKesim`): yaklaşık ilk 20 seviyede canı çok vuruş isteyen küçük düşman en çok 4 parçaya bölünür, ölenin yerine 0,45 sn'de yenisi gelir. Hiçbir parça geminin 1,55 vuruşundan küçük olmaz: düşman çoğunlukla 2-3 vuruşta ölür, tek yemez. Toplam can %10 azdır, toplam ödül ve seviye süresi değişmez. 27. bölümden sonra azalır, 39. bölümde biter. Bosslar, yuva, kalkancı ve Dikenli Av bölünmez.
- Kamikaze çarpıp patlasa da ödülünü verir, kazanç dalganın nasıl bittiğine bağlı olmasın.
- Oyuncunun gemisi önce gelen kamikazeye ateş eder.

Mini boss ve orta bossun mekanikleri: **Öfke** (can %50 altında %30 hızlı ateş), **Hurda Zırhı** (12 sn'de bir 3 sn, %50 az hasar).

## 4. Sektörler

| No | Sektör | Etkisi | Kolay bossu | Normal bossu | Zor bossu |
|---|---|---|---|---|---|
| 1 | Hurda Kuşağı | Yok | Hurda Yiyen | Demirdiş | Kara Amiral |
| 2 | Buz Halkası | Vuruşlar saldırı hızını %5 düşürür, en fazla 5 kez birikir | Buz Yılanı | Kırağı Muhafızı | Kristal Dev |
| 3 | Kovan Bulutsusu | Zehir: 5 sn boyunca saniyede canın %0,5'i | Zehir Solucanı | Dikenli Avcı | Kovan Ana |
| 4 | Güneş Ocağı | Yanma: savaş uzadıkça artan hasar | Kor Akrep | Kor Taşıyıcı | Alev Titanı |
| 5 | Boşluk Kapısı | Kalkan ve iyileştirme %30 zayıflar | Bin Göz | Gölge Yargıç | Boşluk Efendisi |

- Buz yavaşlatması son vuruştan 4 sn sonra geçer. Zehir ve yanma yalnızca ana gemiyi etkiler, savunma ve kalkan karşılamaz. Yanma saniyede canın (dakika × %0,2)'sidir.
- Dikenli Av, 3. sektörde her dalgada %3 şansla ilk küçük düşmanın yerine gelir.
- Mini ve orta bosslar bossların adını kullanmaz: Devriye Lideri, Buz Devriyesi, Zehirli Medüz, Güneş Rahibi, Boşluk Gözcüsü / Hurda, Buz, Kovan, Güneş ve Boşluk Kaptanı.
- Eski `miniboss.png` ve `boss.png` artık boss olarak kullanılmaz.

### Bosslar
Her zorluğun 10. bölümünde kendi bossu çıkar, toplam 15 boss. Görseller `gorseller/bosslar/<sektör>/<zorluk>_ad.png`, sayılar `src/veri/bosslar.json` (DENEME).

- **Boyut:** şeridin alt çubuk üstünde kalan savaş alanının Kolay'da %86'sı, Normal'de %91'i, Zor'da %97'si. Sağda durur, hafifçe süzülür. Boss, şeridin tam ortasında duran can barının sağında kalır. Geniş bosslar bunun için küçülür: en çok 275 / 281 / 286 piksel (`enCokEn`).
- **Giriş:** 1,5 sn "UYARI" yazısı çıkar, boss sağdan ağır ağır girer, adı görünür. Girişte (2,5 sn) kimse hasar almaz.
- Zırhlı ve iyileşen bossların canı `can` çarpanıyla azaltılır, yoksa oyuncu günlerce takılıyor.

**3 katlı can barı**
- Toplam can 3 eşit bara bölünür. Üstte ortada sektörün boss çerçevesi, altında boss adı, sağında ×3 / ×2 / ×1.
- Renkler: ×3 mor, ×2 turuncu, ×1 kırmızı. Boşalan yerde sıradaki barın koyu hâli görünür, ×1'de siyah.
- Hasar alınca giden kısım kısa süre açık renk kalıp erir.
- Bar bitince beyaz parlama, sarsıntı, sayı büyüyüp küçülür, boss 1 sn hasar almaz. Fazla hasar sonraki bara geçmez.
- İyileşme kırılmış barı geri getirmez.
- Can barı ve UYARI yazısı şeridin tam ortasındadır. Bar bossun üstüne binmez, gerekirse boss küçülür (28.12.2026).

**Skiller (28.12.2026).** Her bossun 3 skili vardır, toplam 45. NORMAL ×3'ten beri, ÖZEL ×2'de, RAGE ×1'de açılır ve öncekiler de sürer. ×1'de boss öfkelidir: %20 hızlıdır, şeridin kenarları kızarır.

- Boss aynı anda tek skil kullanır, sırası gelen en yüksek kademe önce gelir. Bekleme 9 / 12 / 15 sn.
- Skil önceden belli olur: NORMAL 1 sn, ÖZEL ve RAGE 2 sn. Bu sürede boss sektör renginde dolar, can barının altında skilin adı (beyaz / turuncu / kırmızı) ve hazırlık çizgisi görünür. EMP hazırlığı dondurur, bar kırılması keser.
- Bar kırılınca ekranda "ÖZEL FAZ" ya da "RAGE!" yazar.
- NORMAL mermiler destek gemilerine de gider, ÖZEL ana gemiye, RAGE herkese vurur.
- Görseller `gorseller/boss_efektleri/`, tipleri `efektler.json`. Boyları savaş alanının %55 / %65 / %92'sidir. Işın geminin arkasından geçer, hedefte açılan ve şeridi kaplayan gemiyi sarar, gemi görünür kalır. Hasar sayısı efektin üstünde sarı, kalın siyah kenarlıdır.
- Hareket: **mermi** sola uçar, çarpınca sektörün vuruş efekti patlar, RAGE'de uçarken büyür. **coklu** 3 farklı yükseklik ve boyda art arda gider, hasar bölünür. **isin** ağızdan gemiye uzar, titreşir, solar. **hedefte** geminin üstünde büyür, tam boyda vurur. **ekran** şeridi kaplayıp sola akar, Korku Bakışı ortada açılıp solar. **kalkan** bossun üstünde %60 saydam durur, bitince parçalanır. **cagir** çağrılan her düşman için bir kapı açar.
- Bütün görseller bölümün başında hazırlanır, savaşta yüklenmez.
- Skil adları, vuruş sayıları ve hasarları DENEME değeridir (kat = bossun saldırısı).

| Boss | NORMAL | ÖZEL | RAGE |
|---|---|---|---|
| Hurda Yiyen | Hurda Saçması: 1,2 kat, 3 vuruş | Hurda Girdabı: 1,9 kat, çeker | Fırın Nefesi: 2,8 kat, 4 vuruş, yakar |
| Demirdiş | Testere Fırlatma: 1,2 kat | Kızgın Mızrak: 2,1 kat | Testere Fırtınası: 2,8 kat, 3 vuruş |
| Kara Amiral | Top Yaylımı: 1,3 kat, 3 vuruş | Korsan Çağrısı: 2 düşman çağırır, en fazla 4 | Kafatası Topu: 3,2 kat |
| Buz Yılanı | Buz Nefesi: 1,2 kat, 4 vuruş, yavaşlatır | Buz Dikenleri: 1,9 kat, 3 vuruş, yavaşlatır | Kar Girdabı: 2,8 kat, yavaşlatır, çeker |
| Kırağı Muhafızı | Buz Mızrağı: 1,2 kat, yavaşlatır | Buz Kalkanı: 4 sn hasarı %50 azaltır | Kar Fırtınası: 2,8 kat, 3 vuruş, yavaşlatır |
| Kristal Dev | Kristal Yumruk: 1,3 kat | Kristal Zırh: 8 sn hasarı %60 azaltır, 10 kritik kırar | Buz Çağı: 2,8 kat, yavaşlatır |
| Zehir Solucanı | Asit Topu: 1,1 kat, zehirler | Zehir Bulutu: 1,6 kat, zehirler | Yutma: 3,2 kat |
| Dikenli Avcı | Pençe Darbesi: 1,3 kat | Diken Yağmuru: 2 kat, 3 vuruş, zehirler | Çapraz Kesik: 3 kat |
| Kovan Ana | Yavru Çağrısı: 2 düşman çağırır, en fazla 4, her biri saniyede %0,4 iyileştirir | Asit Dalgası: 1,9 kat, zehirler | Kovan Çığlığı: 3 kat |
| Kor Akrep | Kor Topu: 1,1 kat, yakar | Kor Kıskaç: 2 kat | Meteor Yağmuru: 3 kat, 3 vuruş, yakar |
| Kor Taşıyıcı | Lav Kayaları: 1,3 kat, 3 vuruş | Magma Kabuğu: 4 sn hasarı %50 azaltır | Yanardağ: 3 kat, yakar |
| Alev Titanı | Alev Nefesi: 1,3 kat, 4 vuruş, yakar | Meteor: 2,1 kat | Güneş Patlaması: 3,6 kat |
| Bin Göz | Lazer Bakışı: 1,3 kat, 4 vuruş | Korku Bakışı: 1,5 kat, yavaşlatır | Bin Işın: 3,2 kat, 5 vuruş |
| Gölge Yargıç | Gölge Kesiği: 1,3 kat | Zincir Kancası: 2 kat, çeker | İnfaz: 3,6 kat, can %30 altındaysa 1,5 kat |
| Boşluk Efendisi | Boşluk Küreleri: 1,4 kat, 3 vuruş | Tırpan Yağmuru: 2,2 kat, 3 vuruş | Yıldız Yutan: 4 kat, çeker |

## 5. Sınıflar (KURAL)

- Temel oyunda **Avcı, Muhafız, Bombacı**. DLC'de **Keskin, Hayalet, Fırtına, Taşıyıcı**.
- Kod 7 sınıfa göre yazılır, yedisi de oynanabilir (28.12.2026). Yeni sınıf eklemek veri ve görsel eklemekten ibaret olmalı.
- Her sınıfın seviyesi, yetenek ağacı ve kuşandığı ekipman ayrıdır. Çanta, altın, materyal ve hayat ağacı ortaktır.
- Avcı, Muhafız ve Bombacı seçilebilir (28.12.2026). `siniflar.json` içindeki `acik` bir sınıfı kapatabilir: kapalı sınıfta kalmış kayıt Avcı ile sürer, o sınıfın ilerlemesi saklanır.
- En yüksek seviye **99**. Her seviye 1 yetenek puanı ve 1 Yaşam Özü verir.

| Sınıf | Saldırı | Can | Savunma | Hız | Kritik | Not |
|---|---|---|---|---|---|---|
| Avcı | 12 | 120 | 5 | 1,0 | %5 | Bossta güçlü |
| Muhafız | 9 | 190 | 10 | 0,8 | %3 | Dayanıklı |
| Bombacı | 11 | 110 | 4 | 0,7 | %5 | Atışlar çevreye %40 hasar verir |
| Keskin (DLC) | 17 | 95 | 3 | 0,65 | %10 | Kritik hasarı %180 başlar. En çok canı olan düşmanı hedefler |
| Hayalet (DLC) | 10 | 100 | 4 | 1,15 | %8 | %10 kaçınma. Vuruşları 4 sn zehir bırakır, saniyede %8, en fazla 5 kat |
| Fırtına (DLC) | 9 | 110 | 4 | 0,95 | %5 | Vuruşu yakındaki 2 düşmana %40 hasarla sıçrar |
| Taşıyıcı (DLC) | 10 | 130 | 6 | 0,8 | %4 | Gemi vuruşu %40 hasar verir. 3 dronun her biri saniyede 1 kez %25 vurur. Dronların canı yoktur, hedef alınmazlar |

Seviye başına Saldırı, Can ve Savunma ×1,025; Muhafız saldırısı ×1,04, Bombacı saldırısı ×1,0345, canı ve savunması ×1,0325; Keskin saldırısı ×1,027, canı ve savunması ×1,028; Hayalet ve Taşıyıcı ×1,027, Fırtına saldırısı ×1,031, canı ve savunması ×1,027 (DENEME, `siniflar.json`). Kritik hasarı başlangıçta %150, Keskin'de %180.

Uygulama kararları (11. adım, DENEME):
- Sınıf, Düzen bölümünde seçilir. Her sınıf kaldığı bölümden devam eder, ilk kez oynanan sınıf seviyesine uygun bölümden başlar.
- Sınıf değişince kapalıyken kazanç, yeni gemi bir bölüm geçene kadar durur.
- Sandıktan yalnızca oynanabilen sınıfların silahı düşer (üç ücretsiz sınıf ve sahip olunan DLC sınıfları), birleştirmede altınla seçilen silah oynanan geminindir.
- Simülasyonda ilk tur (28.12.2026, sınıf başına 6 oyuncu, aynı destekler, sınıfın en iyi skil ikilisi; hedef: fark %15'i geçmesin). Ölçmek için `SINIF=muhafiz npm run denge`.

  | Sınıf | Ortalama saat | Avcı'ya göre | Skil ikilisi |
  |---|---|---|---|
  | Avcı | 260 | | Plazma Mızrağı + Seri Atış |
  | Muhafız | 294 | %13 yavaş | Şok Dalgası + Ayna Zırh |
  | Bombacı | 250 | %4 hızlı | Ağır Bomba + Zırh Kıran |
  | Keskin | 267 | %3 yavaş | Keskin Atış + Delici Mermi |
  | Hayalet | 263 (2 oyuncu) | aynı | Gölge Vuruşu + Zehirli Torpido |
  | Taşıyıcı | 264 (2 oyuncu) | aynı | Drone Salvosu + Nabız Dalgası |
  | Fırtına | yaklaşık 290 (kaba ölçüm) | | Zincir Şimşek + Şimşek Mızrağı |

  Bu ölçüm **eski bölüm sırasıyladır**. Yeni sıranın tecrübe hızı onaylanınca yedi sınıf birlikte yeniden ölçülecek.

### DLC sınıfları (KURAL, 28.12.2026)
- Sahip olunmayan sınıf Düzen'de **kilitli** ve **"DLC" etiketiyle** görünür. Gemisi, skilleri ve kısa tanıtımı **İncele** ile bakılabilir, oynanamaz.
- DLC sınıfı ücretsizlerden **daha güçlü olmaz**, yalnızca farklı oynanır. Aynı seviye ve ekipmanla bölüm geçme hızı Avcı'dan en çok %15 farklı olabilir.
- Sahip olunmayan sınıfın silahı düşmez.
- Sahiplik tek yerden sorulur: `src/pencere/dlc.ts`. Steam bağlanana kadar geliştirme sürümünde Ayarlar'daki anahtarla açılır, sonra Steam DLC denetimi aynı yere bağlanır.
- Sahipliği biten sınıfta kalmış oyuncu Avcı'yla, onun bölümünden sürer. Sınıfın ilerlemesi saklanır.
- Yeni sınıf veri eklemekle gelir: `siniflar.json` (özellikler, `kurallar`, görseller), `yetenekler.json` (skiller, ağaç), `skillEfektleri.json`, dil dosyaları.

Uygulama kararları (Keskin, DENEME):
- "En çok canı olan", en yüksek can sınırı olan demektir: boss, sonra elit, sonra küçükler. Eşitlikte öndeki seçilir. Kalan cana bakılsaydı atışlar düşmanlara bölünürdü.
- Kritik hasarı artışı yetenek vuruşlarında da geçerlidir.

## 6. Yetenek ağacı (KURAL)

28.12.2026'da baştan yazıldı, önceki ağacın yerine geçer.

- **27 pasif:** Saldırı, Savunma ve Uzmanlık dallarında 9'ar. Açılış seviyeleri 1, 10, 20, 30, 40, 50, 60, 70, 80. Her biri 5 seviye. Şart: gemi seviyesi ve aynı dalda üstteki pasifte en az 1 puan.
- "I" ve "II" aynı bonusu verir, toplanır.
- **3 usta pasif:** seviye 99, 1 puan, dalın 9. pasifinde en az 1 puan ister. **Yalnızca 1'i** seçilir.
- **9 aktif skill:** seviye 10, 30, 50 ve 70'te ikişer, 99'da 1 nihai skill. Her biri 10 seviye. Pasiflere bağlı değildir. Hepsi öğrenilebilir, **2'si** kuşanılır. 2. yuva hayat ağacının köküyle açılır.
- Her gemi seviyesi 1 puan verir. Puanlar tek tek geri alınmaz: **Puanları Sıfırla** hepsini altın karşılığında geri verir ve onay sorar.
- Skiller savaşta **kendiliğinden** kullanılır: saldırı skilleri hazır olunca, savunma skilleri can %50'nin altına inince. İkisi hazırsa önce 1. yuva çalışır.
- Aktif skill her seviyede ana etkisinden %8 kazanır. Süreye dayalı olanlarda (S) bunun yerine bekleme süresi %3 kısalır (DENEME).
- Yetenek düzeni değişince eski kayıttaki puanlar ücretsiz geri verilir (kayıt sürümü 9).

### Ekran
Görünüş ve ölçüler `ARAYUZ.md` 6. bölümde ve `referans/arayuz/yetenekler.png`'dedir (29.12.2026, önceki ekranın yerine geçer). İkonlar `gorseller/yetenek_ikonlari/`, çerçeveler kodla çizilir.
- Ekran 944×532'dir, alt çubuğu yoktur. Soldan sağa: seviye plakaları, Saldırı, Savunma, Uzmanlık, Aktif Skiller, sağ panel. İkonlar 46, aktifler 54, nihai 58 pikseldir.
- **Renk:** dolu altın, puan verilmiş mavi, açılabilir yeşil ve "+" işaretli, kilitli soluk lacivert ve kilit simgeli. Seçili olanın çevresinde altın çerçeve vardır.
- Üstte "Harcanacak puan" yazar, 0 ise soluktur.
- **Canlı önizleme:** Seçili skill, kullanılan gemiyle ve bulunulan sektörün düşmanlarıyla küçük bir sahnede 4 saniyede bir baştan oynar. Savaşın mantık ve çizim kodunu kendi küçük savaşında çalıştırır; asıl savaşa, kayda ve rastgeleliğe dokunmaz. Kilitli skiller de izlenir. Pasifin etkisi görünsün diye önizlemede abartılır, gerçek değeri yazıyla durur. Süreler ve abartı `onizleme.json`'dadır (DENEME). Sekme değişince ve pencere kapanınca durur.
- Altında ikon, ad, bekleme, açıklama, seviye elmasları, şimdiki ve sonraki değer, **Geliştir** ve **Hepsini ver** vardır. Hepsini ver, seçilene verilebilecek bütün puanları bir basışta verir ve sayısını yazar. Çift tıklama 1 puan verir, Geliştir'e basılı tutunca art arda verir.
- **Savaşta kullanılan 2 skill** en alttadır. Öğrenilmiş ama takılı olmayan bir skill seçiliyken yuvalar altın yanar, basınca oraya takılır. Yuvadaki "×" skilli çıkarır.
- "Puanları sıfırla" onay ister ve bedelini yazar.

### Avcı
| Seviye | Saldırı | Savunma | Uzmanlık |
|---|---|---|---|
| 1 | Saldırı I | Can I | Kritik Şansı I |
| 10 | Saldırı Hızı I | Savunma I | Kritik Hasarı I |
| 20 | Boss Hasarı I | Can Yenileme I | Bekleme Süresi I |
| 30 | Yanma | Kaçınma | Yavaşlatma I |
| 40 | Alan Hasarı I | Kalkan Gücü | Kritik Şansı II |
| 50 | Saldırı II | Can II | Kritik Hasarı II |
| 60 | Saldırı Hızı II | Savunma II | Patlama Genişliği |
| 70 | Boss Hasarı II | Yansıtma | Bekleme Süresi II |
| 80 | Alan Hasarı II | Can Yenileme II | Yavaşlatma II |
| 99 (usta) | **Çift Atış** | **Külden Doğuş** | **Zaman Kırıcı** |

Ustalar: **Çift Atış** (her 10. atış iki kat), **Külden Doğuş** (bölümde bir kez %30 canla döner), **Zaman Kırıcı** (kritik vuruş beklemeyi 0,2 sn kısaltır).

| Seviye | Aktif | Etki | Bekleme |
|---|---|---|---|
| 10 | Seri Atış (S) | 3 sn boyunca 3 kat hızlı ateş eder | 12 sn |
| 10 | Çift Lazer | 4 sn boyunca hedefe saniyede %90 ek hasar verir | 14 sn |
| 30 | Plazma Mızrağı | Tek hedefe %500 hasar verir | 10 sn |
| 30 | Kaçış Manevrası (S, savunma) | 2 sn boyunca hasar almaz | 20 sn |
| 50 | Füze Salvosu | 6 füze atar, her biri %80 hasar verir | 14 sn |
| 50 | EMP Darbesi (S) | Düşmanlar 2 sn, bosslar 0,5 sn ateş edemez | 22 sn |
| 70 | Aşırı Yük (S) | 8 sn boyunca kritik şansı +%30 | 25 sn |
| 70 | Hayalet Kopya (S) | Geminin kopyası 8 sn boyunca %50 hasarla ateş eder | 28 sn |
| 99 | Kara Delik | 4 sn boyunca bütün düşmanları çeker, saniyede %150 hasar verir | 32 sn |

### Muhafız
Pasif dağılımı **onaylandı** (28.12.2026). Skillerin sayıları DENEME.

| Seviye | Saldırı | Savunma | Uzmanlık |
|---|---|---|---|
| 1 | Saldırı I | Can I | Bekleme Süresi I |
| 10 | Boss Hasarı I | Savunma I | Yavaşlatma I |
| 20 | Yansıtma I | Can Yenileme I | Kritik Şansı I |
| 30 | Saldırı Hızı | Kalkan Gücü I | Kritik Hasarı |
| 40 | Alan Hasarı I | Kaçınma | Patlama Genişliği |
| 50 | Saldırı II | Can II | Bekleme Süresi II |
| 60 | Boss Hasarı II | Savunma II | Yavaşlatma II |
| 70 | Yansıtma II | Kalkan Gücü II | Yanma |
| 80 | Alan Hasarı II | Can Yenileme II | Kritik Şansı II |
| 99 (usta) | **Savaş Zırhı** | **Son Direniş** | **Patlayan Kalkan** |

Ustalar: **Savaş Zırhı** (savunmanın %20'si saldırıya eklenir), **Son Direniş** (can %30 altındayken hasar %30 azalır), **Patlayan Kalkan** (kalkan bitince %300 hasar).

| Seviye | Aktif | Etki | Bekleme |
|---|---|---|---|
| 10 | Şok Dalgası | Bütün düşmanlara %200 hasar verir ve 2 sn boyunca ateşlerini %30 yavaşlatır | 12 sn |
| 10 | Kalkan Vuruşu | Hedefe %350 hasar verir ve 1 sn durdurur | 12 sn |
| 30 | Enerji Kalkanı (savunma) | 4 sn boyunca canın %30 kadarı kalkan verir | 18 sn |
| 30 | Kışkırtma (S) | 5 sn boyunca bütün atışlar sana gelir, alınan hasar %30 azalır | 20 sn |
| 50 | Acil Onarım (savunma) | 5 saniyede canın %25 kadarını yeniler | 22 sn |
| 50 | Onarım Dronu (savunma) | 8 saniyede canın %32 kadarını yeniler | 24 sn |
| 70 | Ayna Zırh (S) | 5 sn boyunca gelen hasarın %50 kadarını yansıtır | 20 sn |
| 70 | Yerçekimi Alanı | 4 sn boyunca düşman ateşini %50 yavaşlatır, saniyede %40 hasar verir | 22 sn |
| 99 | Kale Modu (S, savunma) | 6 sn boyunca savunma 3 kat olur | 32 sn |

### Bombacı
Pasif dağılımı **onaylandı** (28.12.2026). Skillerin sayıları DENEME.

| Seviye | Saldırı | Savunma | Uzmanlık |
|---|---|---|---|
| 1 | Saldırı I | Can I | Patlama Genişliği I |
| 10 | Alan Hasarı I | Savunma I | Kritik Şansı I |
| 20 | Yanma I | Kaçınma I | Bekleme Süresi I |
| 30 | Boss Hasarı | Can Yenileme | Kritik Hasarı I |
| 40 | Saldırı Hızı I | Kalkan Gücü | Yavaşlatma |
| 50 | Saldırı II | Can II | Patlama Genişliği II |
| 60 | Alan Hasarı II | Savunma II | Kritik Şansı II |
| 70 | Yanma II | Kaçınma II | Bekleme Süresi II |
| 80 | Saldırı Hızı II | Yansıtma | Kritik Hasarı II |
| 99 (usta) | **Zincir Patlama** | **Kuşatma** | **Yanan Hedef** |

Ustalar: **Zincir Patlama** (ölen düşman %100 hasarla patlar), **Kuşatma** (yaşayan her düşman için %4 hasar azaltma), **Yanan Hedef** (yanan düşman %20 fazla hasar alır).

| Seviye | Aktif | Etki | Bekleme |
|---|---|---|---|
| 10 | Füze Yağmuru | Bütün düşmanlara 5 kez %70 hasar verir | 14 sn |
| 10 | Küme Bombası | 6 küçük bomba saçar, her biri %60 hasar verir | 13 sn |
| 30 | Ağır Bomba | Hedefe %520, çevresine %150 hasar verir | 12 sn |
| 30 | Zırh Kıran | Hedefe %420 hasar verir, hedef 5 sn boyunca %30 fazla hasar alır | 12 sn |
| 50 | Duman Perdesi (S, savunma) | 4 sn boyunca düşman isabeti %60 azalır | 20 sn |
| 50 | Isı Dalgası | 5 sn boyunca bütün düşmanlara saniyede %45 hasar verir | 18 sn |
| 70 | Napalm | 6 sn boyunca bütün düşmanları yakar, saniyede %60 hasar verir | 16 sn |
| 70 | Halı Bombardımanı | 5 sn boyunca bütün düşmanlara saniyede %80 hasar yağdırır | 20 sn |
| 99 | Kıyamet Bombası | Bütün düşmanlara %900 hasar verir | 32 sn |

### DLC sınıfları (28.12.2026, sayılar DENEME)
Pasif ağacı Avcı'nın düzenindedir ve ortak ikonları kullanır. Sınıfa göre değişen odak: Keskin kritik hasarı ve boss hasarı · Hayalet kaçınma ve zehir (yanma ikonu) · Fırtına alan hasarı ve sıçrama hasarı (patlama genişliği ikonu) · Taşıyıcı dron hasarı (saldırı hızı ikonu) ve can.

Boss kuralları hepsinde aynıdır: boss çekilmez ve sersemlemez (yalnızca EMP Darbesi ve Kalkan Vuruşu onu çok kısa durdurur), yavaşlatma bossa yarı etki eder.

**Nihai skiller:** isteğin ilk hâlinde 60 sn bekleme ve daha büyük hasar vardı. Kara Delik 32 sn'de herkese toplam %600 verdiği için dördü de 32 sn'ye çekildi, güçleri aynı oranda (32/60) azaltıldı.

(S) = seviyeyle beklemesi kısalan, (sav) = can %50 altındayken kullanılan.

#### Keskin
| Seviye | Saldırı | Savunma | Uzmanlık |
|---|---|---|---|
| 1 | Saldırı I | Can I | Kritik Hasarı I |
| 10 | Boss Hasarı I | Savunma I | Kritik Şansı I |
| 20 | Saldırı Hızı I | Can Yenileme I | Bekleme Süresi I |
| 30 | Alan Hasarı I | Kaçınma | Yavaşlatma I |
| 40 | Yanma | Kalkan Gücü | Kritik Hasarı II |
| 50 | Saldırı II | Can II | Kritik Şansı II |
| 60 | Boss Hasarı II | Savunma II | Patlama Genişliği |
| 70 | Saldırı Hızı II | Yansıtma | Bekleme Süresi II |
| 80 | Alan Hasarı II | Can Yenileme II | Yavaşlatma II |
| 99 (usta) | **Ölümcül Sabır** | **Boss Avcısı** | **Çifte Delik** |

Ustalar: **Ölümcül Sabır** (4 sn'de bir sonraki atış +%80), **Boss Avcısı** (bossa hasar +%20), **Çifte Delik** (%15 şansla ikinci atış).

| Seviye | Aktif | Etki | Bekleme |
|---|---|---|---|
| 10 | Keskin Atış | Tek hedefe %520 hasar verir | 10 sn |
| 10 | Hedef İşaretle (S) | 8 sn boyunca hedef %25 fazla hasar alır | 18 sn |
| 30 | Delici Mermi | Hattaki bütün düşmanlara %240 hasar verir | 12 sn |
| 30 | Geri Çekiliş (sav) | 1,5 sn hasar almaz ve %200 atış yapar | 18 sn |
| 50 | Zayıf Nokta (S) | Sonraki 3 atış kesin kritik vurur | 16 sn |
| 50 | Çoklu Nişan | En güçlü 3 düşmana %200 hasar verir | 13 sn |
| 70 | Zaman Odağı (S) | 5 sn boyunca düşmanlar %40 yavaşlar, boss %20 | 24 sn |
| 70 | Zırh Eriten | Hedefe %300 hasar verir, savunmasını 6 sn %30 düşürür | 16 sn |
| 99 | Yıldız Delen | Dev ışın: hedefe %960, hattakilere %320 hasar verir | 32 sn |

Uygulama kararları (Keskin):
- İşaret, hedef ölünce süresi dolana kadar sıradaki hedefe geçer.
- Zayıf Nokta'nın kritikleri skill atışlarında da harcanır, Keskin Atış'la birlikte kullanılabilir. 10 sn içinde harcanmazsa biter.
- "Hat" bütün savaş alanıdır: delici atışlar sahnedeki herkese, önden arkaya sırayla değer ve kalkancının kalkanını deler.
- Çoklu Nişan ayrı hedefler seçer, tek düşman varsa bir kez vurur.

#### Hayalet, Fırtına, Taşıyıcı
| Sınıf | Sv 10 | Sv 30 | Sv 50 | Sv 70 | Sv 99 |
|---|---|---|---|---|---|
| Hayalet | Gölge Vuruşu: %460, 10 sn · Zehirli Torpido: %250 ve 5 kat zehir, 12 sn | Görünmezlik (S, sav): 3 sn hedef alınmaz, sonraki vuruş %200, 20 sn · İyon Kesiği: öndeki 3 düşmana %220, 12 sn | Can Emici (sav): %300, hasarın %30'u kadar can (en çok canın %20'si), 18 sn · Karanlık Perde (S, sav): 4 sn düşman isabeti -%50, 20 sn | Işınlanma Saldırısı: arkaya geçip %550, 15 sn · Zehir Patlaması: zehirli herkese kat başına %90, 16 sn | Hayalet Gemi: dev gemi ekranı geçer, herkese %480, 32 sn |
| Fırtına | Zincir Şimşek: 5 hedefe %200, 11 sn · Statik Alan: 5 sn herkese saniyede %45, 13 sn | Şimşek Mızrağı: %480, 11 sn · Elektrik Kalkanı (sav): 4 sn canın %25'i kalkan, vurana %60, 18 sn | Top Yıldırım: 4 sn çevresine saniyede %100, 14 sn · Aşırı Gerilim (S): 7 sn saldırı hızı +%40, 22 sn | Fırtına Bulutu: 5 rastgele yıldırım %130, 14 sn · Manyetik Çekim: toplar, %180 ve 1,5 sn sersemletir, 18 sn | Büyük Fırtına: 5 sn herkese toplam %510, 32 sn |
| Taşıyıcı | Drone Salvosu: 5 dron, her biri %100, 11 sn · Avcı Dronlar: 8 sn 2 dron, saniyede %35, 16 sn | Kalkan Dronu (sav): 5 sn canın %25'i kalkan, 18 sn · Nabız Dalgası: herkese %190, 1 sn yavaşlatma, 12 sn | Tamir Filosu (sav): 5 sn'de %22 can, 22 sn · Kamikaze Dronlar: 4 dron %150, 13 sn | Taret Kur: 10 sn, saniyede %55, 16 sn · Filo Emri (S): 7 sn dron hasarı +%60, 22 sn | Tam Filo: 8 sn 18 dron, toplam %800, 32 sn |

Ustalar:
- Hayalet: Arkadan Vuruş (skillden sonraki ilk atış 2 kat), Gölge Zırhı (kaçınma +%10), Salgın (zehirli düşman ölünce zehri yayılır).
- Fırtına: Sonsuz Zincir (sıçrama +2), Yüklü Gövde (hasar alınca %20 şansla şimşek), Fırtına Gözü (3+ düşman varken hasar +%15).
- Taşıyıcı: Kalabalık Filo (kalıcı +1 dron), Drone Komutanı (dron hasarı +%25), Geri Dönüşüm (öldürmede %1 can).

Pasif ağaçları:

| Hayalet | Saldırı | Savunma | Uzmanlık |
|---|---|---|---|
| 1 | Saldırı I | Can I | Kritik Şansı I |
| 10 | Zehir Gücü I | Kaçınma I | Kritik Hasarı I |
| 20 | Saldırı Hızı I | Savunma I | Bekleme Süresi I |
| 30 | Boss Hasarı I | Can Yenileme | Yavaşlatma I |
| 40 | Alan Hasarı | Kalkan Gücü | Kritik Şansı II |
| 50 | Saldırı II | Can II | Kritik Hasarı II |
| 60 | Zehir Gücü II | Kaçınma II | Patlama Genişliği |
| 70 | Saldırı Hızı II | Savunma II | Bekleme Süresi II |
| 80 | Boss Hasarı II | Yansıtma | Yavaşlatma II |

| Fırtına | Saldırı | Savunma | Uzmanlık |
|---|---|---|---|
| 1 | Saldırı I | Can I | Kritik Şansı I |
| 10 | Sıçrama Hasarı I | Savunma I | Kritik Hasarı I |
| 20 | Alan Hasarı I | Can Yenileme I | Bekleme Süresi I |
| 30 | Saldırı Hızı I | Kaçınma | Yavaşlatma I |
| 40 | Boss Hasarı | Kalkan Gücü | Kritik Şansı II |
| 50 | Saldırı II | Can II | Kritik Hasarı II |
| 60 | Sıçrama Hasarı II | Savunma II | Yanma |
| 70 | Alan Hasarı II | Yansıtma | Bekleme Süresi II |
| 80 | Saldırı Hızı II | Can Yenileme II | Yavaşlatma II |

| Taşıyıcı | Saldırı | Savunma | Uzmanlık |
|---|---|---|---|
| 1 | Saldırı I | Can I | Kritik Şansı I |
| 10 | Dron Hasarı I | Can Yenileme I | Kritik Hasarı I |
| 20 | Boss Hasarı I | Savunma I | Bekleme Süresi I |
| 30 | Yanma | Kalkan Gücü | Yavaşlatma I |
| 40 | Alan Hasarı I | Kaçınma | Kritik Şansı II |
| 50 | Saldırı II | Can II | Kritik Hasarı II |
| 60 | Dron Hasarı II | Can Yenileme II | Patlama Genişliği |
| 70 | Boss Hasarı II | Savunma II | Bekleme Süresi II |
| 80 | Alan Hasarı II | Yansıtma | Yavaşlatma II |

Uygulama kararları (Hayalet, Fırtına, Taşıyıcı):
- Zehri yalnızca geminin normal atışı ve Zehirli Torpido bırakır, saniyede bir işler. Zehir Patlaması zehri tüketmez, zehirli düşman yokken kullanılmaz.
- Görünmezlikte düşmanlar destek gemilerine ateş eder, yoldaki mermiler de gemiye işlemez.
- Şimşek her düşmana bir kez sıçrar. Sıçrayacak başka düşman yoksa aynı hedefe geri döner, yoksa Fırtına tek başına gelen bosslarda takılıyordu.
- Top Yıldırım öndeki 3 düşmana vurur. Yüklü Gövde'nin şimşeği %150'dir. Manyetik Çekim bossu çekmez ve sersemletmez.
- Dron atış hızı saldırı hızından etkilenmez, dronlar kritik vurabilir. Dron skilleri dron hasarı artışlarını alır.
- Nabız Dalgası %40 yavaşlatır (boss %20). Tam Filo'nun toplam hasarı sahnedeki düşmanlara bölünür.

### Pasif değerleri, seviye başına (DENEME)
Saldırı %1,5 · Saldırı Hızı %1 · Boss Hasarı %2 · Can %2 · Savunma %1,5 · Can Yenileme %3 · Kritik Şansı 0,5 puan · Kritik Hasarı 2 puan · Bekleme Süresi -%1 · Yansıtma 2 puan · Kalkan Gücü %3 · Yavaşlatma 1 puan · Alan Hasarı %2 · Patlama Genişliği 2 puan · Kaçınma 0,5 puan · Yanma %2 · Zehir Gücü %4 (Hayalet) · Sıçrama Hasarı %3 (Fırtına) · Dron Hasarı %2 (Taşıyıcı)

Uygulama kararları (DENEME):
- **Yanma:** normal atış hedefi yakar, hasarın bu kadarı 3 saniyede ek olarak verilir. Napalm'ın hasarını da artırır.
- **Yavaşlatma:** normal atış hedefin ateşini 2 sn yavaşlatır. Yavaşlatan skillere de eklenir. Bossa yarı etki eder.
- **Patlama Genişliği:** atışların çevreye verdiği paya eklenir, çevreye vurmayan gemiye de pay kazandırır.
- **Kalkan Gücü:** kalkanları güçlendirir, her dalga canın bu değerin %40'ı kadar kalkanla başlar.
- **Alan Hasarı** birden çok düşmana vuran her hasarı artırır.
- EMP Darbesi, Kara Delik ve Kıyamet Bombası'nın etkisi 0,45 sn sonra başlar, görüntünün vuruş karesine denk gelir. Kalkan Vuruşu bossu 4'te 1 süre durdurur.
- Şok Dalgası düşman ateşini %30 yavaşlatır.
- Yansıtma, savunmadan önceki hasar üzerinden hesaplanır.
- Patlayan Kalkan, kalkan kırılınca da süresi dolunca da patlar.

### Skill efektleri
Örnek `referans/skill_onizleme.gif`. Eşleşmeler `src/veri/skillEfektleri.json`, yeni görseller `gorseller/skill_efektleri/`.
- Efektler barların ve panelin altında çizilir, şeridin dışına taşan kısım kırpılır. Hasarı oyun mantığı verir.
- **Derinlik** (29.12.2026), arkadan öne: şeridi kaplayan boss skili → boss → alan efektleri ve Kara Delik → küçük düşmanlar → filonun attıkları → boss skillerinin bütünü → filo (yukarıdaki gemi uzakta, aşağıdaki yakında) → boss skillerinin yakın yüzü → öndeki efektler. Yukarıdaki düşman uzakta, aşağıdaki yakındadır, yakındaki uzaktakini örter.
- Gemiyi ya da düşmanı saran efektin bütünü arkada, alt yarısı soluk olarak önde çizilir: içindeki gemi hep seçilir. Vuruş efekti vurduğu düşmanla ya da gemiyle aynı derinliktedir.
- **Çarpma** (30.12.2026): mermi gövdenin içine girmez, atıcıya bakan yüzünde kesilir. Orada skilin kendi renginde parlama açılır, halkanın ve kıvılcımların yarısı gövdenin arkasından, yarısı önünden geçer, ışığı gövdenin o yanını aydınlatır. Boss skili çarpınca parçalanır, parçalar da iki yana ayrılır.
- Merminin çıkış noktası atıldığı anda sabittir ve yol hiç geri gitmez. Savaş bitince yoldakiler gemiyi kovalamaz, son yerine uçup söner.
- Aynı düşmanda art arda patlayanlar yan yana dağılır, sonrakiler küçüktür. Küçük düşmanda 3, bossta 5'ten fazlası çizilmez. Hasar sayıları da üst üste yazılmaz.
- Üstten dolanan füze küçülüp düşmanların arkasından, alttan dolanan büyüyüp önünden geçer. Kara Delik'in ve Manyetik Çekim'in çektiği düşman küçülür.
- Gemiyi etkileyen güçlendirmeler görsel değil, geminin kenarını saran ince renkli çizgidir (Bölüm 15).
- Aynı anda en fazla 12 efekt olur. Ayarlardaki **Efektleri azalt** bunu 5'e indirir ve efektleri soldurur, **Ekran sarsıntısı** kapatılabilir. Sarsıntı yalnızca gemileri ve efektleri oynatır.
- Kara Delik: 1-3. kareler açılış, 4-6 dönüş, 7 kapanış, 8 parlama. Normal düşmanlar merkeze çekilir, ölenler küçülerek içine girer. Boss çekilmez, yalnızca titrer. Boss örtülmesin diye delik onun önünde açılır.
- Admin panelindeki **Skill dene** düğmeleri 27 skilli kuşanmadan bir kez oynatır.

- DLC efektleri `gorseller/dlc_efektleri/<sinif>/` içindedir, hepsi sağa bakar. Örnek `referans/dlc_skilleri.gif`.
- Nihai skilde savaş alanı hafif kararır, skillin adı kısa süre büyük yazılır.
- Dronlar 32-36 piksel, geminin çevresinde 3 sıradadır, hafif süzülür, üst üste binmez, can barlarını kapatmaz. Ekranda en fazla 18 dron olur.
- Görünmezlikte gemi %30 saydam olur. Hayalet koyu haritada kaybolursa ince yeşil ışık alır.

## 7. Destek gemileri (KURAL)

5 gemiden **2 farklı** gemi seçilir, beşi de temel oyundadır. Düzen'de ana gemi ve destekler ayrı bölümlerdedir. Seçim savaş şeridinde değil, envanterdeki **Düzen** bölümünde yapılır ve hemen uygulanır. İki gemi seçiliyken üçüncü seçilince hangisinin çıkacağı sorulur. Biri çıkarılıp yerine yenisi seçilene kadar savaşta eski ikili uçar.

Savaş başlayınca **Tank ana geminin önüne geçer**, öteki destekler arkada kalır. Eşya takılmaz, yalnızca seviye alırlar. Seviye resette sıfırlanır.

| Gemi | Etki (seviye 1, DENEME) | Seviye başına |
|---|---|---|
| Şifacı | 4 sn'de bir bütün filonun canının %3'ü | +%2 etki |
| Tank | Gelen atışların %40'ı ona gelir | +%1 etki |
| Güçlendirici | 4 sn'de bir ana gemiye güç yollar: 6 sn saldırı +%22 | +%2 etki |
| Bozucu | Bütün düşmanların saldırısı ve savunması -%10, bosslarda da. Toplam en çok -%30 | +%2 etki |
| Yağmacı | Düşmandan gelen altın ve materyal +%15. Ana geminin saldırısının %15'i kadar güçle ateş eder | +%2 etki (yalnızca kazanç) |

- Düşmanların ayrı bir savunma sayısı yoktur, "savunma -%10" aldıkları hasarın %10 artmasıdır.
- Yağmacı sandığın sıklığını ve içeriğini, tecrübeyi, özü ve Veri Kartı'nı değiştirmez. Seçiliyken kapalı kazanca da işler. Ateş hızı ana geminin hızıdır.

**Desteklerin canı vardır ve ölebilirler.** Canı biten destek patlar ve etkisi tamamen durur. **30 saniye** (DENEME, `savas.json`) sonra dolu canla savaşa döner, bu sürede yerinde tamir edilir (`dokuman/TAMIR.md`). Yeni bölüme herkes dolu canla başlar. Savaşı yalnızca ana geminin ölümü kaybettirir. Değerler ana geminin o anki özelliklerine göredir (DENEME):

| Gemi | Can | Savunma | Atışlardan payı |
|---|---|---|---|
| Şifacı | ×0,7 | ×1 | %20 |
| Tank | ×0,85 | ×1,5 | %40 |
| Güçlendirici | ×0,35 | ×1 | %20 |
| Bozucu | ×0,4 | ×1 | %20 |
| Yağmacı | ×0,5 | ×1 | %20 |

**10 ikilinin karşılaştırması** (`IKILI=1 npm run denge`, aynı güçte oyuncu, 3 sınıfın ortalaması). Her durumda en iyi olan ikili yoktur:

| Durum | En iyi | Sonra |
|---|---|---|
| Ana boss kazanma | Şifacı + Tank %54 | Şifacı + Bozucu %53, Şifacı + Güçlendirici %28 |
| Hızlı bölüm geçme | Güçlendirici + Bozucu 40 sn | Güçlendirici + Yağmacı 43 sn |
| Altın hızı | Güçlendirici + Yağmacı, Şifacı + Tank'ın 1,5 katı | Bozucu + Yağmacı 1,5 katı |
| Bölüm sonunda kalan can | Şifacı + Tank %87 | Şifacı + Bozucu %68, Tank + Bozucu %66 |

Yağmacı'lı ikililer altın toplar ama ana bossta zayıftır: bütün tur onlarla oynanınca son bossta (Z5-10) takılınabilir, orada destek değiştirmek gerekir.

En yüksek seviye 99. Seviye maliyeti altın ve Dişli, ilk seviye 1.500 altın ve 5 Dişli (DENEME), seviye başına altın ×1,09, Dişli ×1,077. Dişli çok biriktiği için 30.12.2026'da düşen miktar ve bedel birlikte yaklaşık dörtte bire indi, gelişme hızı aynı kaldı. Eski kayıttaki Dişli de dörtte bire iner.

## 8. Ekipman (KURAL)

**+ basma yoktur.** Örnek ekranlarda "+8" gibi yazılar varsa dikkate alınmaz.

### 10 modül yuvası
| Yuva | Ana özellik | Kime |
|---|---|---|
| Ana silah | Saldırı | Sınıfa özel |
| Yan silah | Saldırı ve Kritik Hasarı | Sınıfa özel |
| Kalkan | Savunma | Ortak |
| Zırh | Can | Ortak |
| Kalkan Üreteci | Can Yenileme | Ortak |
| Halka Reaktör | Yetenek Hasarı % | Ortak |
| Güç Çekirdeği | Saldırı % | Ortak |
| Devre | Bekleme Süresi % | Ortak |
| Radar | Kritik Şansı | Ortak |
| Motor | Saldırı Hızı % | Ortak |

| Sınıf | Ana silah | Yan silah |
|---|---|---|
| Avcı | Plazma Topu | Lazer |
| Muhafız | Ağır Top | Şok Yayıcı |
| Bombacı | Füze Rampası | Bomba Atar |
| Keskin (DLC) | Keskin Top | İkiz Railgun |
| Hayalet (DLC) | İyon Kılıcı | Gölge Torpido |
| Fırtına (DLC) | Tesla Top | Ark Yayıcı |
| Taşıyıcı (DLC) | Drone Yuvası | Nabız Yayıcı |

Oyuncunun sahip olmadığı DLC sınıflarının silahları düşmez.

### Eşya seviyesi (28.12.2026)
20 seviye vardır, hangisinin düşeceğini bölüm belirler (`ilerleme.json`, DENEME):

| Bölüm no | Bölümler | Düşen seviye | Seri |
|---|---|---|---|
| 1-5 | K1-1 … K1-5 | **Sv 1** | Hurda |
| 6-10 | K1-6 … K1-10 | **Sv 5** | Hurda |
| 11-20 | K2-1 … K2-10 | **Sv 10** | Buzul |
| 21-30 | K3-1 … K3-10 | **Sv 15** | Kovan |
| 31-40 | K4-1 … K4-10 | **Sv 20** | Güneş |
| 41-45 | K5-1 … K5-5 | **Sv 25** | Boşluk |
| 46-50 | K5-6 … K5-10 | **Sv 30** | Boşluk |
| 51-60 | N1-1 … N1-10 | **Sv 35** | Hurda |
| 61-70 | N2-1 … N2-10 | **Sv 40** | Buzul |
| 71-80 | N3-1 … N3-10 | **Sv 45** | Kovan |
| 81-90 | N4-1 … N4-10 | **Sv 50** | Güneş |
| 91-95 | N5-1 … N5-5 | **Sv 55** | Boşluk |
| 96-100 | N5-6 … N5-10 | **Sv 60** | Boşluk |
| 101-105 | Z1-1 … Z1-5 | **Sv 65** | Hurda |
| 106-110 | Z1-6 … Z1-10 | **Sv 70** | Hurda |
| 111-120 | Z2-1 … Z2-10 | **Sv 75** | Buzul |
| 121-130 | Z3-1 … Z3-10 | **Sv 80** | Kovan |
| 131-140 | Z4-1 … Z4-10 | **Sv 85** | Güneş |
| 141-145 | Z5-1 … Z5-5 | **Sv 90** | Boşluk |
| 146-150 | Z5-6 … Z5-10 | **Sv 95** | Boşluk |

- Seviye bölüm ilerledikçe hiç geriye gitmez, 20 seviyenin her biri düşer (testle denetlenir).
- **Takma şartı (KURAL):** geminin seviyesi eşyanın seviyesine eşit veya yüksek olmalı. Sandık, üretim, pazar, Oyuna Al ve Özel Depo dahil her eşyada geçerlidir. Hangi bölüme ulaşıldığı önemsizdir.
- Eşya seviyesi yükseltilemez.
- **Güç puanı:** eşyanın bütün özellikleri tek sayıda toplanır (ağırlıklar `esyalar.json` içindeki `gucAgirligi`). Karşılaştırma oku ve sıralama bunu kullanır, savaşta etkisi yoktur.

### Seriler
Eşyanın serisi ve görünüşü seviyesinden gelir: **Hurda**, **Buzul**, **Kovan**, **Güneş**, **Boşluk**. Sv 35, 65 ve 70 de Hurda görünümlüdür. İsim: seri + parça + seviye, örneğin "Boşluk Plazma Topu (Sv 90)".

Seri direnci (DENEME, parça başına %2, en fazla %20): Güneş yavaşlatmaya, Buzul yanmaya, Kovan zehre, Boşluk zayıflatmaya karşı. Hurda parça başına %1 altın verir.

### Nadirlik
| Nadirlik | Renk | Çarpan | Ek özellik yuvası |
|---|---|---|---|
| Sıradan | Gri | 1,00 | 0 |
| Sıra dışı | Yeşil | 1,33 | 1 |
| Nadir | Mavi | 1,67 | 2 |
| Epik | Mor | 2,33 | 3 |
| Efsanevi | Turuncu | 3,00 | 4 |
| Kadim | Kırmızı | 4,00 | 5 |
| Kozmik | Turkuaz | 5,25 | 6 |

**Kadim ve Kozmik yalnızca birleştirmeyle elde edilir** (28.12.2026), sandıktan çıkmaz. Çok nadir olmaları bilerek böyledir: iki basamak da %50 şanslıdır (29.12.2026).

### Ana özellik değerleri
Düz değerler 20 seviyede 2 katına çıkar: `taban * 2^((seviye-8)/20) * çarpan`, yuvarlanır, en az 1'dir.

| Parça | Taban |
|---|---|
| Ana silah saldırı | 3 |
| Yan silah saldırı | 2 |
| Kalkan savunma | 3 |
| Zırh can | 30 |
| Üreteç can yenileme | 1 / sn |

Yüzdeler **2 katına çıkmaz**, Sv 1 Sıradan'dan Sv 95 Efsanevi'ye doğru yavaş artar:

| Parça | En düşük | En yüksek |
|---|---|---|
| Halka Reaktör | %3 | %30 |
| Güç Çekirdeği | %2 | %20 |
| Devre | -%1 | -%8 |
| Radar | %1 | %10 |
| Motor | %2 | %15 |
| Yan silah kritik hasarı | %3 | %30 |

Hesap: `t = (4*(seviye-1)/94 + (çarpan-1)/2) / 5`, değer = en düşük + (en yüksek - en düşük) × t.

### Sabit özellikler (28.12.2026)
Eşyanın kendiliğinden gelen özellikleri Efsanevi'den sonra artar: Sıradan-Epik **1**, Efsanevi **2**, Kadim **3**, Kozmik **4**. Yan silahın ana özelliği zaten iki tane olduğu için onda 2 / 3 / 4 / 5'tir. Bunlar Veri Kartı yuvalarından ayrıdır, kart istemez. Hangi parçaya sırayla ne geldiği bellidir, rastgele değildir (değerler DENEME, `esyalar.json` içinde `sabitOzellikler`):

| Parça | Efsanevi | Kadim | Kozmik |
|---|---|---|---|
| Ana silah | Kritik Hasarı | Saldırı Hızı | Boss Hasarı |
| Yan silah | Kritik Şansı | Saldırı % | Boss Hasarı |
| Kalkan | Can % | Savunma % | Bekleme Süresi |
| Zırh | Savunma % | Can % | Saldırı % |
| Kalkan Üreteci | Can % | Savunma % | Yetenek Hasarı |
| Halka Reaktör | Bekleme Süresi | Saldırı % | Kritik Hasarı |
| Güç Çekirdeği | Kritik Hasarı | Boss Hasarı | Saldırı Hızı |
| Devre | Yetenek Hasarı | Saldırı Hızı | Can % |
| Radar | Kritik Hasarı | Boss Hasarı | Saldırı % |
| Motor | Saldırı % | Kritik Şansı | Can % |

### Ek özellik ve Veri Kartı
- Eşyalar **ek özelliksiz** çıkar.
- **Veri Kartı** bosslardan düşer: her bossun turdaki ilk yenilişinde kesin (mini 1, ana 2), sonrakilerde %25.
- **Kartlar renklidir (KURAL, 30.12.2026):** Sıra Dışı yeşil, Nadir mavi, Epik mor, Efsanevi turuncu, Kadim kırmızı, Kozmik turkuaz. Her eşya yalnızca kendi nadirliğinin kartını kabul eder, Yeniden İşle de öyle. Kartlar birbirine çevrilmez.
- Kartın rengi zorluğa göre şansla belirlenir (DENEME, `ekonomi.json` `kartAgirligi`):

| Zorluk | Sıra Dışı | Nadir | Epik | Efsanevi | Kadim | Kozmik |
|---|---|---|---|---|---|---|
| Kolay | %38 | %42 | %16 | %4 | - | - |
| Normal | %14 | %36 | %34 | %14 | %2 | - |
| Zor | - | %20 | %40 | %30 | %8 | %2 |

- Eski kayıttaki renksiz kartlar sırayla Nadir, Epik ve Efsanevi karta döner.
- 1 kart, boş bir yuvaya 1 rastgele ek özellik basar.
- Kart basılan eşya **artık Steam'e çekilemez**. Önce açık bir uyarı ve onay gösterilir.
- **Yeniden İşle:** yalnızca Epik (1 yuva), Efsanevi (2 yuva), Kadim ve Kozmik (3 yuva). Değişecek yuva ilk seferde seçilir ve sabitlenir. Ücreti 1 Veri Kartı ve altın. Yeni sonuç beğenilmezse eskisi kalır, ücret iade edilmez.
- Havuz: Saldırı, Can, Savunma, Kritik Şansı, Kritik Hasarı, Saldırı Hızı, Boss Hasarı, Yetenek Hasarı, Altın, Tecrübe.

Uygulama kararları (8. adım, DENEME):
- Değer aralıkları `esyalar.json` içindeki `ekOzellikler`'dedir: Saldırı %1-4, Can ve Savunma %1-5, Kritik Şansı %0,5-2, Kritik ve Yetenek Hasarı %2-8, Saldırı Hızı %1-3, Boss Hasarı %2-6, Altın %2-6, Tecrübe %1-4. Yüksek seviyeli eşyada aralığın üst kısmı gelir.
- Bir eşyada aynı ek özellik iki kez çıkmaz.
- Yeniden İşle altını Sv 8'de 2.000, 20 seviyede 2,4 katına çıkar. Seçim yapılmadan oyun kapanırsa iki sonuç da saklanır.

### Setler
Yalnızca 8 ortak parçada, Nadir ve üstünde. Set, eşya çıkarken rastgele belirlenir. 6+2 veya 4+4 karıştırılabilir. Kuantum 6, süreli yeteneklerde süreyi 2 katına çıkarır.

| Set | 2 parça | 4 parça | 6 parça |
|---|---|---|---|
| Nova | Saldırı +%10 | Kritik Hasarı +%25 | Kritikler %30 hasarlı küçük patlama yapar |
| Titan | Can +%10 | Savunma +%20 | Dalga başında %15 kalkan |
| Kuantum | Yetenek Hasarı +%10 | Bekleme -%15 | %20 şansla yetenek iki kez çalışır |
| Korsan | Altın +%15 | Materyal +%15 | Bosslar 2 kat materyal bırakır |

### Parçala
Nadirliğe göre altın ve 1 / 2 / 4 / 8 / 16 / 32 / 64 rastgele materyal. İyi eşyada kristal çıkma şansı yüksektir. **Kilitli** eşya parçalanamaz, birleştirilemez, Steam'e çekilemez.

**Toplu parçala (`STARBELT.md` 3):** Düğme seçim modunu açar, hiçbir eşya seçili gelmez. Eşyaya basınca ya da basılı tutup üstünden geçince seçilir. "Hepsini seç" yalnızca Sıradan, Sıra dışı ve Nadir için vardır, kart basılmış eşyayı atlar. Takılı, kilitli, zincirli ve depodaki eşya seçilemez. Altın kesin, materyal toplam adet olarak yazar. Onayda Epik ve üstü ile kart basılmışlar resmi ve adıyla listelenir.

### Üretim: birleştirme (29.12.2026, `ARAYUZ.md` 5)
Temel ve Gelişmiş Üretim ile sektör cevherleri kalktı. Düşmandan ve parçalamadan cevher düşmez, parçalamanın cevher payı dişli olur. Eski kayıttaki cevher 1'e 1 dişliye döner.

- **Aynı nadirlikten 9 eşya, bir üst nadirlikten 1 eşya verir.** Efsanevi'ye kadar kesindir. **Efsanevi → Kadim ve Kadim → Kozmik %50 (KURAL).** Şans tutmazsa konan 9 eşya kaybolur (`basarisizlikta_iade: 0`). Şansı artıran bonus yoktur.
- Seviye grupları 1-5, 10-15 … 90-95. Yalnızca aynı grup birlikte konur. Çıkan seviye, konan eşyaların oranıyla gruptaki iki seviyeden biridir; kristal orana katılmaz.
- Eksik yer kristalle dolar: yer başına 5, en fazla 4 yer. Sıradan, Sıra dışı ve Nadir'de mavi, Epik'te mor kristal. Efsanevi ve Kadim'de kristal kullanılamaz.
- Parça rastgeledir ve her birleştirmeden sonra seçim Rastgele'ye döner. Altınla seçilebilir: `6100 × 1,051^sv × saat` (DENEME, `parcaSecme`), iki anlamlı basamağa yuvarlanır. `sv` konanların en yüksek seviyesi; `saat` çıkacak nadirliğe göre 2, 6, 24, 72, 240, 720. İndirim en çok %30. Başarısızlıkta alınmaz. Rastgele silah sahip olunan sınıflardan, seçilen silah oynanan geminin silahından gelir.
- Taban, `npm run denge` ile 3 oyuncunun Sv 3-92 arası 376 saatlik kazancından ölçüldü (`STARBELT.md` tahmini 9000 × 1,047^sv idi, düşük seviyede gerçeğin iki katıydı).
- Takılı, kilitli, zincirli, depodaki ve seçimi bekleyen eşya konamaz. Kart basılmış eşya konunca ve %50'lik basamaklarda onay sorulur.
- Sonuç basıldığı anda belirlenip kaydedilir, canlandırma yalnızca gösterir (kesin basamak 2,75 sn, şanslı basamak 3,5 sn civarı, basınca atlanır). Şanslı basamakta iki sonuç da gerilim bölümünün sonuna kadar aynı görünür.
- Menüdeki bildirim, kristal harcamadan yapılabilen birleştirmeleri sayar.

## 9. Sandıklar (KURAL)

Eşya düşmanlardan doğrudan düşmez, **sandıktan** çıkar.

| | Normal sandık | Boss sandığı |
|---|---|---|
| Düşüş | Yaklaşık 10 dakikada bir | Boss yenilince, en sık 2 saatte bir |
| En fazla birikme | 10 | 5 |
| İçerik | 1 eşya | 1 eşya ve materyal |
| Sıradan | %60 | - |
| Sıra dışı | %25 | - |
| Nadir | %11 | %75 |
| Epik | %3,5 | %22 |
| Efsanevi | %0,5 | %3 |

- **Seviye sandığın düştüğü bölümden gelir** ve sonradan değişmez. Sandık düğmesinde sıradaki sandığın seviyesi yazar.
- Normal sandık: %70 bölümün seviyesi, %30 bir alt seviye (Sv 1'de hep Sv 1). Boss sandığı her zaman bölümün seviyesini düşürür.
- **Elle açma** her an yapılabilir. **Otomatik açma** açılıp kapatılır, 15 dakikada 1 sandık açar, boss sandığına öncelik verir. Elle açılışın görünüşü `dokuman/SANDIK.md`'dedir. Şeritteki sandığa basınca envantere girmeden, savaşın üstündeki küçük pencerede açılır (envanter açıksa onun içinde). Otomatik açma ekranı bölmez, simge parlar.
- Stok doluyken yeni sandık düşmez.
- Çanta 120 yer, hayat ağacıyla 200. Sayfa yoktur, tek liste aşağı kayar. **Düzenle** sırayı bozmadan boşlukları kapatır. Eşya sürüklenip bırakıldığı gözde kalır, dolu göze bırakılırsa yer değiştirirler. Yeni eşya ilk boş göze girer. Materyaller de "Tümü"nde görünür ve taşınır, ama 120 yerden saymaz: eldeki her çeşit için bir göz eklenir. **Sırala** onları eşyaların arkasına koyar.
- Bütün eşyalar oyun içinde üretilir. Steam yalnızca oyuncunun kendi seçtiği eşyayı alır (13. bölüm).
- Steam'e çekilen (zincirli) eşya çantada görünmez ve yer tutmaz, yalnızca Steam'e Çek ekranındaki "Steam'deki eşyaların" bölümünde durur. Geri çekmek için çantada boş yer gerekir.
- Sandık ve anahtar **gerçek parayla satılmaz**.
- Örnek envanter ekranında sayaçlar ters: normal sandık /10, boss sandığı /5 olmalı.

## 10. Materyaller

| Materyal | Kullanım |
|---|---|
| Dişli | Destek seviyesi |
| Mavi Kristal, Mor Kristal | Birleştirmede eksik yerler |
| Veri Kartı | Ek özellik, Yeniden İşle |
| Yaşam Özü | Hayat ağacı |

`materyal/yedek` klasöründeki görsellerin şimdilik görevi yok.

## 11. Hayat ağacı (KURAL)

Bütün sınıflar **aynı** ağacı kullanır. **Resette sıfırlanmaz**, puanı geri alınamaz. Açmak **öz ve altın** ister. Doldurmak aylar sürmelidir.

### Yapı
- Ortada **Kök**, 6 dal, dal başına 6 halka, halka başına 4 küçük (5'er seviye) ve 1 büyük düğüm: 180 düğüm. Sonda **Taç**.
- **Öncekini açmadan sonraki açılmaz** (28.12.2026): Her düğüm, çizgiyle bağlı olduğu önceki düğümlerin hepsinden en az 1 seviye ister.
- Sonraki halka, önceki halkanın büyük düğümü alınınca açılır. Büyük düğüm için o halkada en az 10 küçük seviye gerekir.

| Halka | Küçük seviye başına öz | Küçük seviye başına altın (DENEME) | Büyük düğüm özü |
|---|---|---|---|
| 1 | 1 | 1.000 | 5 |
| 2 | 2 | 5.000 | 10 |
| 3 | 3 | 25.000 | 15 |
| 4 | 4 | 125.000 | 20 |
| 5 | 5 | 600.000 | 25 |
| 6 | 6 | 3.000.000 | 30 |

Büyük düğümün altını, o halkanın küçük seviye altınının 5 katıdır.

- **Kök:** 10 öz, 5.000 altın. **2. yetenek yuvasını** açar.
- **Taç:** 140 öz, bütün düğümler dolunca. Bütün özellikler +%10. Ardından **Sonsuz Dal**: her 50 öz ve 10.000.000 altın +%0,5 güç.
- **Toplam 3.300 öz.**

### Öz kazancı
Her sınıf seviyesi 1, mini boss 2, ana boss 5 (her biri turda ilk kez), reset 25. Tek sınıfla turda 169, yani yaklaşık 20 tur. 3 sınıfla 367, yaklaşık 9 tur.

### Küçük düğümler, seviye başına
| Dal | 4 bonus |
|---|---|
| Zenginlik | Altın +%2, Materyal +%2, Parçalama altını +%2, Boss altını +%2 |
| Savaş | Saldırı +%0,6, Saldırı Hızı +%0,4, Kritik Hasarı +1 puan, Boss Hasarı +%1 |
| Dayanıklılık | Can +%1, Savunma +%0,6, Can Yenileme +%1, Bosstan alınan hasar -%0,4 |
| Keşif | Tecrübe +%2, Nadir materyal şansı +%1, Veri Kartı düşme şansı +%1 (göreli), Dalga geçiş hızı +%0,4 |
| Filo | Destek etkisi +%1, Destek canı +%1, Devre dışı kalma cezası -%1, Destek maliyeti -%1 |
| Atölye | Parça seçme ücreti -%1, Yeniden İşle maliyeti -%1, Parçalama materyali +%1, Puan iade ücreti -%2 |

### Büyük düğümler, 1. halkadan 6. halkaya
- **Zenginlik:** çanta +20 / %5 çift altın / çanta +20 / bossta +%50 materyal / çanta +40 / Ustalık
- **Savaş:** dalganın ilk atışı kritik / canı %25 altındaki düşmana +%15 / yetenek hasarı +%10 / bossun ilk 10 sn'sinde +%20 / bekleme -%10 / Ustalık
- **Dayanıklılık:** dalga başında %5 kalkan / dalga sonunda %5 can / kalkan %10 olur / yenilince 2 yerine 1 bölüm geri / ölümcül vuruşta 2 sn dayanma / Ustalık
- **Keşif:** ilk 5 halkada kapalıyken kazanç +1 saat / Ustalık
- **Filo:** destekler resetten sonra 5 / 10 / 15 / 20 / 25. seviyeden başlar / Ustalık
- **Atölye:** normal sandık stoğu +2 / otomatik açma 12 dk / boss sandığı stoğu +1 / resetten sonra 5. seviyeden başlama / otomatik açma 10 dk / Ustalık

**Ustalık:** O daldaki bütün küçük bonuslar %10 güçlenir.

Sandıktan çıkan eşyanın oranı ve düşme sıklığı **hiçbir bonusla değişmez**, çünkü bunları Steam belirler.

### Ekran
Görünüş ve ölçüler `ARAYUZ.md` 7. bölümde ve `referans/arayuz/hayat_agaci.png`'dedir (29.12.2026).
- Tek ekrana sığmaz, **sürüklenerek gezilen, yakınlaştırılan bir haritadır.** Solda 6 dal düğmesi (dolan düğüm sayısı ve çubuğu), küçük harita, Merkez, − ve +. Dala basınca harita o dala kayar ve dalın sıradaki düğümü seçilir.
- Her dalın kendi rengi vardır, haritanın o dilimi de hafifçe bu renktedir. Dolu düğüm altın kenarlı, alınmış ve açılabilir olan dalın renginde, kilitli soluk ama görünürdür. Küçük düğümün altında 5 seviye elması durur. İkonlar `gorseller/hayat_agaci/dugum/`.
- Sağdaki kartta seviye, şimdiki ve sonraki değer, bedel, **Geliştir** ve **Hepsini ver** (öz ve altının yettiği kadar seviye) vardır.

Yerleşim (dünya birimi):

```
aci  = -90° + dalNo*60°
halka baslangici d = 190 + halka*330          (halka 0-5)
yan aralik s = 70 + halka*16
kucuk dugumler: (d+60, ±s), (d+175, ±s*1.35)   (dal ekseninde mesafe, yana kayma)
buyuk dugum:    (d+275, 0)
kivrim: noktayi kok etrafinda 0.10*sin(mesafe/420 + dalNo) radyan dondur
baglantilar: onceki buyuk -> 2 yakin kucuk -> 2 uzak kucuk -> buyuk
```

Uygulama kararları (7. adım, DENEME):
- 1. halkalar Kök alınınca açılır. Taç, dalların bittiği dış çemberde durur.
- Boss bonusları mini boss dahil bütün bosslarda geçerlidir. "Ölümcül vuruşta dayanma" bölümde bir kez çalışır.
- Taç bütün özellikleri 1,10 ile çarpar. Sonsuz Dal'ın "güç"ü saldırı, can ve savunmadır.
- Tacın altın bedeli yoktur, yalnızca öz ister.
- **Devre dışı kalma cezası** desteğin dönüş süresidir, düğümün her seviyesi %1 kısaltır.
- Reset bonusları (destek ve başlangıç seviyesi) bir sonraki resette işler.

## 12. Reset (KURAL)

Zor'daki Boşluk Efendisi (Z5-10) yenilince isteğe bağlı açılır.

**Sıfırlanır:** bölüm ilerlemesi, bütün sınıf seviyeleri ve yetenek puanları, destek seviyeleri, materyaller, bütün eşyalar.
**Kalır:** hayat ağacı, Yaşam Özü, altın, sahip olunan sınıflar, Özel Depo.

- Çantadaki, gemilerdeki ve açılmamış sandıklardaki **bütün eşyalar altına çevrilir**. Altın hayat ağacında harcanır.
- Altın karşılığı bilerek düşük tutulur, pazardan ucuz eşya toplayıp ağacı doldurmak kârlı olmamalı.
- **Zincirli eşya altına çevrilmez**, zincirli kalır.
- Terfi ekranı (`ARAYUZ.md` 11) kaybedilecek Epik ve üstü eşyaları **"Silinmeden kurtar"** kutusunda kendi resimleriyle gösterir. Zincirli ve Özel Depo'daki eşyalar burada görünmez. "Steam'e Çek" ve "Özel Depo'ya koy" ilgili ekranı bu eşyalar seçili açar; takılı olanlar önce çıkarılmalıdır. "TERFİ ET" bir onay penceresi açar: değerli eşya sayısı yeniden uyarılır ve **yazarak onay** istenir. Kilitliyken 150 bölümlük ilerleme çubuğu görünür.
- **Özel Depo (DLC, 4 yuva):** İçindekiler resette silinmez. Terfide sınıf seviyeleri sıfırlandığı için saklanan eşya, geminin seviyesi yetene kadar takılamaz. Depodaki eşya çantadan tamamen çıkar; takılamaz, parçalanamaz, üretime girmez. Çanta doluyken geri alınamaz.
- Her resette düşman gücü ve altın/tecrübe ödülü +%5.

### Rütbe (KURAL)
Ayrı bir sistem değildir, **reset sayısının adıdır**. Güç, bonus ya da ödül vermez, ayrıca kaydedilmez. Oyuncu "reset" yerine "terfi" görür.

| Reset | Rütbe | Reset | Rütbe | Reset | Rütbe | Reset | Rütbe |
|---|---|---|---|---|---|---|---|
| 0 | Er | 4 | Asteğmen | 8 | Binbaşı | 12 | Tümgeneral |
| 1 | Onbaşı | 5 | Teğmen | 9 | Yarbay | 13 | Korgeneral |
| 2 | Çavuş | 6 | Üsteğmen | 10 | Albay | 14 | Orgeneral |
| 3 | Üstçavuş | 7 | Yüzbaşı | 11 | Tuğgeneral | 15 | Galaksi Mareşali |

- 16. resetten itibaren rozet aynı kalır, sayı artar: "Galaksi Mareşali 2", "3"...
- Rozetler `gorseller/rutbe/` içindedir, dosya adının başındaki sayı gereken resettir. Örnek: `referans/rutbeler_ve_destekler.png` (oradaki oyuncu paneli ve şeritteki rozet geçersizdir).
- Rozet ve rütbe adı **yalnızca Envanter'de** görünür, savaş şeridinde yazmaz.
- Reset düğmesi **"Terfi Et"**tir. Ekranda şimdiki ve sonraki rozet yan yana görünür.
- Reset bitince terfi ekranı açılır: rozet büyüyerek gelir, `yildiz_isilti_8kare.png` oynar, "Tebrikler, artık Albay'sın!" yazar. Tıklayınca kapanır.

Uygulama (DENEME):
- Giriş Envanter'de geminin üstündeki **rütbe düğmesidir**. Son boss yenilince altın renge döner, şeritte de yazı çıkar.
- Onay için "TERFİ" yazılır (İngilizcede "PROMOTE"). Büyük küçük harf ve i/ı fark etmez.
- Eşya altını, parçalama altınının **yarısıdır** ve hayat ağacıyla artmaz. Açılmamış sandık, içinden çıkabileceklerin ortalamasını verir.
- Bir eşyanın tüketimi onaylanmazsa reset durur: o ana kadar çevrilenlerin altını verilmiştir, ilerleme silinmez, tekrar denenebilir.
- Resetten hemen önce kayıt `kayit.json.reset-1`, `-2`... olarak yedeklenir. Yedek alınamazsa reset yapılmaz.
- Destek ve sınıf seçimi kalır. Ağaçtan 5. seviyede başlanırsa atlanan seviyelerin özü resette verilir.
- Özel Depo envanterde ayrı sekmedir. DLC yoksa içindekiler geri alınabilir ama yenisi konamaz. Geliştirmede Ayarlar'dan açılır.

## 13. Steam (KURAL, 29.12.2026)

### Steam'e Çek
- Bütün eşyalar oyunda üretilir. Oyuncu **Epik, Efsanevi, Kadim ve Kozmik** eşyasını Steam envanterine çekip pazarda satabilir. Nadirlik başına ayrı sınır yoktur, isteyen 4 Kozmik çeker.
- Çekilemeyenler: kart basılmış, kuşanılı, Özel Depo'daki, kilitli ve zincirli eşya. Üretilen ve birleştirilen eşya çekilir (29.12.2026).
- **4 yuva herkese, 2 yuva Özel Depo DLC'sine.** Eşya çekilince yuva **7 gün** kilitlenir. Satılsa ya da ilana konsa da süre bitmeden açılmaz, bitince eşya satılmamış olsa da açılır.
- Ekran Envanter'in sağ üstündeki "Steam'e Çek" düğmesiyle açılır (örnek `referans/arayuz/steam_cek.png`). Üstte boş yuva sayısı ve sıradaki yuvanın açılışına kalan süre yazar. Eşyaya basınca ya da sürükleyince yuvaya girer, düğmeye basıp onaylayana kadar hiçbir şey değişmez.
- Eşyalar sırayla işlenir, biri başarısız olursa ötekiler etkilenmez. Steam'in hakkı gelmediyse eşya "Sırada" bekler ve kendiliğinden gider.

### Zincir
- Çekilen eşya çantada aynı gözde zincirlenir: takılamaz, taşınamaz, parçalanamaz, kart basılamaz, birleştirilemez, depoya konamaz. Toplu işlemler ve terfi atlar.
- Görsel gelene kadar (`gorseller/zincir/zincir_8kare.png`) kodla çizilir.
- **7 gün geri alınamaz (29.12.2026):** Çekilen eşya Steam envanterine gider, 7 gün dolmadan oyuna alınamaz (`geriAlmaGun`). Kalan süre eşyanın altında yazar. İlana konup iptal edilen eşyada da süre ilk çekildiği andan sayılır. Pazardan alınan eşyada bekleme yoktur.
- **Geri çekme sırası (KURAL):** Steam eşyayı silip yerine satılamayan ve takas edilemeyen "geri dönüş fişi" verir (`ExchangeItems`, tek işlem). Oyun fişi görünce eşyanın zincirini açar, kaydeder, sonra fişi tüketir. Hangi eşya için istendiği istekten önce deftere yazılır, kullanılan fişin numarası saklanır, aynı anda tek geri çekme yürür. Eşya Steam'de yok diye oyunda açılmaz, fiş gerekir.
- **Satış:** Envanter tam okunup eşya iki kez bulunamazsa "Steam'de görünmüyor" yazar. 3 gün görünmezse (`gorunmezBeklemeGun`, DENEME) satılmış sayılır, zincirli kopya silinir ve bildirilir. İlandan geri alınırsa yeniden görünür.
- Süreler Steam'in sunucu saatinden hesaplanır. Pazardan alınan eşyada bekleme yoktur (DENEME).
- **Oyuna Al:** 7 gün dolunca açılır. Önce Steam eşyayı kendi envanterinden siler, bu onaylanmadan oyuna hiçbir şey gelmez, sonra zincir kırılır. Pazardan alınan eşya için boş göz gerekir, seviye kuralı aynen geçerlidir. Kart basılmamış eşyanın değerleri çeşidinden gelir, bu yüzden pazardan dönen eşya ilk hâliyle birebir aynıdır.
- **Satış:** eşya iki tam okumada Steam envanterinde yoksa zincirli kopya silinir ve bildirim çıkar. Bağlantı yoksa ya da liste eksikse asla silinmez. Steam satışla ilanı ayırmaz; iptal edilen ilanın eşyası "Steam'deki eşyaların" listesinden geri alınır.

### Sınırları Steam uygular
Kendi sunucumuz yok. Steam, çekilen eşyanın oyunda gerçekten düştüğünü bilemez. Bu yüzden hileci durdurulmaz, sınırlanır. Oyunu kurcalamak şunları aşamaz:
- İki ayrı `playtimegenerator`: 7 günde 4 hak ve 7 günde 2 hak. Hak satılamaz, takas edilemez; `ExchangeItems` ile seçilen eşyaya çevrilir. Alınıp kullanılmayan hak yanmaz.
- DLC hakkı, yalnızca DLC sahibine verilen belgeyle kullanılır.
- Sv 35 ve üstü 30 saat, Sv 65 ve üstü 120 saat oyun süresi belgesi ister (DENEME).
- Pazar satışı açılışta **açıktır** (`pazarAcik`).
- Sayılar `src/veri/steamEsya.json` içindedir.

### Teknik
- **Tanımlar:** parça + seviye + nadirlik + set. 14 silah × 20 seviye × 4 nadirlik = 1.120, 8 ortak parça × 20 × 4 × 4 set = 2.560, toplam **3.680** ve 12 hak/belge tanımı. `npm run steam:esya` dosyayı `dist/steam_esyalar.json` olarak üretir. Numara hep 1.000.000'un altındadır.
- `src/mantik/steamCekme.ts` işlemi yürütür. Her adım Steam'e gitmeden önce ayrı bir **deftere** (`steam_defteri.json`) yazılır: oyun nerede kapanırsa kapansın eşya kaybolmaz, eski kayda dönülse de çoğalmaz. Cevap belirsizse eşya, Steam envanteri okunana kadar kilitli kalır.
- AppID gelene kadar geliştirici sürümünde `SahteSteam` çalışır ve kuralları yüklenecek tanımlardan okur. Gerçek bağlantı `src/pencere/steamKur.ts` içinde kurulacak; o zamana kadar satış sürümünde sekme "Steam bağlı değil" der.
- AppID gelince denenecekler: takas edilen eşyanın satılabilir gelmesi, `drop_interval` 1 dakika, belgenin takasta geri gelmesi, ilandaki eşyanın envanter listesindeki hâli, 7 günlük takas kilidinin olup olmadığı.
- Mağaza sayfasında **yapay zekâ kullanımı beyan edilir**: görseller yapay zekâ ile üretildi.
- DLC: 4 ek sınıf, Özel Depo, Filo Simgeleri (Filo Adı Renkleri'ni içerir), Filo Adı Renkleri, Ad Renkleri, Filo Büyütme. Sırada: giriş hakkı ve Pazar (`SIRADAKI.md`).

## 14. Sıralama (KURAL, 28.12.2026)

Görseller `gorseller/siralama_ekrani/`, görünüş `ARAYUZ.md` 10 (kürsü `pencere.png`den kesilir), ayarlar `src/veri/siralama.json`.

### Giriş ve kaynak
- Kayıt ve şifre yok. Oyuncu Steam kimliğiyle tanınır, adı ve resmi Steam'den gelir.
- Steam kapalıysa ya da internet yoksa oyun sürer, sıralamada "Steam bağlantısı yok" yazar.
- Oyun yalnızca `SiralamaKaynagi` arayüzünü bilir. Kaynakları: **Örnek** (sahte oyuncular, yalnız geliştirici sürümünde), **Steam** ve Steam gelene kadar arkadaş denemesinde **deneme sunucusu** (`SUNUCU.md`, oyuncu adını kendi seçer).
- AppID `src/veri/steam.json` dosyasındadır, 0 iken Steam kapalıdır.
- Kütüphane `steamworks-ffi-node`: bakımı sürüyor, sıralamaları ek veriyle destekliyor ve projede zaten kullanılan koffi ile çalışıyor. `steamworks.js` 2024'ten beri yenilenmiyor.

### Sürümler
- **Geliştirici sürümü** (`npm run paket`): Admin paneli, test düğmeleri ve Örnek kaynak vardır, gerçek listeye skor göndermez.
- **Oyuncu sürümü** (`npm run paket:oyuncu`): Admin düğmesinin yerinde Sıralama vardır. `#gelistirici` ile `#son` arasındaki kod derlemeye girmez, her derlemeden sonra `arac/oyuncuDenetle.mjs` bunu denetler.

### 12 sıralama
| Kod | Puan | Ekranda |
|---|---|---|
| seviye | en yüksek sınıf seviyesi × 1000 + bütün sınıf seviyelerinin toplamı | Seviye 87 |
| bolum | en ileri bölüm (1-150) × 1000 + rütbe | Zor · Boşluk 10 |
| hasar | tek vuruşta en yüksek hasar | sayı |
| sure | oyunun açık olduğu süre, kapalı geçen zaman sayılmaz | 128 saat |
| rutbe | terfi × 1000 + bölüm | rütbe adı |
| guc | kuşanılı geminin en yüksek gücü | sayı |
| boss, dusman, altin, efsanevi, sandik | tüm zamanların toplamı, terfide silinmez | sayı |
| hizli_boss | Boşluk Efendisi'ni en kısa yenme süresi (ms), az olan üstte, yenmeyen görünmez | 48,35 sn |

- Boss sayısına mini, orta ve ana bosslar girer. Efsanevi sayısına sandıktan, üretimden ve başarılı birleştirmeden gelen Efsanevi ve üstü girer.
- Gemi gücü = saldırı × hız × kritik ortalaması × 10 + can + savunma × 5 (DENEME).

### Süzgeçler
- Herkes / Arkadaşlar. Tüm Zamanlar / Bu Hafta. Sınıf: Hepsi ya da bir sınıf.
- Bu Hafta yalnız hasar, sure, boss, dusman, altin, efsanevi ve sandik için açıktır. Her haftanın ayrı listesi vardır, hafta UTC pazartesi başlar.
- Sınıf süzgeci yalnız seviye, bolum, hasar, guc ve hizli_boss için, Tüm Zamanlar'da açıktır. Her sınıfın ayrı listesi vardır.
- İlk 100 görünür. Oyuncunun sırası altta hep durur, listede yoksa "Henüz sıralamada değilsin" yazar. Kendi satırı mavi parlar.

### Steam sınırları
- Puan int32'dir. Altın bine bölünüp gönderilir, öteki puanlar taşarsa üst sınırda kalır. Tam değer ek verededir.
- Ek veri (en fazla 64 int32): biçim, sınıf, seviye, rütbe, gemi, gerçek değerin iki parçası.
- 10 dakikada en fazla 10 skor, aynı anda tek istek. Kuyruk 5 dakikada bir en fazla 5 değişen skoru gönderir, önce rekorlar. Gönderilemeyen skor diskte bekler.
- Skorlar KeepBest ile yazılır. Listeler 60 sn önbellekte kalır.

### Hile kontrolü
- Göndermeden önce: seviye en fazla 99, bölüm en fazla 150, süre gerçek zamandan fazla olamaz, hasar geminin gücüyle mümkün olandan yüksek olamaz. Uymayan gönderilmez.
- Geliştirici sürümünden ve test düğmesi kullanılmış kayıttan skor gitmez.
- Steam yayıncı anahtarı oyuna ve koda asla konmaz.
- Gönderim `SkorYazici` arayüzündedir. İleride sunucu üzerinden güvenilir (Trusted) yazmaya yalnız bu parça değişerek geçilir.

## 15. Ekranlar

1. **Savaş şeridi:** Görev çubuğunun üstünde, ince, saydam çerçeveli, hep üstte. Solda gemi ve 2 destek, sağda düşmanlar, can barı, bölüm yazısı, boss barı, 2 sandık sayacı. Şeridin altında **menü çubuğu** vardır (düzeni 26. bölümde; Steam'e Çek, Envanter'den açılır). Kırmızı bildirim sayıları Ayarlar'dan kapatılır. Düğmeye basınca ana pencere **savaş alanının hemen üstüne bitişik** ve şeritle aynı katmanda açılır, aynı düğmeye yeniden basınca kapanır.
2. **Envanter** (`ARAYUZ.md` 4): Solda geminin üstten görünümü ve 10 yuva, sağda çanta. Eşya seçilmemişken 5 sıra, seçilince 3 sıra ve altında eşya kartı görünür, boş yere basınca kart kapanır. Kartta takılı eşyayla karşılaştırma ve düğmeler vardır. Büyüteç ayrıntılı değerleri açar: her değerin gemi, eşya, yetenek ve hayat ağacından gelen payı, değere basınca tek tek kaynakları. Özel Depo sekmesinde 4 göz ve çanta birlikte görünür.
3. **Yetenekler** (`ARAYUZ.md` 6): 3 pasif dalı, aktif skiller, canlı önizleme ve seçili skill tek ekranda (6. bölüm).
4. **Hayat Ağacı** (`ARAYUZ.md` 7): Gezilen harita, solda dallar, sağda düğüm kartı (11. bölüm).
5. **Harita:** Zorluk (Kolay, Normal, Zor), sektör ve bölüm seçimi.
6. **Düzen** (`ARAYUZ.md` 9): iki bölüm. Ana gemide 7 sınıf kartı ve DLC'si eksik olana Steam sayfasını açan 8. kart, destekte 5 gemi (2 seçim, seviye, geliştirme). Kartta görünen 3 skill `siniflar.json` `onemli` listesindedir, basınca geminin tanıtımı açılır. DLC sayfasının numarası `steam.json` `gemiDlcAppId`dir, 0 iken düğme "henüz hazır değil" der.
7. **Üretim** (`ARAYUZ.md` 5), **Özel Depo**, **Sıralama** (`ARAYUZ.md` 10), **Terfi** (`ARAYUZ.md` 11).
8. **Ayarlar** (`ARAYUZ.md` 12): Ses, Görüntü, Şerit ve pencere, Genel. "Kaydı yedekle", kaydın tarihli kopyasını kayıt klasöründeki `yedekler` içine koyar ve klasörü açar, eski yedekler silinmez. "Bilgisayar açılınca başlat" yalnızca paketlenmiş oyunda çalışır.

Butonlar, çerçeveler, barlar ve kartlar **kodla** çizilir, görünüş `dokuman/ARAYUZ.md` 1. bölümdedir.

**Ortak bileşenler:** Bütün pencereler 944×532 tasarım pikselidir ve pencere boyutu ayarıyla topluca büyür. Düğme (mavi, altın, soluk, kırmızı), sekme, panel, eşya kutusu, altın seçim çerçevesi, anahtar ve alt çubuk (altın, "Otomatik aç" kutusu, 2 sandık) tek yerde tanımlıdır (`envanter/stil.css`).

### Eşya seviyesi ekranda
- Eşya kutusunun sol üstünde yalnızca seviye sayısı, sağ üstünde silahın sınıf amblemi, sol altında takılıya göre yeşil ya da kırmızı ok, sağ altında Steam damgası vardır. Seviye yetmiyorsa sayı kırmızı, eşya soluktur ve kartta "45. seviyede takılır" yazar. Seçili eşyayı parlak altın çerçeve sarar.
- Kartta seviye, seri, nadirlik, tek bir Güç puanı ve takılı eşyayla farkı (▲ / ▼) vardır.
- Çantada Güç, Seviye, Nadirlik sıralama düğmeleri ve "Takabildiklerim" süzgeci vardır. Sıralama eşyaları baştan dizer.
- Eski kayıttan dönen eşya çantaya sığmazsa fazladan gözlerde durur, bunlar boşalana kadar yeni eşya girmez.

### Harita ekranı
- Zorluk tek bir açılır düğmeden seçilir (`gorseller/zorluk/`, örnek `referans/zorluk_butonu.png`): simge, ad, "20 / 50 bölüm". Liste haritanın üstünde açılır. Bitende yeşil tik, seçilide sarı nokta, kilitlide kilit ve açılma şartı vardır. Yeni açılan zorluğun kilidi listede kırılır. Ok tuşları, Enter ve Esc çalışır. Simgeler şeritte bölüm yazısının yanında ve bölüm sıralamasında da görünür. Sektör panelinde o zorluğun bossu, bölümde "Eşya: Sv 35" görünür.
- Sektörler **galaksilere** ayrılır (`galaksiler.json`). İlk 5 sektör Samanyolu'dur. Üstteki oklarla galaksi değişir, 2. Galaksi şimdilik "Yakında" yazar. Yeni galaksi oyunu büyütmek için eklenecek.

Görseller `gorseller/harita_ekrani/` klasöründedir. `referans/galaksi_haritasi.png` ve `referans/sektor_haritasi.png` yalnızca görünüş örneğidir.

1. Sektörlerin galaksi arka planındaki yeri, genişlik ve yüksekliğin yüzdesi olarak aşağıdadır. Sağdaki %25'lik alan bilgi paneline ayrılır.

   | Sektör | X | Y |
   |---|---|---|
   | Hurda | 10,3 | 40,5 |
   | Buz | 23,9 | 56 |
   | Kovan | 38,9 | 62,3 |
   | Güneş | 53,9 | 56 |
   | Boşluk | 67,4 | 40,5 |

   Açık yol parlak mavi çizgi, kapalı yol kesik çizgidir.

2. Bölüm numarası düğümün hemen altına kodla yazılır, simgenin üstüne binmez.
3. Kilitli sektörün simgesi karartılır ve köşesine küçük `dugum_kilitli` konur. Biten sektöre küçük `dugum_gecildi` konur.
4. `gemi_isareti` şu anki düğümün üstünde yavaşça aşağı yukarı süzülür.
5. Örnek ekranlarda **doğru olmayanlar**:
   - Biten sektörde 3 zorluk işaretinin 3'ü de yanmalı, resimde 2 yanıyor.
   - İşaretler biten zorlukları gösterir (Kolay, Normal, Zor).
   - Düşman ve boss resimleri örnektir, gerçekleri `gorseller/dusmanlar` klasöründen gelir.
   - Altın ödülünde külçe değil `gorseller/materyal/altin.png` kullanılır.

## 16. Görsel kuralları

- Gemi, düşman ve ikonlar saydam PNG. Haritalar 2172×720, sağ ve sol kenarı birleşir.
- Şeritte haritanın orta bandı kullanılır (y 150-630), boss odalarında y 60-620. Normal harita yavaş kayar, **boss odası sabittir**.
- Oyuncu gemisi ve destekler sağa, düşmanlar sola bakar. Mermiler sağa bakar, düşman mermisi ters çevrilir.
- Koyu düşmanlara 1 piksellik açık dış çizgi eklenir.
- `_8kare` dosyaları yatay 8 karelik animasyondur, kareler eşit genişliktedir. Patlama 192 px, diğerleri 256 px.
- Can barları `gorseller/bar/` içindedir, pencere ve dilim ölçüleri `bar.json`'dadır. Dolgu pencereye kesilir, çerçeve üstüne çizilir. Çerçeveli barlar yalnızca bosslar içindir. Küçük düşmanların barı tek tip ve incedir (40 ya da 54×4, kırmızı), kodla çizilir. Ana boss kendi sektörünün çerçevesini, mini ve orta boss altın çerçeveyi kullanır. Az önce kaybedilen can beyaz iz bırakır. Örnek: `referans/can_barlari.png`.
- Hasar sayıları kalın siyah kenarlıdır ve can barının üstüne binmez: normal beyaz, kritik büyük sarı ve "!", yetenek pembe, alınan kırmızı ve "-", iyileşme yeşil ve "+".
- Şerit 885×220, menü çubuğu 42 pikseldir. Gemiler alt çubuğun üstünde durur. Ekran daha darsa hepsi aynı oranda küçülür. Yerleşim `serit.json` içindedir.
- **Alt çubuk:** Şeridin altı boydan boya koyu mavi bir çubuktur, üst kenarı parlaktır, sol yanı biraz yükselir. Kodla çizilir. Soldan sağa: altın altıgende seviye ("LVL" ve sayı; seviye atlayınca parlayıp büyür), eğik can barı (%35 altında kırmızı, kalkan altında parlak çizgi), yüzdesi yazan tecrübe barı, 2 yetenek, bölüm göstergesi, sandıklar (varsa altın, stok doluysa kırmızı ışık), altın. Ana geminin üstünde bar olmaz.
- **Bölüm göstergesi:** gezegen, zorluk simgesi, "Normal · Hurda 7", sağda "Dalga 2/9" ya da "BOSS · Özel faz", altında sektörün 10 bölümünü gösteren çizgi (şimdiki parlak, sonuncu kırmızı). Terfi hazırsa yerine altın "TERFİYE HAZIR" düğmesi çıkar ve Terfi ekranını açar.
- **Yetenek yuvaları:** hazır yetenek mavi ışıklı, süresi süren pembe kenarlı; bekleyenin karartması saat yönünde açılır ve kalan saniye yazar. 2. yuva açılana kadar kilit. Boş yuva altın yanıp söner, "Skill tak" yazar. Tıklayınca Yetenekler açılır.
- Şerit ve ana pencere Ayarlar'dan ayrı ayrı %80, %100, %125, %150 yapılır. Ekrana sığmayan küçülür.
- Destek gemilerinin üstünde 46×5 ince yeşil bir bar vardır, bütün desteklerde aynıdır.
- Bozucu yaşadıkça düşmanlara büyüyen mor dalgalar yollar. Güçlendirici'nin gücü sürerken ana geminin kenarını ince altın bir çizgi sarar.
- **Güçlendirme çizgisi** (28.12.2026): Gemiyi etkileyen bütün güçlendirme skilleri (Seri Atış, Kaçış, Aşırı Yük, kalkanlar, şifalar, Kışkırtma, Ayna Zırh, Duman) yalnızca geminin kenarını saran ince renkli bir çizgiyle görünür. Arkada parlama, halka ya da kopya olmaz. Aynı anda birkaçı sürerse çizgiler yan yana durur. Renkler `skillEfektleri.json` içindedir.
- Hiçbir gemi alt çubuğun ya da boss barının altında kalmaz.
- Motor alevi, namlu parlaması, geri tepme, beyaz yanıp sönme ve hasar sayıları kodla yapılır.

## 17. Ses listesi

Plazma atışı, lazer, füze, ağır top, bomba, düşman atışı, vuruş, kritik vuruş, küçük patlama, büyük patlama, kalkan, iyileştirme, yetenek kullanımı, boss uyarısı, boss ölümü, sandık düşmesi, normal sandık açılışı, boss sandığı açılışı, efsanevi eşya, eşya kuşanma, parçalama, üretim, kart basma, düğme, seviye atlama, düğüm açma, reset. Müzik: her sektör ve boss için birer kısa döngü.

Sesler varsayılan olarak **kısık** gelir, oyun arka planda çalışır. Kullanılan aracın ticari kullanım izni kontrol edilir.

Uygulama (12. adım, DENEME):
- Dosyalar `sesler/efekt/` ve `sesler/muzik/` içindedir, `arac/ses_uret.py` hepsini sıfırdan üretir. Hazır kayıt kullanılmadığı için izin gerekmez.
- Aynı adlı `.ogg`, `.mp3` ya da `.wav` konursa o çalar. Dosyası olmayan ses sessizce atlanır.
- Ses düzeyleri ve aynı sesin en kısa tekrar arası `sesler.json` içindedir. Oyun sesleri ve müzik Ayarlar'da ayrı ayrı 0-100 arası sürgüyle ayarlanır, ikisi de 30'dan başlar. Eski Kapalı, Kısık, Orta, Yüksek değerleri 0, 30, 60, 100 olur.
- Şerit gizliyken ses çıkmaz. "Tam ekranda sustur" açıksa, şerit gizlenmese bile tam ekran uygulama açıkken ses kesilir.

## 18. Teknik ilkeler

- **Öneri:** TypeScript, Electron, Vite, savaş için Canvas 2D veya PixiJS. Steam için güncel bir Steamworks bağlayıcısı.
- **Oyun mantığı çizimden ayrı:** Mantık penceresiz de çalışır, denge simülasyonu bunu kullanır.
- Bütün sayılar veri dosyalarında: `siniflar`, `yetenekler`, `esyalar`, `setler`, `dusmanlar`, `sektorler`, `hayatAgaci`, `ekonomi`.
- Kayıt sürüm numaralı, otomatik, yedekli. Eski kayıtlar yeni sürüme taşınır.
- Performans hedefi: arka planda işlemci %2'nin altında, 30 kare/sn yeterli. Tam ekran uygulama açılınca şerit gizlenir.
- **Ölçüm (28.12.2026, ekran kartı olmayan 4 çekirdekli Linux):** şerit açıkken bir çekirdeğin %21'i (toplamın %5'i), gizliyken %1,2'si (toplamın %0,3'ü), bellek 390-420 MB. Çizimin çoğu saydam pencerenin birleştirilmesidir, ekran kartı olan Windows'ta yeniden ölçülmeli.
- **Gizle ve kapat:** Şeridin sağ üst köşesindeki iki küçük düğme. Sağ tık menüsü yoktur. Gizli şerit, saatin yanındaki simgeye tıklayınca geri gelir.
- **Tam ekran:** Saniyede bir öndeki pencereye bakılır, şeridin olduğu ekranı tümüyle kaplıyorsa şerit gizlenir, savaş sürer. Uygulama kapanınca geri gelir. Tepsiden elle açılırsa o uygulama bitene kadar açık kalır. Ayarlar'dan kapatılabilir.

## 19. Açık konular

- Yeni boss düzeninde ödüller (şimdilik uygulanan): turda ilk yenilişte orta boss 1 öz, ana boss 2 öz ve 1 Veri Kartı; tekrarlarda ikisi de %25 kart. Toplam öz aynı kalır (15×1 + 15×2 = 45). 11. bölümdeki "mini boss 2, ana boss 5" bunun yerine geçmeli mi, onay bekliyor
- Seri dirençlerinin son hâli
- Özel Depo'dan 1 yuvanın herkese ücretsiz verilmesi (öneri)
- Fiyat ve DLC paketleri
- Tur süresi (sabit özelliklerden önceki ölçüm, o günkü hedef 30 gündü), set ve Yeniden İşle kullanmayan simülasyon oyuncusuyla: Tank + Şifacı 27-32, Güçlendirici + Şifacı 32, Tank + Güçlendirici 25 gün (zor üretim ve birleştirmeyle).
- Admin paneli yalnız geliştirici sürümündedir, oyuncu sürümüne girmez (14. bölüm).

## 20. Yıldız Yiyen: haftalık dünya bossu (KURAL, 30.12.2026)

Kaynaklar: `gorseller/yildiz_yiyen/iskelet.json` (parçaların yeri, eklemler, süreler, çizim sırası; tek kaynak), `referans/yildiz_yiyen/titan_skiller.mp4` (hedef görünüm ve hareket), `referans/yildiz_yiyen/ekranlar/` (hedef ekranlar, içlerindeki ad ve sayılar örnektir). Sayılar DENEME'dir ve `src/veri/yildizYiyen.json` içindedir.

### Zaman
- Pazartesi 09.00'da başlar, sonraki pazartesi 08.00'de biter (Türkiye saati, UTC+3). Saat sunucudan alınır, oyuncunun bilgisayar saatine güvenilmez.
- Günde 3 saldırı hakkı vardır, 09.00'da yenilenir, birikmez. Haftada en çok 21 saldırı. **Giriş Hakkı DLC'si** günde 4, haftada 28 yapar ve dördü de sıralamaya sayılır (kullanıcı kararı, 30.12.2026).

### Savaş
- Saldırı 90 saniyedir ve otomatiktir. Gemi ölürse saldırı biter, o ana kadarki hasar sayılır.
- Ortak can yoktur. Her oyuncunun bossunun canı ayrıdır ve hafta boyunca saklanır.
- Can sabit ve çok yüksektir: ilk haftalarda kimse kesemez, oyuncular güçlendikçe mümkün olur. `arac/denge` ölçümüyle (DUNYA=1) 12 milyon seçildi: haftada 21 saldırının toplamı 1. hafta yaklaşık 0,45M, 2. hafta 1,7M, 3. hafta 3,5-9,4M, 4. hafta 5-10M. İlk kesmeler güçlü oyuncularda 5-6. haftada beklenir. Can hafta ortasında değişmez, yeni değer sonraki pazartesi geçer.
- Boss ölürse aynı canla yeniden gelir, hasar sayılmaya devam eder.
- Mevcut ×3 / ×2 / ×1 düzeni kalan canı gösterir. Can barında kırmızı bossun canı, sarı saldırının kalan süresidir.
- **3. bölümden farkı:** NORMAL, ÖZEL ve RAGE saldırının başından itibaren açıktır, can barına bağlı değildir. Normal atışlar da sürer. Skiller sırayla gelir ve arka arkaya atılmaz: biri bitmeden ve aradaki bekleme dolmadan öteki başlamaz.

### Sahne ve animasyon
- Titan beklerken bize dönük parçalı iskelettir. Skil atarken `yan_pozlar`a geçer, bitince geri döner.
- NORMAL: yumruk ve şok dalgası. ÖZEL: meteorları avucunda toplayıp fırlatır. RAGE: göğüs yıldızında güç toplar, ışın atar.
- Titan zeminin önünde çizilir ve havada süzülür. Zemin hiçbir yerini kapatmaz, altında gölgesi vardır.
- Göğüs yıldızı yavaş parlar, hızlı yanıp sönmez. Hasar ve vuruş efekti skil gemiye değdiği anda işler.
- Gezegen haftanın gününe göre 4 aşamada yenir: 1 pazartesi-salı, 2 çarşamba-perşembe, 3 cuma-cumartesi, 4 pazar. Gün 09.00'da değişir.
- Şerit videodan basıktır: gezegen, titan ve can barı birbirini kapatmaz.
- Çizim sırası `sahne_sirasi`dır. Tek istisna 16. bölümdeki derinliktir: skiller ve vuruş efektleri geminin hem arkasından hem önünden geçer.
- Etkinlik sahnesi 60 kare/sn çizilir, oyunun geri kalanı ayardaki hızda kalır. "Efektleri azalt" açıkken hareket küçülür, taşlar ve kol durur.

### Ekranlar
- Alt menüde Etkinlikler listesinden açılır, satırında bugünkü kalan hak yazar (26. bölüm).
- Pencerede 3 sekme: Saldırı, Sıralama, Ödüller. Ödüller sekmesinde oyuncunun o anki basamağı vurgulanır.
- SALDIR'a basınca pencere kapanır, savaş şeritte başlar. Bitince sonuç kartı çıkar: bu saldırının hasarı, yeni sıra, kalan hak. Normal oyun kaldığı yerden sürer.
- Hak yoksa "Yarın 09.00'da yenilenir", pazartesi 08.00-09.00 arası "Yeni boss 09.00'da geliyor", internet yoksa "Bağlantı yok".
- Oyun saldırı ortasında kapanırsa o ana kadarki hasar sayılır, hak geri verilmez.

### Sıralama
- Haftalık toplam hasar. İlk 100 ve oyuncunun kendi sırası görünür. 60 saniyede bir yenilenir, oyuncunun kendi hasarı hemen görünür. Botlar ve admin hesapları girmez.

### Ödüller
| Sıra | Ödül |
|---|---|
| 1 | "Yıldız Kıran" unvanı, altın gemi izi, 5 boss sandığı |
| 2 | "Titan Avcısı" unvanı, gümüş gemi izi, 4 boss sandığı |
| 3 | "Gezegen Muhafızı" unvanı, bronz gemi izi, 3 boss sandığı |
| 4-10 | 2 boss sandığı, 3 Efsanevi Veri Kartı |
| 11-30 | 1 boss sandığı, 2 Epik Veri Kartı |
| 31-50 | 3 normal sandık, 1 Nadir Veri Kartı |
| 51-100 | 2 normal sandık |
| 101 ve sonrası, en az 5 saldırı | 1 normal sandık |
| Bossunu en az 1 kez kesen ve 10'dan fazla saldıran | Kalıcı titan rozeti ve 1 boss sandığı, sıralama ödülüne ek |

- Herkes yalnızca en yüksek basamağını alır. Unvan ve gemi izi 1 hafta sürer, sonra yeni kazananlara geçer. Yalnızca görünüştür. Unvan adın yanında, gemi izi şeritte ve sıralamada geminin arkasında görünür.
- Titan rozeti bir kez alınır ve kalıcıdır. Sonraki haftalarda yeniden kesen yalnızca sandığı alır.
- Ödüller pazartesi 08.00'de dağıtılır. Sunucu 08.00'den önce başlamış saldırıların son hasarını 3 dakika bekler, sonra dağıtır. Oyuncu girince şeritte ödül kartı çıkar: sırası, kazandıkları, "Al". Oyun kapalıysa sonraki açılışta çıkar.
- Sandık sınırı yüzünden ödül kaybolmaz: "Al" denmemiş ve sığmayan sandıklar sınıra sayılmadan bekler, yer açıldıkça Ödüller sekmesinden alınır.
- Aynı ödül iki kez verilemez: alınan hafta kayda yazılır, sonra sunucuya bildirilir.
- Etkinlik sandığının eşya seviyesi, ödül alındığı anda oyuncunun ulaştığı en ileri bölümden gelir.
- Etkinlikten gelen sandıktan çıkan eşya satılamaz, Steam'e Çek'e konamaz, üstünde yazar. Birleştirmede bir tanesi bile varsa çıkan eşya da satılamaz. İşaret (`bagli`) terfi, Özel Depo ve kayıt geri yükleme sonrasında da kalır.

### Güvenlik ve sunucu
- Hasar tavanı oyuncunun seviyesine göre `sunucu.tavan` tablosundan gelir, ölçülen en iyi hasarın yaklaşık 5 katıdır ve geçen süreyle orantılıdır.
- Olamayacak kadar yüksek hasarı ve günlük haktan fazla saldırıyı sunucu reddeder. Sunucuya ulaşılamazsa yalnızca etkinlik kapalı görünür, oyun sürer. Mevcut kayıtlar ve sezon değişmez.
- 13. bölümdeki "kendi sunucumuz yok" kuralı geçerlidir. Etkinlik şimdilik yalnız arkadaş denemesindeki sunucuyla çalışır. Steam sürümünde kapalıdır, ne olacağına çıkıştan önce karar verilir.

## 21. FİLO (KURAL, 30.12.2026)

Kaynak: `referans/filo/PROMPT.md` ve `referans/filo/ekranlar/`. Görseller `gorseller/filo/`. Sayılar DENEME, `src/veri/filo.json` içindedir. Yapım sırası: 1) sunucu ve yetkiler, 2) Genel, Üyeler ve Filo ara, 3) Yönetim ve simge, 4) görevler ve bonus, 5) Yıldız Yiyen filo sıralaması. Her adım onaydan sonra sürer.

### Temel
- Bir filoda en fazla 20 kişi olur, **Filo Büyütme** DLC'si olan amiral bunu **40** yapar (30.12.2026). Büyütme filoya kalıcıdır, amirallik devredilse de kalır. Kaptan sayısı (3) ve sıralamaya giren üye sayısı (10) değişmez. Oyuncu aynı anda tek filodadır.
- Kurmak için 1. sektör (Hurda, Kolay, 10 bölüm) geçilmiş olmalı ve **25.000 altın** ödenir. Altın oyuncunun kaydındadır: sunucu filoyu kurduktan sonra oyunda düşülür.
- Ad 3-20 karakter, etiket 3-4 harf, ikisi de benzersizdir. Büyük-küçük harf, aksan ve ayraç farkı aynı ad sayılır. Küfür ve yasaklı ad süzgecinden geçer. Etiket sıralamada adın önünde görünür: `[STAR] Atmaca`.
- Simge 6 hazır simgeden biri ve 6 ışık renginden biridir. Dosya yüklenmez.
- **DLC simgeleri:** 20 ek simge (`gorseller/filo/simgeler/dlc/`) yalnızca **Filo Simgeleri** DLC'si olan amirale açıktır. Kurarken ve değiştirirken seçen amiralin sahipliğine bakılır. DLC'si olmayan görür ama seçemez. Seçilmiş simge, amirallik DLC'siz birine geçse de kalır. Yalnızca görünüştür. Sahipliği sunucu denetler, arkadaş denemesinde bütün DLC'ler gibi açıktır.
- **Filo adının rengi (KURAL, 30.12.2026):** filonun adı ve bütün üyelerin etiketi, amiralin seçtiği renkli ve parlak stille görünür (10 stil, `filo.json` `stiller`). **Yalnızca amiral** değiştirir, amiralde **Filo Adı Renkleri** ya da onu da içeren **Filo Simgeleri** DLC'si olmalıdır.
- **Oyuncu adının rengi (KURAL, 30.12.2026):** her oyuncu kendi adı için aynı 10 stilden birini seçer, **Ad Renkleri** DLC'si gerekir. Filosu olmayan da seçebilir. İki renk de yalnızca görünüştür, DLC'si olmayan dener ama kaydedemez. Uzun listelerde ışık hareket etmez, "Hareketi azalt" açıksa hiçbir yerde etmez.
- Katılım türü: Açık, Başvuru, Yalnızca davet. Davet edilen, tür ne olursa olsun girer. Davet 7 gün geçerlidir. Bir oyuncu aynı anda en çok 5 filoya başvurur, birine girince ötekiler silinir.
- Ayrılan ya da atılan 24 saat başka filoya giremez ve filo kuramaz. Dağıtılan filonun üyeleri beklemez.

### Yetkiler
Her işlemde sunucu denetler. Oyundaki düğmelerin gizlenmesi yalnızca görünüştür.

| İşlem | Amiral | Kaptan (en çok 3) | Pilot |
|---|---|---|---|
| Başvuru kabul ve ret, davet | ✓ | ✓ | |
| Pilot at | ✓ | ✓ | |
| Kaptan at | ✓ | | |
| Terfi ettir, rütbe düşür | ✓ | | |
| Duyuru yaz | ✓ | ✓ | |
| Görev yenile | ✓ | ✓ | |
| Ad, etiket, simge, katılım türü | ✓ | | |
| Amiralliği devret, filoyu dağıt | ✓ | | |

- Yönetim sekmesini yalnızca amiral ve kaptan görür. Kaptanın kullanamadığı bölümler ona hiç gösterilmez.
- Atma, devretme, dağıtma ve ayrılma onay ister. Dağıtma filonun adı yazılarak onaylanır.
- Amiral ayrılmadan önce amiralliği devreder. Tek kişiyse filo dağılır. Devreden, kaptan yeri varsa kaptan, yoksa pilot olur.
- Amiral 14 gün girmezse yetki son 14 günde girmiş en eski katılan kaptana, o yoksa en çok katkı yapan üyeye geçer. Kimse girmiyorsa değişmez.
- Bütün yönetim işlemleri "Son işlemler"de görünür, son 50 olay saklanır.

### Sınırlar
- Ad ve etiket ayrı ayrı 30 günde bir, her biri 50.000 altın. Simge ve ışık haftada bir, ücretsiz.
- Duyuru 80 karakterdir, süzgeçten geçer, bildirilebilir. Bildirilenler yönetici sayfasında görünür, oradan silinir.

### Yapılmayacaklar
Eşya, altın ve materyal aktarımı, serbest sohbet, filo savaşı, filo ağacı.

### Sunucu
Filo da 13. bölüme göre yalnızca arkadaş denemesinin sunucusuyla çalışır, Steam sürümünde kapalıdır. Sunucuya ulaşılamazsa yalnızca Filo ekranı "Bağlantı yok" der, oyun ve son bilinen altın bonusu 24 saat sürer.

### Ekranlar (2. adım, 30.12.2026)
- Şeridin menüsünde Üs'ün yanında **Filo** düğmesi vardır. Kırmızı sayı amiral ve kaptana bekleyen başvuruları, filosu olmayana davetleri gösterir.
- **Genel:** simge, ad, duyuru, en çok hasar veren 7 üyenin yavaşça süzülen gemileri ("Hareketi azalt" açıksa durur), Yıldız Yiyen'deki filo sırası, yükselişi ve hasarı (en iyi 10 üyenin toplamı), haftanın 3 yıldızı, son 5 olay.
- **Üyeler:** Hasar, Görev ya da Son görülme sırası. Karttaki düğmeler yetkiye göre çıkar. 5 dakika içinde oyunu açık olan "Çevrimiçi" görünür.
- **Yönetim** (3. adım, yalnızca amiral ve kaptan): başvurular, oyuncu davet etme, duyuru, son yönetim işlemleri. Filo kimliği (ad, etiket, simge, katılım türü) ve Filoyu dağıt yalnızca amirale görünür. Ad ve etiket altın bedelini gösterip onay ister, dağıtmak için filonun adı yazılır. Simge penceresinde 6 açık, 20 DLC simgesi ve 6 ışık rengi vardır.
- **Filosu olmayan:** Filo ara, Filo kur, Davetler. Bedel cevap gelmeden ayrılır, filo kurulmazsa geri verilir.

### Haftalık görevler, seviye ve bonus (4. adım, 30.12.2026, sayılar DENEME)
- Hafta Yıldız Yiyen haftasıdır (pazartesi 09.00 - 08.00). Her hafta 3 görev: "Yıldız Yiyen'e saldır" hep vardır, ikisi havuzdan rastgele gelir.
- Hedef = üye başına pay × hafta başında aktif olan üye sayısı (son 7 günde giren). Üye başına: 8.000 düşman, 200 boss, 200 bölüm, 40 sandık, 3 birleştirme, 9 saldırı. Açık oyunda saatte yaklaşık 1.100 düşman, 27 boss ve bölüm, 6 sandık ölçüldü: pay 7-8 saat sürer. Hafta ortasında kurulan filonun ilk hedefi kalan güne göre küçülür.
- Sayma: oyun toplam sayılarını dakikada bir yollar, sunucu aradaki farkı sayar. Geçen süreye sığmayan fark sayılmaz (`gorev.havuz` `dakika` ve `pay`). Kapalıyken kazanılanlar ve test düğmesi kullanılmış kayıt sayılmaz. Saldırıyı sunucu kendi sayar.
- "Görev" sütunu: 100, üyenin üç görevde de kendi payını yaptığı anlamına gelir.
- Üçü bitince o hafta katkısı olan her üye 1 normal sandık alır, içinden çıkan satılamaz. Hafta bitmeden sonradan katkı yapan da alır. Bir oyuncu haftada en çok 1 filo sandığı alır, filo değiştirse de. Alınmayan sandık bekler.
- Biten her görev 3.000 filo tecrübesi. Her hafta üç görevi bitiren filo 3. seviyeye 2, 6. seviyeye 9, 10. seviyeye 32 haftada ulaşır.
- Altın bonusu düşman altınına ve kapalı kazanca uygulanır, parçalama ve satış altınına uygulanmaz. Sunucuya ulaşılamazsa son bilinen bonus 24 saat sürer.

### Yıldız Yiyen filo sıralaması (5. adım, 30.12.2026, sayılar DENEME)
Görünüş `referans/filo/ekranlar/ekran_4_filo_siralama.png`. Sayılar `src/veri/yildizYiyen.json` `filo` altındadır.
- Puan, filoya o hafta en çok hasar yazdıran 10 üyenin toplamıdır. "Saldıran üye" hasarı yazılan herkestir. Eşitlikte önce ulaşan üsttedir.
- Oyuncunun hasarı, o hafta ilk saldırısını yaptığı andaki filoya yazılır ve değişmez: ayrılanın hasarı eski filosunda kalır, filosuzken başlayanınki o hafta hiçbir filoya yazılmaz. Dağılan filo listeden düşer. Bot ve admin hasarı sayılmaz.
- İlk 100 filo ve oyuncunun kendi filosu görünür. Yükseliş, 09.00'daki sıraya göredir.
- Hafta bitince ilk 3 filonun simgesi 1 hafta altın, gümüş ya da bronz çerçeveli görünür (simge çerçevenin %60'ı). Kürsüde o anki ilk 3 de böyledir.
- İlk 10 filonun, hasarı o filoya yazılan ve en az 5 kez saldıran üyeleri altın alır: 1. filo 120, 2. filo 90, 3. filo 60, 4-10. filo 30 dakikalık normal kazanç, oyuncunun kendi bölümüne göre. Eşya verilmez. Oyuncunun haftalık ödülüyle aynı kartta gelir, bir kez alınır.
- Ödüller sekmesinde de "Oyuncular / Filolar" seçimi vardır, filo ödülleri orada yazar.

## 22. KARA DELİK GEÇİDİ (KURAL, 30.12.2026, sayılar DENEME)

Her gün açık etkinlik (kaynakta hafta sonuydu, 30.12.2026'da kullanıcı değiştirdi). Kaynak `referans/kara_delik/PROMPT.md` ve `dalgalar.json`, oyundaki sayılar `src/veri/karaDelik.json`. Yalnızca arkadaş denemesinde görünür (Yıldız Yiyen ve Filo gibi). Adımlar: 1) kara delik ve kurtçuk (yapıldı), 2) arı ve binici (yapıldı), 3) ekranlar (yapıldı), 4) sunucu ve altın (yapıldı), 5) denge (yapıldı).

### Zaman ve giriş
Her gün, saat sınırı olmadan açıktır. Günde 2 giriş, **Giriş Hakkı DLC'siyle 3** (KURAL). Haklar 09.00'da yenilenir (Türkiye saati, sunucudan), birikmez. Giriş başında 6 güçten o gün herkeste aynı olan 3'ünden biri seçilir. Haftanın kuralı (4 kuraldan sıradaki), rekorlar ve rekor ödülleri pazartesi 09.00'da yenilenir.

DLC sahipliğini sunucu sorar (`ortam.dlc(b, 'girisHakki')`), arkadaş denemesinde herkeste açıktır. DLC'si olmayan, hakkının yanında "+1 DLC" etiketini görür.

### Savaş
- 60 dalga, herkese aynı zorluk. Temizlenen dalganın ardından sonraki hemen başlar. Gemi ölünce, 8 dakika dolunca ya da 60. dalga bitince giriş biter, yarım dalga sayılmaz. Normal savaş bekler ve kaldığı yerden sürer.
- Başlangıç: son terfiden beri en iyi dalganın 10 gerisi, en az 1.
- Dalganın gücü normal oyunun bir bölümüne denktir (`esBolum`), gemi savunması da ona göre işler. Oyuncunun bölümü ve rütbesi zorluğu değiştirmez. 36. dalgaya kadar dalga başına 4, sonrasında 2,5 bölüm artar.
- Yalnızca ana gemi savaşır, destek gemileri gelmez (hedef videodaki gibi). Skiller, eşyalar ve hayat ağacı işler.
- Her delikten tek düşman çıkar, çıkınca kapanır. Açık delik ve düşman sayısı dalganın sınırını aşmaz. Çıkan düşman tamamen çıkmadan vurulamaz. Her 10. dalga baskındır, 1,5 kat düşman gelir.
- Gemi kendine en yakın düşmana ateş eder.
- **Kurtçuk:** boş yere yapışıp ölene kadar ısırır. Yer yoksa dağınık bekler ve zayıf tükürür, yer açılınca en yakını gider.
- **Ana Kurtçuk:** 30. dalgada 1, 60. dalgada 2. Üç kat büyüktür, kendi yerleri vardır, ölünce 6 kurtçuğa bölünür.
- **Arı (16+), zırhlı arı (26+):** havada durur, karnını öne kıvırıp en az 2 iğne atar, yer boşsa dalıp 2 kez sokar, çekilir ve baştan başlar.
- **Binici (46+):** en az 2 mızrak atar, ardında iz bırakarak hücum eder, mızrağıyla ve bineğinin ısırığıyla vurur, çekilir. Herkesin önünde çizilir.
- Kurtçuk, arı ve binicinin gemideki yerleri ayrıdır (dalgaya göre 8/5/3, 3 ve 2). Yer beklerken uzaktan atmayı sürdürürler.
- Dalgadaki türlerin oranı `karisim`dan gelir, geliş sırası karışıktır.
- Hasar, efekt gemiye değdiği anda işler. Bu yüzden konumlar çizimde değil mantıktadır (`karaDelikSavasi.ts`).
- Kaynaktan sapma: alttaki oyuncu çubuğu görünür kaldığı için gemi 14 piksel yukarıdadır ve delikler y 38-150 arasında açılır (kaynakta 38-182).

### Güçler ve haftanın kuralı
- Güçler: Yıkım hasar +%20, Dayanıklılık can +%25, Onarım her dalga sonunda canın %5'i, Seri Atış saldırı hızı +%15, Keskin Göz kritik şansı +%10, Define dalga altını +%20 (rekor ödülünü artırmaz).
- Kurallar sırayla: Ağır Çekim, Zaman Kırılması, Kritik Fırtına, Sürü. Düşmanlar normalde kritik vurmaz, Kritik Fırtına haftasında %10 olasılıkla iki kat vurur. Sürü, Ana Kurtçuk'u çoğaltmaz.

### Ekranlar
- Alt menüde Etkinlikler listesinden açılır, satırında kalan giriş yazar (26. bölüm).
- Giriş ekranı (`karaDelikEkrani.ts`): güç seçimi, hak, rekor ödülleri, filonun ya da oyuncunun kendi rekorları. "Ulaştığın dalga" temizlenen son dalgadır.
- Sonuç ekranı giriş bitince kendiliğinden açılır, klavyeyi başka programdan almaz. Şerit gizliyse görününce, oyun kapandıysa sonraki açılışta çıkar.
- Saat, hak ve rekor hesabı `sunucu/karaDelik.mjs` içindedir. Admin panelindeki örnek aynı hesabı bellekte çalıştırır.

### Sunucu ve altın
- Haklar, güçler, kural ve rekorlar sunucudadır (`/api/karaDelik/...`, `sunucu/karaDelik.mjs`). Oyun her dalgayı bildirir. Dalga başına 3 saniyeden hızlı ilerleme, başlangıcın altı ve 60'ın üstü reddedilir.
- Geçilen dalga aynı anda diske de yazılır (`karaDelik.json`). Oyun kapanırsa sonraki açılışta sunucuya gider ve sonuç gösterilir, hak geri gelmez. Hafta dönerken süren giriş geçen haftaya sayılır, ondan eskisi kabul edilmez.
- Altın AL'a basınca hesaba geçer. Girişin numarası oyun kaydına altınla birlikte yazılır, aynı giriş ikinci kez ödenmez.
- Admin kendini sıfırlayınca rekorları silinir, hakları ve alınmış rekor ödülleri geri gelmez.
- Steam sürümünde sunucu olmadığı için etkinlik kapalı görünür.

### Ödül
Yalnızca altın. Geçilen her dalga `0,5 + 0,05 × dalga` dakikalık altın, haftada bir kez 10/20/30/40/50/60. dalga rekoru 15/30/45/60/90/180 dakikalık altın. Dakikalık altın kapalıyken kazançtaki kazancın tamamıdır, giriş başında sabitlenir.

### Denge ölçümü (30.12.2026)
`KAPI=gemiler.json npm run denge` bir oyuncunun her günkü gemisini yazar, `npx tsx arac/kapiDenge.ts gemiler.json` bir haftayı oynatır. Ulaşılan dalga: 5. gün 13-17, 12. gün 22-28, ilk turun sonunda 29-37. Hayat ağacı tam ve 3 terfili gemi bütün eşyaları Efsanevi iken 44-47, Kadim iken 49-51, Kozmik iken 54-56. 60'ı kimse bitiremez. Terfiden hemen sonra 6-20'ye düşer. Giriş 2-3 dakika sürer ve çoğunlukla geminin ölmesiyle biter. Her gün oynanınca ilk turda günde ortalama 0,4-1,3 saatlik altın gelir, DLC ile 0,6-1,9 saatlik. Günde 8 saat oynayan oyuncunun altını böylece %3-11, DLC ile %5-16 artar.

## 23. HURDACI MARKETİ (KURAL, 30.12.2026, sayılar DENEME)

Biriken altına harcama yeri. Kaynak `referans/hurdaci/PROMPT.md` ve `market.json`, oyundaki sayılar `src/veri/hurdaci.json`. Hurdacı eşya ve materyal satar, oyuncu ona yalnızca materyal satar. **Oyuncudan oyuncuya satış yoktur.** Adımlar: 1) ekran ve haftalık tezgâh (yapıldı), 2) satın alma ve sunucu saati (yapıldı), 3) satış ve Pazar DLC (yapıldı), 4) denge.

### Haftalık tezgâh
- Pazartesi 09.00'da (Türkiye) yenilenir, alınmayan birikmez, yenileme düğmesi yoktur. İlk tezgâh market ilk açılınca kurulur. Kayda yazılır, hafta içinde değişmez.
- 4 eşya: 1 Nadir, 2 Epik, dördüncüsü %80 Epik, %20 Efsanevi. Dört ayrı parça, en çok biri silah, o da en yüksek seviyeli geminin silahı. Seviye ulaşılan bölümünkidir, o geminin takabileceğini geçmez.
- 5 materyal: 25 Dişli ×5, 10 Mavi Kristal ×5, 5 Mor Kristal ×4, 1 Veri Kartı ×3, 1 Yaşam Özü ×3.
- **Kaynaktan sapmalar (kullanıcı kararı):** Dişli bedelleri dörtte bire indiği için paket 100 değil 25 Dişlidir. Veri Kartı her hafta bir renktir: zorluğun kart ağırlıklarıyla Sıra Dışı, Nadir, Epik ya da Efsanevi. Kadim ve Kozmik çıkmaz.
- Haftanın fırsatı: 9 üründen biri %30 indirimli, aynı ürün iki hafta üst üste gelmez.
- Alınan eşya `bagli` işaretlidir (etkinlik eşyaları gibi), Steam'e çekilemez, birleştirmede işaret geçer.
- Eşya kartından alınır, Epik ve Efsanevi'de bir kez daha sorulur. Materyalde her basış bir paket alır. Çift tıklama tek sayılır, tezgâh o anda yenilendiyse alım olmaz. Altın, ürün ve stok aynı kayıtta birlikte yazılır.
- Saat arkadaş denemesinde sunucudan gelir (`sunucuSaati.ts`, cevabın saat başlığı). Bağlantı yoksa son hafta sürer ve alışveriş açıktır, yalnızca ilk açılış internet ister. Steam sürümünde sunucu olmadığı için şimdilik bilgisayar saati kullanılır, tezgâh geriye gitmez; Steam'in saatine Steam'e geçerken bağlanacak.

### Fiyat
`saat × 6100 × 1,051^sv`, iki anlamlı basamak. Taban, Üretim'deki parça seçmeyle ortaktır (`saatlikFiyat`). `sv` hafta başındaki en yüksek gemi seviyesidir ve hafta boyunca sabittir. Eşya saatleri Nadir 3, Epik 12, Efsanevi 48. Kart saatleri Sıra Dışı 0,5, Nadir 1, Epik 2, Efsanevi 4 (satışta Kadim 8, Kozmik 16).

### Satış
Dişli, kristaller ve Veri Kartları. Günde 2 satış, Pazar DLC'siyle 5, 09.00'da yenilenir. Hurdacı indirimsiz fiyatın %20'sini öder, vergi %5, DLC ile %3, sonuç aşağı yuvarlanır. Haftanın seviyesi ile şimdiki en yüksek gemi seviyesinden düşük olanı kullanılır.
- Bir satış bir yuvadır, en çok bir paket kadar tek tür (25 Dişli, 10 Mavi, 5 Mor, 1 kart). Satılanlar soldan dizilir. SAT hemen satar, Veri Kartı'nda bir kez daha sorulur. Çift tıklama tek satıştır.
- Gelen altına hiçbir bonus eklenmez, kazanılan altın istatistiğine ve sıralamaya sayılmaz.
- Pazar DLC'si yalnızca satışı etkiler. Sahiplik `dlc.ts` içindedir: arkadaş denemesinde herkeste açık, geliştirme sürümünde Ayarlar'da anahtar. Kilitli yuva Steam sayfasını açar (`steam.json` `pazarDlcAppId`, numara gelene kadar "Steam sayfası henüz hazır değil").

### Ekran
`hurdaciEkrani.ts`, menüde Üs listesindedir. Yeni tezgâh görülene kadar satırında "Yeni" yazar (26. bölüm). Adam nefes alır, lambalar yavaşça parlar, "Efektleri azalt" ikisini de durdurur. Terfi onayında "Hurdacıdan aldığın eşya ve materyaller de silinir" yazar.

## 24. Korsan Avı

Tam kurallar `referans/korsan_avi/PROMPT.md`, sayılar `src/veri/korsan.json`.

- **KURAL** Hep açıktır, sınırı yoktur. Avdayken normal savaş bekler; altın, tecrübe, materyal, sandık kazanılmaz. Oyun kapalıyken korsan parası gelmez.
- **KURAL** Gemi en az 3, en çok 12 dakikada gelir (en olası 4). Kalan süre hiçbir yerde gösterilmez, yalnızca Korsan DLC'si olana 3 dakika kala uyarı yazılır.
- Dört gemi: Kaçak Mekiği, Korsan Akıncısı, Ganimet Yük Gemisi, Amiral Gemisi. Ateş etmezler, süresi dolan ışık hızına geçip kaçar. Can, o seviyedeki ortalama oyuncuya göredir.
- Amiral Gemisi ayrıca bir Korsan Sandığı verir. Sandık hemen açılır, çanta doluysa yer açılana kadar bekler.
- Mağaza yalnızca korsan parasıyladır. Haftalık stok pazartesi 09.00'da (Türkiye) dolar, saat Hurdacı'nınkidir. Çıkan eşya satılamaz.
- Yağma Kartı 4 saat altın ve tecrübeyi %50 artırır, yalnızca normal savaşta işler ve azalır.
- Unvan, Ganimet izi ve Korsan kaplaması güç vermez, terfide kalır. İz ve kaplama Ayarlar'dan kapatılır. Kaplamayı `src/cizim/korsanKaplama.ts` geminin kendi resminden boyar.
- Can = o sınıfın ve seviyenin ortalama hasarı × kaçış süresi × gemi katsayısı × 0,55-1,45. Oyuncunun kendi hasarına bakmaz. `arac/avDenge.ts` ile 7 sınıf, 14 seviyede ölçüldü. Organix seviyeleri (105, 110, 112) yalnızca Avcı ile ölçüldü, öteki sınıflara aynı oranla uygulandı, 114 tahmindir.
- Kullanıcı kararı (30.12.2026): güçlü gemi de her gemiyi garanti patlatmaz. Ölçülen patlama oranı (zayıf / orta / güçlü, hasarı ortalamanın %85, %100, %115'i): Mekik 46/65/82, Akıncı 30/46/62, Yük 16/30/42, Amiral 3/14/25. Ortalama oyuncu saatte yaklaşık 42 para kazanır (önce 61).

## 25. Terfi kapalı (30.12.2026)

- Kullanıcı kararı: yeni gezegenler ve seviyeler gelirken terfi sistemi kapalıdır, ileride yeniden bakılacak. Anahtar `src/veri/ekonomi.json` içindeki `terfiAcik`. Kod ve testleri duruyor.
- Kapalıyken terfi düğmesi, şeritteki "TERFİYE HAZIR", rütbe sıralaması ve "terfide silinir" yazıları görünmez. Kazanılmış rütbeler kalır ve Envanter'de görünür.
- Terfiden söz eden yazının kapalı hali dil dosyasında `.terfisiz` ekli anahtardadır.
- Hayat ağacındaki "Deneyimli Filo" ve "Tecrübeli Kaptan" yalnızca terfiden sonra işler, açıklamaları bunu söyler. Özel Depo DLC'si bu sırada yalnızca 4 ek göz verir.

## 26. Menü çubuğu

Kaynak kullanıcının `menu_yeni.png` tarifi. Düzeni `src/veri/menu.json`, kuralı `src/mantik/menu.ts`, çizimi `src/cizim/menuCubugu.ts` içindedir. 15. bölümün ve ARAYUZ.md'nin menü satırlarından yenidir.

- **KURAL** Sıra: Envanter, Yetenekler, Hayat Ağacı, Harita, Etkinlikler ▲, Üs ▲, Filo. En sağda yalnızca simge olarak Sıralama, Ayarlar ve yetkisi olana Admin (yenile simgesi).
- **KURAL** Yeni özellik `menu.json`da bir gruba satır olarak girer, çubuğa yeni düğme eklenmez.
- **Etkinlikler** (Dünya Bossu, Kara Delik, Korsan Avı) altın, **Üs** (Düzen, Üretim, Hurdacı) mavidir. Gruba basınca liste düğmenin üstünde, şeridin içinde açılır. 4 satır sığar, fazlası kayar. Savaş durmaz.
- Satırda simge, ad, kısa durum ve kalan hak vardır. Satıra basınca liste kapanır, o pencere eskisi gibi açılır, açıksa kapanır.
- Dışarı basınca, Esc ile, aynı düğmeyle ya da başka programa geçince liste kapanır. Aynı anda tek liste açıktır. Listeyi kapatan dış basış başka iş yapmaz.
- Etkinlikler'in kırmızı sayısı kalan hakların toplamıdır. Simgesi hakkı olan ilk etkinliğindir, hiç hak yoksa soluktur. Üs'te Üretim'in sayısı, o yoksa Hurdacı yeniyken nokta görünür.
- Kapalı ya da bağlanılamayan etkinliğin satırı soluktur, kapalıysa ne zaman açılacağı yazar. Penceresi açık olan grubun düğmesi yanar.
- Sunucu gerektiren etkinlikler ve Filo olmayan derlemede (Steam) satırları ve düğmesi görünmez.
