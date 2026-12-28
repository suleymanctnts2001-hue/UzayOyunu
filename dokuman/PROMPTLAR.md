# Claude Code promptları

Zip'i boş bir klasöre çıkar, Claude Code'u o klasörde aç. Promptları **sırayla** ver. Bir adım istediğin gibi olmadan sonrakine geçme.

## 1. Kurulum ve savaş şeridi
```
CLAUDE.md ve dokuman/TASARIM.md dosyalarının tamamını oku. Önce bana kısa bir plan ve seçtiğin teknolojiyi nedenleriyle yaz, onayımı bekle.
Sonra projeyi kur ve görev çubuğunun üstünde duran savaş şeridini yap: 1. sektör haritası yavaşça kaysın, Avcı ve 2 destek gemisi solda dursun, motor alevi yansın. Şerit hep üstte olsun, sürüklenebilsin, sistem tepsisinden kapatılabilsin. Henüz savaş yok.
```

## 2. Savaş ve denge simülasyonu
```
TASARIM.md 2, 3 ve 4. bölümlere göre savaşı yap. Yalnızca 1. sektör, 3 zorluk, 30 bölüm, mini boss Demirdiş ve ana boss Kara Amiral.
Mantığı çizimden ayrı tut. Mermi, vuruş, hasar sayısı, patlama, can barı ve boss barını ekle. Yenilince 2 bölüm geri gitsin.
Ayrıca penceresiz çalışan bir denge simülasyonu yaz: her bölümün süresini, kalan canı ve ölüm oranını tablo olarak versin. 3. bölümdeki hedef sürelerle karşılaştır, yalnızca DENEME değerlerini ayarla.
```

## 3. Seviye, altın ve kayıt
```
Tecrübe, 99 seviye, altın ve materyal düşmesini ekle. Sürüm numaralı, yedekli otomatik kayıt yap. Kapalıyken kazancı ekle: en fazla 8 saat, %50. Bilgisayar saati geri alınırsa kazanç verme. Kayıt ve kapalıyken kazanç için test yaz.
```

## 4. Eşya, sandık ve envanter
```
TASARIM.md 8, 9 ve 10. bölümlere göre eşya sistemini ve sandıkları yap. Eşya kaynağını 13. bölümdeki EsyaKaynagi arayüzüyle yaz, şimdilik YerelKaynak kullan.
Envanter ekranını referans/envanter.png görünüşünde yap: ortada Avcı'nın üstten görünümü, 5+5 yuva, ızgara, eşya kartı, karşılaştırma, Kuşan ve Parçala. Sandık açılış animasyonlarını, elle ve 15 dakikalık otomatik açmayı ekle. + seviyesi ve enerji yok.
```

## 5. Yetenek ağacı
```
TASARIM.md 6. bölüme göre Avcı'nın yetenek ağacını yap. Ekran referans/yetenek_agaci.png görünüşünde olsun ama ağaç aşağı doğru kaysın, usta pasifler en altta dursun. Aktifler savaşta kendiliğinden kullanılsın, efektleri görünsün. Ağaç veriden çizilsin; Muhafız ve Bombacı'nın verisini de ekle ama seçimi kapalı tut.
```

## 6. Destek gemileri ve harita
```
5 destek gemisini (Şifacı, Tank, Güçlendirici, Bozucu, Yağmacı), 2 seçim kuralını ve seviye sistemini ekle. Harita ekranını yap: sektör, zorluk, bölüm seçimi ve "bu bölümde kal". Ayarlar ekranını ekle.
```

## 7. Hayat ağacı
```
TASARIM.md 11. bölüme göre hayat ağacını yap. Verilen yerleşim formülünü kullan. Sürükleme, tekerlekle yakınlaştırma, küçük harita, dal kısayolları ve düğüm kartı olsun. Görünüş referans/hayat_agaci.png gibi, dal adları ve kurallar TASARIM.md'deki gibi olsun. Toplam özün 3.300 olduğunu testle doğrula. 180 düğümde takılma olmasın.
```

## 8. Kart, üretim, set ve parçalama
```
Veri Kartı, Yeniden İşle, setler, seri dirençleri ve üretim ekranını ekle. Kart basmadan önce eşyanın satılamaz olacağını açıkça göster ve onay iste.
```

## 9. Kalan 4 sektör
```
2, 3, 4 ve 5. sektörleri düşmanları, etkileri, haritaları ve boss mekanikleriyle ekle. Simülasyonu 150 bölüm için çalıştır, TASARIM.md 1. bölümdeki 30 günlük hedefle karşılaştır ve sonucu bana tablo olarak göster.
```

## 10. Reset
```
TASARIM.md 12. bölüme göre reseti ekle. Neyin silineceğini ve kaç altın geleceğini göster, yazarak onay iste, resetten hemen önce kaydın yedeğini al. Rütbe rozetlerini, "Terfi Et" düğmesini ve terfi ekranını ekle, rütbe yalnızca envanterde görünsün. Özel Depo'yu DLC olarak ekle, geliştirmede ayarla açılabilsin.
```

## 11. Muhafız ve Bombacı
```
Muhafız ve Bombacı'yı oynanabilir yap. Üç sınıfı simülasyonda karşılaştır: Avcı bossta, Bombacı kalabalıkta, Muhafız dayanıklılıkta önde olsun ama hiçbiri toplam ilerlemede diğerlerinden %15'ten fazla geride kalmasın.
```

## 12. Ses, dil ve performans
```
TASARIM.md 16. bölümdeki sesler için yer aç, eksik dosyada oyun hata vermesin. İngilizce dil dosyasını ekle. Arka planda işlemci ve bellek kullanımını ölç, 17. bölümdeki hedefe indir. Tam ekran uygulamada şeridi gizle.
```

## 13. Steam
```
Önce güncel Steamworks belgelerini oku ve TASARIM.md 13. bölümdeki planın hâlâ geçerli olup olmadığını bana yaz. Onayımdan sonra SteamKaynagi'ni, eşya tanımlarını, başarımları, bulut kaydını ve DLC kontrolünü ekle. Pazar satışını ayrı bir ayarla kapalı başlat.
```

## Bir şey ters giderse
```
Şu sorun var: [ne oldu]. Olması gereken: [ne bekliyordun]. Önce nedenini bul ve bana kısaca anlat, sonra düzelt ve test ekle.
```
