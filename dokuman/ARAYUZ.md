# ARAYÜZ VE KURAL GÜNCELLEMESİ

Bu dosya, konusu olan her yerde TASARIM.md ve önceki metinlerin yerine geçer. Sayılar DENEME, veri dosyasında dursun.
Örnek ekranlar: `referans/arayuz/`. Resimlerdeki isimler, seviyeler ve miktarlar örnektir, gerçek veriyi göster.
`referans/arayuz/olculer/*.py` bu örnekleri çizen kodlardır. **Çalıştırma, oyuna ekleme.** Yalnızca konum, boyut ve renk okumak için kullan: birim 944x532'lik pencerenin pikselidir, `(x0,y0,x1,y1)` sırasıyladır.

## 1. Ortak kurallar
- Bütün pencereler 944x532 tasarım boyutundadır, ayardaki pencere boyutuna göre birlikte ölçeklenir. Yetenekler ve Sıralama da aynı boya gelir.
- Renkler: pencere zemini #09142C'den #030710'a, panel #071126, panel kenarı #2C68A4, parlak kenar #4EB0F0, yazı #E8F2FF, ikincil yazı #96B4DA, vurgu #78CDFF, altın #FFD46E, olumlu #6EEB8C, olumsuz #FF6E64.
- Nadirlik (kenar / zemin): Sıradan #96A0B0/#1B212D, Sıra dışı #4AD674/#09301F, Nadir #4292FF/#09204C, Epik #B460FF/#28114A, Efsanevi #FF8C28/#4A2308, Kadim #FF4654/#460C16, Kozmik #46F0E6/#06383E.
- Köşeler sol üst ve sağ altta kesik. Ana işlem düğmesi altın, normal düğme mavi, geçersiz düğme soluk, tehlikeli düğme kırmızı.
- En küçük yazı 10 px (ölçeklenmeden önce). Yazılar koddan gelir, Türkçe ve İngilizcede taşmaz.
- Tek ortak bileşenler: düğme, sekme, eşya kutusu, panel, anahtar, seviye elmasları, alt çubuk. Ekranlar bunları kullanır.

### Eşya kutusu
- Zemin ve kenar nadirlik renginde. Sol üstte seviye (yalnızca sayı, koyu etikette), sağ üstte silahın sınıf amblemi, sol altta takılıya göre yeşil yukarı veya kırmızı aşağı ok, sağ altta kilit veya Steam damgası.
- Seviye yetmiyorsa sayı kırmızı, eşya soluk.
- Seçili eşya: dışına parlak ALTIN çerçeve ve köşebent, hafif büyür. Aynı anda tek seçim. Üzerine gelince ince soluk çerçeve. Kural bütün ekranlarda aynı.
- Zincirli eşya: %55 karartma ve üstünde `gorseller/zincir/zincir_8kare.png` (1-4 kilitlenme, 5 duran, 6-8 kırılma). Örnek: zincir.gif.

### Alt çubuk
- Altın, "Otomatik aç" anahtarı ve iki sandık. Eski onay kutusu kalkar. Kutunun tamamı tıklanır. Açıkken "Sıradaki 12:40", sandık yokken "Sandık bekleniyor", kapalıyken "Kapalı" yazar.
- Yetenekler ve Sıralama'da alt çubuk yoktur.

