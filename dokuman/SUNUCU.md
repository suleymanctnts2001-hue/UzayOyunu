# Arkadaş denemesi: güncelleme sunucusu

Steam'e geçene kadar deneme sürümü kendi sunucumuzdan dağıtılır. Arkadaşlara yalnızca indirme adresi ya da 1 MB'lık `Starbelt-Kur.exe` gönderilir.

**Akış:** `yayin` dalına yeni sürüm gönderilir → sunucu 2 dakikada bir bakar, oyuncu sürümünü paketler → oyunlar açılışta yeni sürümü bulur, kurar ve yeniden açılır.

## Sunucu kurulumu (bir kez)

Ubuntu 22.04 veya üstü, x86_64 işlemci, 8 GB boş disk. 80 ve 443 portları açık ve boş olmalı.

```bash
curl -fsSL https://raw.githubusercontent.com/suleymanctnts2001-hue/UzayOyunu/yayin/sunucu/kur.sh -o kur.sh
```

```bash
sudo bash kur.sh
```

Alan adı varsa önce sunucunun IP'sine yönlendirilir, sonra `sudo bash kur.sh oyun.ornek.com`. Verilmezse adres IP'den türetilir (`1-2-3-4.sslip.io`). Adres oyunun içine yazılır: sonradan değişirse eski kurulumlar güncelleme bulamaz.

Depo gizliyse betik bir "deploy key" gösterir (yalnızca okuma izni), GitHub'a eklenince komut yeniden çalıştırılır.

## Yeni sürüm yayınlama

1. `package.json` ve `package-lock.json` sürümü artırılır. Artmazsa oyunlar güncelleme görmez.
2. Testler geçince `yayin` dalına gönderilir.

Sunucuda son yayının durumu:

```bash
journalctl -u starbelt-yayin -n 30 --no-pager
```

## Sıralama

Steam gelene kadar sıralama bu sunucudadır (`sunucu/siralama.mjs`, oyunda `src/pencere/denemeSunucusu.ts`).

- İlk girişte Sıralama ekranı açılır ve ad sorulur: 3-16 karakter, aynı ad iki kişide olamaz. Sağ üstteki düğmeyle değişir. Şifre yoktur, kimlik oyuncunun bilgisayarında `siralama.json.kimlik` dosyasındadır, silinirse yeni oyuncu sayılır.
- Skorlar 30 saniyede bir gönderilir, listeler 60 saniye önbellekte kalır. Herkes ile Arkadaşlar aynı listeyi gösterir.
- Admin paneli ya da test düğmesi kullanılmış kayıtların skoru gönderilmez (admin hesapları hariç).
- Skorlar oyuncunun bilgisayarından gelir, hileye karşı korumalı değildir. Yalnızca deneme içindir.
- İndirme sayfasındaki Steam geri sayımının tarihi `sunucu/site/index.html` içindeki `data-cikis` değeridir (şimdi 12.02.2027 20.00).
- Tanıtım videosu indirme sayfasında ilk ekrandadır, kaydırmak gerekmez (kullanıcı kararı): `sunucu/site/tanitim.mp4` (720p) ve kapağı `tanitim.webp`. Video değişirse dosya adı da değişsin, tarayıcılar eskisini saklar.
- **Yönetici sayfası** `/yonetim.html`: oyuncuları, son görülmelerini, seviyelerini gösterir, birini listeden gizler ya da skorlarını siler. Şifreyi `kur.sh` üretir (`/etc/starbelt-yonetici.conf`), depoda ve oyunda yoktur. Buradan hesap admin de yapılır.
- Kayıtlar sunucuda `/home/starbelt/siralama.json` dosyasındadır.

### Botlar

Sıralama boş durmasın diye sunucuda 10 oyuncu oynar (`sunucu/bot.ts`, `sunucu/botlar.ts`). Oyunun gerçek kurallarıyla 1. seviyeden, gerçek zamanda, rastgele kararlarla oynarlar, birkaç saatte bir oyuna girip çıkarlar.

- Sıralamada bot oldukları yazmaz. Yalnızca yönetici sayfası ve `admin.mjs` listesi gösterir.
- Yönetici sayfasındaki "Botları kapat" adlarını, skorlarını ve kayıtlarını siler. Yeniden açılınca 1. seviyeden başlarlar.
- Yalnızca arkadaş denemesinin sunucusundadır, oyun paketine ve Steam'e girmez.

### Admin hesapları

Oyunda adını seçmiş bir hesap, kendi bilgisayarındaki PowerShell'den tek komutla admin olur. Oyun açıksa panel 30 saniye içinde şeridin menüsünde belirir.

```bash
ssh root@SUNUCU node /home/starbelt/oyun/sunucu/admin.mjs OyuncuAdi
```

- Ad verilmezse oyuncular listelenir. Yazılamayan ad için listedeki numara kullanılır: `--no 3`. Adminliği almak: `--kaldir OyuncuAdi`, skorları da silinir.
- Admin hesabında panelle yapılanlar kalıcıdır, skorlar sıralamada ADMIN etiketiyle görünür.
- "Hesabımı sıfırla" hesabı 1. seviyeye döndürür ve sunucudaki skorlarını siler. Eski kayıt `yedekler` klasöründe kalır.
- Yetkiyi sunucu verir, oyun her açılışta ve 30 saniyede bir sorar. Panelin kodu `#yonetici` ile `#son` arasındadır: arkadaş denemesinde (`npm run derle:deneme`) vardır, Steam paketinde (`npm run derle:oyuncu`) yoktur.

```bash
journalctl -u starbelt-siralama -n 30 --no-pager
```

## Kurallar

