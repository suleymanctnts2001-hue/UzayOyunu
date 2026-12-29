# STARBELT: isim, fare, toplu parçala, Steam geri çekme, parça seçme ücreti

Bu belge ARAYUZ.md ve eski Steam metniyle çelişirse BU BELGE geçerlidir. (DENEME) yazan sayılar veri dosyasında dursun.

## 1. İsim, logo, simge
- Oyunun adı **STARBELT**. Pencere başlığı, görev yöneticisi adı, tepsi simgesi ve kurulum adı değişir. Kayıt klasörünün yolu DEĞİŞMEZ; değişmesi gerekiyorsa eski kayıt önce kopyalanır, silinmez.
- `gorseller/logo/starbelt_logo_isikli.png`: açılış ekranı ve Ayarlar > Hakkında. `starbelt_logo.png`: ışıksız hâli.
- `starbelt.ico`: exe, pencere ve tepsi simgesi. PNG boyları da klasörde.

## 2. Fare (referans/logo_simge_fare.png)
`gorseller/fare/<ad>[_parlak]_<boy>.png`, boylar 32, 48, 64, 96. Tıklama noktaları `tiklama_noktasi.json`.

| Fare | Ne zaman | Parlak hâli |
|---|---|---|
| ok | Her yerde | Basılabilir düğme veya yuvanın üstünde |
| nisan | Seçim modunda: Toplu parçala, üretim ve Steam yuvasına eşya koyarken | Seçilebilir eşyanın üstünde |
| el | Sürüklenebilir eşyanın üstünde | Sürüklerken |
| kum_saati | Steam'den cevap beklerken | Kullanılmaz |

- Yalnızca fare oyunun kendi pencerelerinin ve şeridin üstündeyken değişir. Windows'un genel faresine dokunulmaz, oyun çökse bile bilgisayarın faresi değişmiş kalmaz.
- Fare, ekran görüntüsü olarak çizilmez; işletim sisteminin fare imleci olarak ayarlanır, gecikme olmaz.
- Ekran ölçeğine göre boy: %100 32, %150 48, %200 64, %300 96.
- Ayarlar'a "Oyun faresi" anahtarı eklenir, varsayılan açık. Yazı kutusunda normal yazı imleci kalır.

## 3. Toplu parçala (referans/yeni_toplu_parcala.png)
- "Toplu parçala" artık hemen parçalamaz, SEÇİM MODUNU açar. Izgara kırmızı kenarlı olur, hiçbir eşya seçili gelmez.
- Eşyaya basınca kırmızı çerçeve ve tik gelir, tekrar basınca kalkar. Basılı tutup üstünden geçerek de seçilir.
- "Hepsini seç: Sıradan, Sıra dışı, Nadir" o nadirlikteki uygun eşyaları seçer, tekrar basınca bırakır. Epik ve üstü için toplu düğme YOK, tek tek seçilir.
- Takılı, kilitli, zincirli ve depodaki eşya seçilemez, soluk görünür.
- Altta seçilen sayı, nadirlik dağılımı ve alınacaklar yazar. Altın kesin sayıdır. Materyalin türü rastgele olduğundan ekranda yalnızca kesin bilinen yazılır; önceden belli değilse "7 rastgele materyal" gibi toplam gösterilir, uydurma dağılım yazılmaz.
- Seçim boşken düğme soluktur. Basınca onay: "7 eşya parçalanacak, geri alınamaz." Epik veya üstü varsa onayda o eşyaların resmi ve adı listelenir.
- "Vazgeç", Esc veya sekme değişimi hiçbir şeyi parçalamadan moddan çıkar. İşlem tek seferde kaydedilir.

## 4. Steam'e çekme ve geri çekme (referans/yeni_steam_cek.png)
ESKİ "istediğin an Oyuna al" KURALI KALKAR.

1. Eşya Steam'e çekilince Steam envanterine gider. Oyundaki kopyası çantada zincirli kalır; takılamaz, satılamaz, parçalanamaz, üretime ve depoya giremez.
2. **7 gün** boyunca geri çekilemez. Düğme soluktur ve kalan süre yazar. Süre Steam sunucu saatinden hesaplanır (GetServerRealTime), bilgisayar saatinden değil.
3. 7 gün dolunca "Geri çek" açılır. Onay: "Eşya Steam envanterinden silinecek ve oyuna dönecek."
4. **SIRA ŞARTTIR:** önce eşya Steam envanterinden silinir ve Steam bunu onaylar, ancak ondan sonra zincir açılıp eşya kullanılabilir olur. Onay gelmeden eşya hiçbir durumda oyunda kullanılabilir olmaz.
5. Eşya satılır veya takas edilirse oyundaki zincirli kopya da silinir ve bildirim çıkar.

Yarıda kesilme (elektrik, internet, çökme):
- Silme isteği gönderilip cevap gelmeden oyun kapanırsa eşya ne kaybolmalı ne iki tane olmalı. Yalnızca "eşya artık Steam'de yok" bilgisine bakarak geri VERME: oyuncu o arada eşyayı satmış olabilir, eşya çoğalır.
- Önerilen yol: ConsumeItem yerine **ExchangeItems**. Steam eşyayı silip yerine, satılamayan ve takas edilemeyen bir "geri dönüş fişi" verir. Steam belgesine göre bu değişim tek parçadır: ya ikisi de olur ya hiçbiri. Oyun fişi görünce eşyayı açar, sonra fişi tüketir. Açılan fişin numarası kayda yazılır, aynı fiş iki kez kullanılmaz.
- Değişim tek tanım numarası çıkardığı için fişin hangi eşyaya ait olduğu, istekten ÖNCE kayda yazılan eşya numarasıyla eşleştirilir. Aynı anda tek geri çekme yürür.
- Bu yolu Steam'in güncel belgesinden doğrula ve test et. Olmuyorsa kodlamadan önce bana seçenekleri yaz.