## 2. Savaş şeridi (serit_1, serit_2, serit_3)
- Arka plan %70-80 parlaklığa iner, gemilerin çevresinde ince ışık olur (bizimkiler mavi, düşman kırmızı).
- Hasar sayıları: normal beyaz, kritik büyük sarı ve "!", alınan kırmızı, iyileşme yeşil. Kalın siyah kenarlı, can barının üstüne binmez.
- Düşman can barları tek tip ve ince.
- Boss can barı şeridin TAM ORTASINDA. ×3/×2/×1 barın sağında kalır, ortalamayı bozmaz. Boss adı ve skill adı barın altında ortalı.
- Seviye: altın altıgen içinde "LVL" ve sayı, simge yok. Seviye atlayınca parlayıp büyür. Altıgen, sayı 3 haneli rütbe değil yalnız seviye gösterir.
- Can %35 altına inince bar kırmızı. Tecrübe barında yüzde yazar.
- Skill kutularında skill ikonu. Hazırken kenarı parlar, beklerken karartma saat yönünde açılır ve kalan saniye yazar. Boş yuva altın yanıp söner, "Skill tak" yazar ve Yetenekler'i açar.
- Bölüm: gezegen, zorluk simgesi, ad, sağda "Dalga 2/3" veya "BOSS · Özel faz", altında 10 bölümlük çizgi.
- Sandık varsa parlar, stok doluysa kırmızı parlar.
- Terfi hazırsa bölüm alanında altın "TERFİYE HAZIR" düğmesi çıkar ve Terfi ekranını açar. Hazır değilse görünmez.
- Menü düğmelerinde kırmızı bildirim sayısı: Envanter (yeni eşya), Yetenekler (harcanacak puan), Hayat Ağacı (alınabilir düğüm), Üretim (yapılabilir birleştirme). Ekran açılınca Envanter sayısı sıfırlanır. Ayardan kapatılabilir.
- Admin düğmesi yalnızca geliştirici derlemesinde.

## 3. Harita (harita.png)
- Gezegenler soldan sağa hafif, YASSI bir yay üstünde: Hurda sol üst, Buz, Kovan en altta ortada, Güneş, Boşluk sağ üst. Merkezler (1402x786 örnekte): 145,318 / 335,440 / 545,490 / 755,440 / 945,318.
- Açık yol parlak mavi çizgi, kapalı yol kesik çizgi. Zorluk butonu ve sağ panel yerinde kalır, hiçbir gezegenin üstüne binmez.

## 4. Envanter (envanter_1 - 4)
- Eşya seçilmemişken çanta 5 sıra görünür, ayrıntı kutusu yoktur. Eşya seçilince çanta 3 sıraya iner, altta eşya kartı açılır. Boş yere basınca kart kapanır.
- Sayfa numaraları (1, 2, 3) kalkar, tek kaydırma olur. "Düzenle" boşlukları kapatır, zincirli eşya yerinde kalır.
- Boş gemi yuvasında parçanın silik resmi ve kısa adı.
- Eşya kartı: ad, nadirlik, seviye, sınıf şeridi ("BOMBACI SİLAHI", ortak parçada "TÜM GEMİLER", takılamıyorsa kırmızı), Güç, takılıyla karşılaştırma, ek özellik yuvaları. Düğmeler: Tak, Kart Bas, Kilitle, Depola, Steam'e Çek, Parçala.
- Sınıf adının altında "Er | Terfi ›" düğmesi Terfi ekranını açar, terfi hazırsa altın yanar.
- Sağ üstte "Steam'e Çek" düğmesi.
- Büyüteç ayrıntılı değerler ekranını açar (envanter_4): üstte 4 büyük değer ve kaynak dağılımı (Gemi, Eşya, Yetenek, Hayat ağacı), altta gruplar. Sıfır değerler soluk. Envanterdeki sayı ile aynı yuvarlama kullanılır. Değere basınca ayrıntılı kaynak listesi açılır.

### Özel Depo
- Depo sekmesinde üstte 4 yuva, altta çanta birlikte görünür. Sürükleyerek veya çift tıklayarak taşınır.
- Depoya konan eşya çantadan tamamen çıkar, yalnızca depoda durur. Geri alınca çantaya döner, çanta doluysa "Çantada yer yok".
- Takılı ve zincirli eşya konamaz. Depodaki eşya takılamaz, parçalanamaz, üretime girmez. Taşıma tek işlemdir, oyun kapansa bile eşya kaybolmaz veya çoğalmaz.