- Paket deneme sürümüdür: geliştirici kodu içinde yoktur, admin paneli yalnızca yetkili hesapta açılır. Steam bağlantısı da yoktur. Denenebilsin diye bütün DLC'ler (4 sınıf ve Özel Depo) açıktır.
- Kayıt `%APPDATA%/Yildiz Seridi` klasöründedir, güncelleme ve kaldırma ona dokunmaz.
- Açılışta sunucu 4 saniyede yanıt vermezse ya da indirme 20 saniye ilerlemezse oyun beklemeden açılır.
- Açılıştaki bar asıl oyun paketinin inen oranını gösterir. %100 olunca Windows'un küçük kurulum penceresi çıkar, oyun kendiliğinden açılır (`src/pencere/indirmeOlcer.ts`).
- Oyun açıkken 2 dakikada bir bakılır. Bulununca şeridin üstünde indirme oranını gösteren kutu çıkar, inince: "Şimdi güncelle" hemen kurar, "Sonra" 30 dakika sonra yeniden hatırlatır. Şerit gizliyse yalnızca Windows bildirimi görünür. Yeni sürüm arkada iner, oyun kapanınca da kurulur.
- Kurulum sessizdir, Windows penceresi çıkmaz: oyunun geçici klasördeki kopyası açılış ekranında "Yeni sürüm kuruluyor" gösterir, yeni sürüm açılınca kapanır (`src/pencere/kurulumEkrani.ts`).
- Güncelleme yalnızca `resources/app-update.yml` varken çalışır. Zip ve Steam paketlerinde bu dosya yoktur.
- Sunucuda son 5 sürüm kalır. Dosyalar: `sunucu/kur.sh` kurulum, `sunucu/yayinla.sh` paketleme, `sunucu/kurulumPaketi.mjs` kurulum dosyası, `sunucu/site/` indirme sayfası, `sunucu/arac/wine` wine'sız paketleme.

- **Sezon:** `src/veri/siralama.json` içindeki `sezon` artırılınca herkes sıfırdan başlar. Sunucu eski listeleri `siralama.json.sezonN`, oyun eski kaydı `kayit.json.sezonN` olarak saklar. Oyuncu adları, adminler ve engeller kalır. Güncellenmemiş oyun yeni listeye skor yollayamaz. 0.41.0 ile 2. sezon başladı.
- İndirme sayfası, Windows'ta animasyon efektleri kapalı olanlarda sakin hareketle açılır, sağ alttaki düğme tam hareketi açar.

## Kurulumun beklemesi
`sunucu/kurulum.nsh` açık kalan oyunu `taskkill` ile kapatır, her komut en çok 5 sn sürer. electron-builder'ın kendi adımı PowerShell ve WMI kullanır, bazı bilgisayarlarda çok bekletir. Kurulum ekranı yüzde yerine geçen süreyi yazar, 20 sn'den sonra birkaç dakika sürebileceğini söyler.
Güncellemede eski sürümün kaldırıcısı ve ekranı çalışır: bu değişiklik 0.42.0'dan sonraki güncellemelerde görünür.

## Dünya Bossu

`sunucu/etkinlik.mjs`, `siralama.mjs` içinden çalışır, ayrı kurulum istemez. Verisi aynı dosyada `etkinlik` alanındadır, sezondan etkilenmez. Sayılar `src/veri/yildizYiyen.json` içindedir, dosya değişince sunucu kendini yeniden başlatır.

| İstek | İş |
|---|---|
| POST `/api/etkinlik/durum` | Sunucu saati, haklar, boss canı, sıra, alınmamış ödüller |
| POST `/api/etkinlik/basla` | Bir hak düşer, saldırı numarası verir. Hak yoksa 429, pazartesi arasında 423 |
| POST `/api/etkinlik/hasar` | O saldırının o ana kadarki hasarı, 5 saniyede bir gelir. Yinelenen istek iki kez sayılmaz, olamayacak hasar 422 alır |
| POST `/api/etkinlik/odul` | Ödül oyunda kayda geçti, sunucudaki silinir |
| POST `/api/karaDelik/durum` | Kara Delik: sunucu saati, kalan hak, günün güçleri, haftanın kuralı, rekorlar |
| POST `/api/karaDelik/basla` | Bir hak düşer, giriş numarası verir. Hak yoksa 429, kapalıyken 423 |
| POST `/api/karaDelik/dalga` | O girişte temizlenen son dalga. Yinelenebilir, olamayacak dalga 400, eski giriş 409 alır |
| GET `/api/etkinlik/liste?id=` | İlk 100, oyuncu ve komşuları |

Sunucu bir pazartesi kapalı kalırsa ödüller açıldığında dağıtılır.

## Filo

`sunucu/filo.mjs`, `siralama.mjs` içinden çalışır. Verisi aynı dosyada `filo` alanındadır, sezondan etkilenmez. Küfür süzgeci `sunucu/suzgec.mjs` içindedir, oyuna girmez. Dosyalar değişince sunucu kendini yeniden başlatır.

| İstek | İş |
|---|---|
| POST `/api/filo/durum` | Oyuncunun filosu, ya da davetleri ve bekleme süresi |
| POST `/api/filo/islem` | `is` alanındaki işlem: kur, katil, basvuruGeri, davetRet, bildir, ayril, kabul, ret, davet, at, terfi, dusur, devret, dagit, duyuru, ad, etiket, simge, katilim, yenile. Olmazsa `hata` alanında nedeni |
| POST `/api/filo/ara` | Ad, etiket ya da numarayla ilk 50 filo |

Oyuncunun kimliği tek yerden, `siralama.mjs` içindeki `ortam.kendisi` ile sorulur. Steam'e geçince orası ve `dlc` sorusu değişir. Bildirilen filo duyuruları yönetici sayfasının altında çıkar.
