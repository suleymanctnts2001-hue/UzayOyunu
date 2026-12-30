# AppID gelince yapılacaklar

1. Steamworks sayfasında uygulamayı aç, AppID'yi `src/veri/steam.json` içindeki `appId` alanına yaz.
2. Steamworks SDK'yı partner sitesinden indir. İçindeki `redistributable_bin/win64/steam_api64.dll` dosyasını projede `steamworks_sdk/redistributable_bin/win64/` klasörüne koy. Bu klasör GitHub'a gitmez.
3. `npm run paket:oyuncu` ile oyuncu sürümünü üret. Geliştirici sürümü Steam'e hiç bağlanmaz.
4. Steam açıkken oyunu dene. Uygulama yayında değilken yalnızca Steamworks'te yetki verdiğin hesaplar girebilir.
5. Listeleri elle açmana gerek yok, oyun ilk skorda kendisi açar. Yayından önce Steamworks panelinden adlarını ve sıralama yönlerini kontrol et (yalnız `hizli_boss` listeleri artandır, ötekiler azalan).
6. Yayından önce deneme skorlarını panelden sıfırla.
7. Yayıncı anahtarını (publisher key) oyuna, koda ya da GitHub'a asla koyma. Hile artarsa listeleri "Trusted" yapıp skoru kendi sunucundan yazdırabilirsin: `SkorYazici` arayüzünün yeni bir uygulaması yeter.

## DLC sınıfları
- Sahiplik yalnızca `src/pencere/dlc.ts` içindeki `sahipOlunanlar` ile sorulur. DLC AppID'leri gelince Steam'in "bu DLC yüklü mü" sorusu oraya bağlanır, başka dosya değişmez.
- Steam bağlanmadan "sahip değil" denirse Keskin'le kalmış oyuncu Avcı'ya döner. İlk cevap gelene kadar son bilinen sahiplik kullanılmalı.
- Eşyalar Steam envanterinden gelince DLC silahları sandık tarifine ancak DLC sahibi için konmalı.

## Skor sınırları
Ayarlar `src/veri/siralama.json` içindedir. `hasarSiniri`, tek vuruşun gemi gücünün en çok kaç katı olabileceğidir. Skill ya da eşya güçlenirse `npx tsx arac/hasarOlc.ts` ile yeniden ölç (28.12.2026'da üç ücretsiz sınıfta en çok 0,74, DLC sınıflarında 1,68 çıktı, sınır 5).

## Eşya tanımları (Steam'e Çek)

1. `src/veri/steam.json` içine oyunun `appId` ve Özel Depo DLC'sinin `ozelDepoAppId` numarasını yaz. Gemi DLC'leri `gemiDlcAppId`, Pazar DLC'si `pazarDlcAppId`.
2. `npm run steam:esya` çalıştır. Çıkan `dist/steam_esyalar.json` dosyasını Steamworks'te Topluluk → Envanter Servisi sayfasına yükle.
3. Yeni oyunun eşyalarının pazara açılması için gereken onayı çıkıştan önce Valve'a sor.
4. Eşya resimleri herkese açık bir adresten verilmelidir (`icon_url`), bu alan henüz yazılmıyor.
5. Gerçek bağlantı henüz yazılmadı: `SteamBaglantisi` arayüzünün altı işlevi `src/pencere/steamKur.ts` içinde bağlanacak.