## 5. Üretim (uretim_1, uretim_2_kozmik, uretim_3_basarisiz, uretim_birlesme.gif)
Temel Üretim, Gelişmiş Üretim, 20 seviye düğmesi ve 5 sektör cevheri KALKAR. Oyuncudaki cevherler dişliye çevrilir (DENEME 1'e 1). Görseller silinmez.

Kural: aynı nadirlikten 9 eşya, bir üst nadirlikten 1 eşya verir. Bütün basamaklarda 9: Sıradan, Sıra dışı, Nadir, Epik, Efsanevi, Kadim, Kozmik.
- BAŞARI ŞANSI: Efsanevi'ye kadar her basamak %100. **Efsanevi → Kadim %50, Kadim → Kozmik %50.**
- Başarısız olursa konan 9 eşyanın hepsi kaybolur. Veri dosyasında `basarisizlikta_iade: 0` ayarı olsun, sonradan değiştirebilelim. Parça seçme altını başarısızlıkta geri verilir.
- Şansı artıran bonus yok, ekranda yazan oran gerçek orandır. Sonuç basıldığı anda belirlenip kaydedilir, oyunu kapatıp açmak sonucu değiştirmez.
- Bu iki basamakta reaktörün üstünde "Başarı şansı %50" yazar ve birleştirmeden önce onay sorulur: "%50 şansla başarısız olur ve 9 eşya kaybolur."
- BAŞARISIZLIK ANİMASYONU (uretim_basarisiz.gif, yaklaşık 3,5 sn): ilk yarısı başarılı olanla AYNI başlar, oyuncu sonucu önceden anlamaz. Sonra çekirdek titrer, ışıklar hedef renk ile kırmızı arasında gidip gelir, makine giderek artan şekilde sarsılır. Çekirdek küçülüp patlar, konan eşyaların kendi resimleri dörde bölünüp dönerek dağılır, kırmızı duman kalır, ışık iki kez titreyip "BAŞARISIZ" yazar (uretim_3_basarisiz.png).
- Aynı gerilim bölümü (titreme ve renk gidip gelmesi) %50'lik basamaklarda başarılı olunca da oynar, sonunda parlayıp eşya çıkar. %100'lük basamaklarda gerilim bölümü yoktur.
- Sarsıntı yalnızca makineye uygulanır, yazı ve düğmeler sabit kalır. "Ekran sarsıntısı" ayarı kapalıysa sarsıntı olmaz. Basınca atlanır. Eşya yokken Birleştir düğmesi soluktur.
- Kadim ve Kozmik YALNIZCA birleştirmeden çıkar, sandıktan çıkmaz. Bilerek çok zordur, kolaylaştırma. Güç çarpanları ve ek özellik yuvaları oyundaki şimdiki hâliyle kalır, bana tablo olarak yaz.
- Seviye grupları: 1-5, 10-15, 20-25, 30-35, 40-45, 50-55, 60-65, 70-75, 80-85, 90-95. Yalnızca aynı gruptaki eşyalar birlikte konur. Çıkan seviye gruptaki iki seviyeden biridir, olasılık konan EŞYALARIN oranıdır: 5 tane Sv 10 ve 4 tane Sv 15 ise %56 ve %44. Kristal orana katılmaz. Oran ekranda yazar.
- Parça rastgele. Altın verip parça seçilebilir (ücret: STARBELT.md 5. bölüm). Silah yalnızca sahip olunan sınıflardan çıkar.
- Eksik yer kristalle dolar, yer başına 5, en fazla 4 yer. Sıradan, Sıra dışı, Nadir için mavi, Epik için mor kristal. Efsanevi ve Kadim'de kristal kullanılamaz.
- Takılı, kilitli, zincirli, depodaki eşya listede görünmez. Kart basılmış eşya konursa ek özelliklerin kaybolacağı sorulur.
- "Otomatik doldur" seçili grupta en zayıf eşyadan başlar. Ekran açılınca en yüksek uygun grup seçili gelir.

Ekran: `gorseller/uretim/makine_<nadirlik>.png` çıkacak nadirliğe göre seçilir, yuva konumları `yerlesim.json`. Zemin envanterle aynı renktir. Nadirlik taşları `nadirlik/`, aynı taşlar eşya kartında ve sandık açılışında da kullanılır.
Animasyon yaklaşık 3 sn: eşyalar borulardan reaktöre akar, `birlesme_8kare.png` nadirlik renginde oynar, eşya belirir. Basınca atlanır. Sonuç animasyondan ÖNCE kaydedilir.

## 6. Yetenekler (yetenekler.png, yetenekler_onizleme.gif)
- Sol taraf aynı düzen, ikonlar 46 px, aktifler 54 px. Durum: altın dolu, mavi puan verilmiş, yeşil ve + açılabilir, soluk lacivert kilitli.
- Üstte "Harcanacak puan", 0 ise soluk.
- Sağ panel: üstte CANLI ÖNİZLEME. Seçili skill, kullanılan gemiyle ve bulunulan sektörün düşmanlarıyla küçük sahnede 3-4 sn'de bir oynar. Savaşın çizim kodu kullanılır, asıl savaşı ve kayıtları etkilemez. Kilitli skiller de izlenir. Pasifte etkisi gösterilir. Ekran kapanınca durur.
- Altında ikon, ad, bekleme, açıklama, seviye elmasları, şimdiki ve sonraki değer, GELİŞTİR, "Hepsini ver", savaşta kullanılan 2 skill. "Puanları sıfırla" onay ister ve bedelini yazar.

## 7. Hayat Ağacı (hayat_agaci.png)
- 24 küçük düğümün ikonu `gorseller/hayat_agaci/dugum/`. Dal sırasıyla: zenginlik altin, materyal, parcalama_altini, boss_altini / savas saldiri, saldiri_hizi, kritik_hasari, boss_hasari / dayaniklilik can, savunma, can_yenileme, boss_direnci / kesif tecrube, kristal, veri_karti, dalga_hizi / filo sifaci, tank, guclendirici, destek_maliyeti / atolye parca_secme, yeniden_isle, parcalama_materyali, puan_iade.
- Üretim değiştiği için: "Üretimde Nadir ve üstü" yerine Veri Kartı düşme şansı +%1 (göreli), "Üretim maliyeti" yerine parça seçme ücreti -%1. Alınmış seviyeler korunur.
- Her dal kendi renginde, arka plan da hafif o renkte. Dolu düğüm altın kenarlı, açılabilir renkli, kilitli soluk ama görünür. Altında 5 seviye elması.
- Soldan dala basınca harita o dala kayar. Merkez, + ve − düğmeleri.

## 8. Steam'e Çek (steam_cek.png)
- Önceki Steam metninin kuralları geçerli: günde 4 hak, Özel Depo DLC'siyle 6, zincirleme. Geri çekme 7 gün sonra: STARBELT.md 4. bölüm.
- DEĞİŞENLER: Epik, Efsanevi, Kadim ve Kozmik çekilebilir. Birleştirmeden çıkan Epik ve üstü de çekilebilir, "üretilen eşya çekilemez" kuralı İPTAL. Kart basılmış eşya yine çekilemez. Steam tanımı sayısı yaklaşık 3.700 olur, sınırı belgeden doğrula.
- Görünüm yeni örnekteki gibi, eski steam_ekrani penceresi kullanılmaz.
- Pazarda ilandaki eşyada düğme "Önce satışı kaldır" olur, bunun Steam'den okunup okunamadığını doğrula. Okunamıyorsa bana söyle.

## 9. Düzen (duzen_1_gemi, duzen_2_destek)
- 7 gemi kartı: sınıf renginde ışık, seviye veya DLC etiketi, 3 önemli skill, düğme. 8. yerde DLC kartı Steam sayfasını açar, hepsine sahip olanda görünmez. Açılır reklam yok.
- 5 destek kartı: seçililer altın çerçeveli, numara yazmaz (30.12.2026). Geliştirme bedeli kartta. İki seçiliyken üçüncüyü seçmek hangisinin çıkacağını sorar.

## 10. Sıralama (siralama.png)
- Kurallar aynı, pencere ortak boya gelir. Kürsü resmi eski pencere.png'den kesilir. Satır yüksekliği 30, yazılar en az 11.

## 11. Terfi (terfi_1_hazir, terfi_2_kilitli)
- Rütbe adı oyun sıfırlama sayısının adıdır, ek güç vermez. 16 rütbelik yol görünür.
- "Silinmeden kurtar": Epik ve üstü, zincirsiz ve depoda olmayan eşyalar. HATA: şu an eşyanın yerinde yalnızca Steam simgesi görünüyor, eşyanın kendi resmi görünmeli.
- "Steam'e çek" ve "Özel Depo'ya koy" ilgili ekranı o eşyalar seçili açar. Zincirli eşyalar terfide silinmez.
- "TERFİ ET" onay penceresi açar, oraya TERFİ yazılınca onaylanır. Değerli eşya varsa sayısını tekrar uyarır.
- Kilitliyken 150 bölümlük ilerleme çubuğu.

## 12. Ayarlar (ayarlar.png)
- Gruplar: Ses, Görüntü, Şerit ve pencere, Genel. Ses için 0-100 sürgü, eski Kapalı/Kısık/Orta/Yüksek değerleri 0/30/60/100 olur.
- Oyunda olup örnekte olmayan ayarların hiçbirini silme, uygun gruba koy. Sığmazsa kaydırma ekle ve hangileri olduğunu yaz. Örnekte olup oyunda olmayanları ekle.

## 13. Kontrol edilecekler
- Normal Güneş kilitliyken Sv 50 sandık nereden geldi? Yeni düştüyse hatayı düzelt.
- Bölüm bitişlerinde oyuncu seviyesi tablosu: hedef Kolay 35, Normal 65, Zor 95. İlk tur yaklaşık 30 gün.
- Birleştirmenin ilk tur süresine etkisi, günde kaç Epik ve üstü çıktığı.

## Çanta eklemeleri
- Tek eşyada **Parçala** her nadirlikte önce onay açar: eşya, kesin altın, materyal adedi ve türlerin gerçek şansı yazar. Vazgeç ve Esc hiçbir şeyi parçalamaz.
- Çantadaki materyale basınca kartı açılır: adı, sayısı, ne işe yaradığı, nereden geldiği ve harcandığı ekrana giden düğme.
- Fareyle üstünde durulan altın, materyal, Yaşam Özü, sandık, özellik, boş yuva ve ağaç düğümünün açıklaması çıkar (`src/cizim/envanter/ipucu.ts`). Yeni kaynak görseli `materyal/` altındaysa açıklaması kendiliğinden bağlanır, yazısı dil dosyasına eklenir.

## Dünya Bossu eklemeleri
- Şerit menüsünde altın "Dünya Bossu" düğmesi, kırmızı sayı bugünkü kalan hak. Etkinliğin çalışmadığı derlemede (Steam) düğme yoktur.
- Pencere `src/cizim/envanter/dunya.ts`, sonuç ve ödül kartı şeritte `src/cizim/etkinlikKarti.ts`. Hedef görünüm `referans/yildiz_yiyen/ekranlar/`.
- Sıralama ekranında unvan adın yanında, gemi izi geminin arkasında, titan rozeti adın yanında görünür. Kürsüde unvan fareyle üstünde durunca yazar.
- Etkinlik eşyasında titan damgası ve "Etkinlik eşyası, satılamaz" yazısı vardır.