Silinme denetimi:
- Zincirli eşya yalnızca Steam envanteri EKSİKSİZ ve BAŞARILI okunduğunda, eşya orada yoksa silinir. İnternet yoksa, Steam kapalıysa veya cevap hatalıysa hiçbir şey silinmez, "Steam'e bağlanılamıyor" yazar.
- Pazara konan ama henüz satılmayan eşya Steam envanterinden geçici olarak çıkıyor olabilir. Bunu gerçek hesapla dene. Çıkıyorsa ve ilandaki eşya okunamıyorsa zincirli kopya hemen silinmez, "Steam'de görünmüyor" diye bekler; satıldığı nasıl anlaşılacak, bana yaz.

Pazardan alınan eşya: başkasından satın alınan eşyada 7 gün bekleme YOK (DENEME, `pazar_bekleme_gun: 0`). "Oyuna al" ile aynı güvenli sırayla, önce Steam'den silinip sonra oyuna gelir. Benim çektiğim eşya oyunun kaydından tanınır.

Günlük hak (4, Özel Depo ile 6) değişmez. Geri çekmek hak yemez, kullanılmış hakkı da geri vermez.

## 5. Üretimde parça seçme ücreti (referans/yeni_parca_secimi.png)
Amaç: oyuncular genelde RASTGELE kullansın. Seçmek lükstür.
- "Parça" düğmesi pencereyi açar. Rastgele en üstte, yeşil, ÜCRETSİZ ve varsayılan. Her birleştirmeden sonra seçim kendiliğinden Rastgele'ye döner.
- Eski 500 × seviye ücreti KALKAR.
- `ucret = 9000 * 1.047^sv * saat[cikacakNadirlik]`, iki anlamlı basamağa yuvarlanır. `sv` = gruptaki en yüksek seviye. Üretilen parça hangisi olursa olsun ücret aynıdır.
- `saat` o seviyedeki yaklaşık kaç saatlik altın kazancı istendiğidir (DENEME):

| Çıkacak | Saat | Sv 5 | Sv 15 | Sv 30 | Sv 50 | Sv 75 | Sv 95 |
|---|---|---|---|---|---|---|---|
| Sıra dışı | 2 | 23.000 | 36.000 | 71.000 | 180.000 | 560.000 | 1.400.000 |
| Nadir | 6 | 68.000 | 110.000 | 210.000 | 540.000 | 1.700.000 | 4.200.000 |
| Epik | 24 | 270.000 | 430.000 | 860.000 | 2.100.000 | 6.800.000 | 17.000.000 |
| Efsanevi | 72 | 820.000 | 1.300.000 | 2.600.000 | 6.400.000 | 20.000.000 | 51.000.000 |
| Kadim | 240 | 2.700.000 | 4.300.000 | 8.600.000 | 21.000.000 | 68.000.000 | 170.000.000 |
| Kozmik | 720 | 8.200.000 | 13.000.000 | 26.000.000 | 64.000.000 | 200.000.000 | 510.000.000 |

- 9000 * 1.047^sv saatlik kazanç TAHMİNİDİR. Oyundaki gerçek saatlik altın kazancını her seviye için ölç, farklıysa bu tabanı gerçek değere göre düzelt, `saat` sütununu değiştirme. Sonucu bana tablo olarak yaz.
- Altın yetmiyorsa parçalar soluk olur ve ne kadar eksik olduğu yazar. Seçim yapılınca birleştirme onayında ücret tekrar yazar.
- Hayat ağacındaki parça seçme indirimi bu ücrete uygulanır, toplamda en fazla %30.
- %50'lik basamakta başarısız olursa ücret geri verilir, eşyalar kaybolur (eski kural).

## Açılış ekranı

Tarif `dokuman/ACILIS.md`, ölçü ve süreler `gorseller/acilis/yerlesim.json`, örnek `referans/starbelt/starbelt_acilis.mp4`. Video oyunda kullanılmaz.

- Ekran kendi penceresindedir (`src/pencere/acilisPenceresi.ts`, `src/cizim/acilis/`), akış kuralları `src/mantik/acilis.ts` dosyasında ve testlidir. Kapanana kadar şerit ve menü çubuğu görünmez, tepsi menüsü de açmaz.
- Yüzde: ayarlar %5, kayıt %10, oyun %10, kapalıyken geçen süre %5, şerit sayfası %10, şeridin görselleri %60.
- Yükleme 60 saniye hiç ilerlemezse hata sayılır.
- Bilgisayar açılınca başlatma kaydı `--windows-ile` ekiyle yapılır, bu ekle açılınca ekran gösterilmez. Yalnızca yükleme hatasında açılır.
- Deneme (yalnızca geliştirici derlemesi): `ACILIS_DENEME=yavas8` 8 saniye bekletir, `ACILIS_DENEME=hata` ilk yüklemeyi bozar.
