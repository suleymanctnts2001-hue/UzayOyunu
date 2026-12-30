Oyuna FİLO sistemi ekliyoruz (başka oyunlardaki klan). Yıldız Yiyen etkinliği bittikten sonra başla. Ekteki ekranlar/*.png hedef görünümdür, HTML ve CSS'ten ölçü al (HTML'deki oyun görselleri zaten gorseller/ klasöründedir). Adlar ve sayılar örnektir. TASARIM.md'ye yeni bölüm olarak yaz, çelişki görürsen dur ve sor. Sayılar DENEME, veri dosyasında dursun.

TEMEL
- Filoda en çok 20 kişi. Oyuncu aynı anda tek filoda olur.
- Kurmak için 1. sektörü (Hurda, Kolay) geçmiş olmak ve altın gerekir. Altın miktarını ekonomiye göre öner.
- Ad 3-20 karakter, etiket 3-4 harf, ikisi de benzersiz. Küfür ve yasaklı ad süzgeci olsun. Etiket oyuncu adının önünde sıralamalarda görünür: [STAR] Atmaca.
- Simge: simgeler/ içindeki 6 taneden biri (Kartal, Aslan, Yıldız, Kurukafa, Çark, Gezegen) ve arkasındaki 6 ışık renginden biri. Dosya yükleme yok.
- Rol rozetleri roller/ içindedir (amiral, kaptan, pilot): üye listesinde ve terfi düğmelerinde rolün yanında görünür.
- Kazanan çerçeveleri cerceveler/ içindedir (altin, gumus, bronz). Simge çerçevenin ortasına, çerçeve genişliğinin %60'ı kadar konur. Kazanan filonun simgesi göründüğü her yerde 1 hafta çerçeveli çizilir.
- Katılım türü: Açık, Başvuru, Yalnızca davet.
- Filodan ayrılan veya atılan 24 saat başka filoya giremez.

YETKİLER
| İşlem | Amiral | Kaptan (en çok 3) | Pilot |
|---|---|---|---|
| Başvuru kabul / reddet, davet | evet | evet | hayır |
| Pilot at | evet | evet | hayır |
| Kaptan at | evet | hayır | hayır |
| Terfi ettir, rütbe düşür | evet | hayır | hayır |
| Duyuru yaz | evet | evet | hayır |
| Görev yenile | evet | evet | hayır |
| Ad, etiket, simge, katılım türü | evet | hayır | hayır |
| Amiralliği devret, filoyu dağıt | evet | hayır | hayır |
- Yönetim sekmesi yalnızca amiral ve kaptana görünür. Kaptanda yetkisi olmayan bölümler hiç görünmez.
- Yetki her işlemde sunucuda denetlenir, ekranda düğmeyi gizlemek yetmez.
- Atma, devretme, dağıtma ve ayrılma onay ister. Dağıtmada filonun adı yazılarak onaylanır.
- Amiral ayrılmadan önce amiralliği devretmelidir, tek kişi kaldıysa filo dağılır.
- Amiral 14 gün girmezse yetki en eski aktif kaptana, kaptan yoksa en çok katkı yapan üyeye geçer.
- Bütün yönetim işlemleri "Son işlemler"e yazılır.

SINIRLAR
- Ad ve etiket: 30 günde 1, 50.000 altın (altını ekonomiye göre öner).
- Simge ve ışık rengi: haftada 1, ücretsiz.
- Görev yenile: filo başına haftada 1. Bitmemiş bir görev seçilir, yerine başka görev gelir ve ilerlemesi sıfırdan başlar. Biten görev ve sabit olan "Yıldız Yiyen'e saldır" yenilenemez, aynı görevden ikinci kez ödül alınamaz.
- Duyuru: 80 karakter, süzgeçten geçer, bildirilebilir.

SEVİYE VE BONUS (bilerek çok küçük)
- Filo tecrübesi haftalık görevlerden gelir. En yüksek seviye 10.
- Bonus yalnızca altın: 3. seviyede +%1, 6. seviyede +%2, 10. seviyede +%3. Savaş gücü verilmez.

HAFTALIK GÖREVLER
- Her hafta 3 ortak görev. Havuz: düşman yok et, boss yen, Yıldız Yiyen'e saldır, sandık aç, birleştirme yap, bölüm geç. Yıldız Yiyen'e saldır her hafta vardır.
- Hedefler aktif üye sayısına göre ayarlanır, küçük filo da bitirebilsin.
- Yıldız Yiyen haftasıyla aynı anda başlar ve biter.
- Üçü bitince o hafta katkı yapmış her üyeye 1 normal sandık. İçinden çıkan satılamaz.

YILDIZ YİYEN FİLO SIRALAMASI (asıl yarış)
- Boss penceresinde Sıralama sekmesine "Oyuncular / Filolar" seçimi eklenir.
- Puan, filonun o hafta en çok hasar veren 10 üyesinin toplam hasarıdır.
- Oyuncunun hasarı, o hafta ilk saldırısını yaptığı andaki filoya yazılır. Hafta içinde filo değiştirse de taşınmaz.
- İlk 100 filo ve oyuncunun kendi filosu görünür. Botlar ve admin hesapları girmez.
- Ödül: ilk 3 filonun simgesine 1 hafta altın, gümüş, bronz çerçeve (hafta içinde kürsüde de o anki ilk 3 böyle görünür). İlk 10 filonun o hafta en az 5 saldırı yapan üyelerine az miktarda altın. Eşya verilmez. Aynı ödül iki kez verilemez.

EKRANLAR
- ekran_0: alt menüye "Filo" düğmesi. Sığsın diye Ayarlar yalnızca simge olur. Bekleyen başvuru varsa amiral ve kaptanda kırmızı sayı.
- ekran_3 Genel: filonun afişi, içinde üyelerin gerçek gemileri yavaşça süzülür (en çok 7). Görev kartları, Yıldız Yiyen sırası, haftanın yıldızları, son olaylar.
- ekran_6 Üyeler: liste kayar, 20 kişi görünür. Üyeye basınca sağda kartı ve yetkiye göre düğmeler. Kendi kartında "Filodan ayrıl". Kaptan kartında "Rütbesini düşür".
- ekran_7 Yönetim: başvurular, filo kimliği, görev yenile, duyuru, son işlemler.
- ekran_8: simge seçimi. Filo kurarken de aynı pencere kullanılır.
- ekran_4: Yıldız Yiyen filo sıralaması. ekran_5: filosu olmayanın gördüğü Filo ara, Filo kur, Davetler.

YAPMA
- Eşya, altın veya materyal aktarma yok. Serbest sohbet yok. Filo savaşı ve filo ağacı yok.

SUNUCU
- Üyelik, görev ve puanlar sunucuda tutulur. Olamayacak değerler reddedilir.
- Aynı anda gelen iki kabul filoyu 20 kişiyi aşırmasın.
- Sunucuya ulaşılamazsa yalnızca Filo ekranı "Bağlantı yok" der, oyun ve son bilinen altın bonusu 24 saat sürer.
- Steam'e geçince de çalışabilmesi için oyuncu kimliğini tek arayüzden al.

TESLİM
- Yazılar tr ve en. Test yaz, yetki tablosunun her satırı testte olsun. Mevcut kayıtları ve sezonu bozma.
- Sırayla ilerle: 1) sunucu ve yetkiler, 2) Genel, Üyeler ve Filo ara, 3) Yönetim ve simge, 4) görevler ve bonus, 5) Yıldız Yiyen filo sıralaması. Her adımda ekran görüntüsü göster ve onayımı bekle.
- Ben onaylamadan yayin dalına gönderme.
