# Genel kontrol (29.12.2026, 0.33.0)

Ölçümler ekran kartı olmayan 4 çekirdekli Linux'ta yapıldı. Windows'ta yeniden ölçülmeli.

## Yazı taşması
8 bölüm, Üretim'in ve Sıralama'nın bütün sekmeleri, Toplu parçala ve Steam'e Çek; Türkçe ve İngilizce; pencere %80, %100, %125, %150; ekran ölçeği %100, %125, %150. Uç kayıt: 9,8 trilyon altın, 99. seviye, son bölüm.
Bulunan tek taşma Hayat Ağacı'ndaki öz kutusuydu (5 haneli öz), düzeltildi.

## İşlemci ve bellek
| Durum | Toplam işlemci |
|---|---|
| Şerit açık, 30 kare/sn | %3,8 |
| Şerit ve Envanter açık | %3,9 |
| Şerit açık, 15 kare/sn ve az efekt | %2,6 |
| Şerit gizli | %0,4 |

Hedef arka planda %2'nin altıdır: gizliyken tutuyor, açıkken ekran kartı olmadan tutmuyor.
Bellek: sektör değiştikçe 1057 MB'a çıkıyordu, artık 450-470 MB'ta kalıyor (`src/pencere/bellek.ts`).

## Bölüm bitişindeki seviye ve süre
Simülasyon oyuncusu, Şifacı + Bozucu, günde 12 saatlik kazanç. 0.34.0'da uygulandı: `saldiriTaban` 17 (ilk 40 bölümde %18'den yükselir), tecrübe `saat` 130 ve `us` 1,7.

| | Hedef | Önce | 0.34.0 (8 deneme, 3 sınıf) |
|---|---|---|---|
| Kolay biter | Sv 35 | Sv 19-26, 0,5-1,1. gün | Sv 31-37, 6-10. gün |
| Normal biter | Sv 65 | Sv 49-55, 3. gün | Sv 61-67, 13-18. gün |
| Zor biter | Sv 95 | Sv 80-84, 8-11. gün | Sv 94-98, 28-35. gün |
| 30. gündeki seviye | ortalama 95, şanslı 99, şanssız 90 | | ortalama 94, en iyi 98, en kötü 91 |
| Düştüğü an takılabilen eşya | | %2-7 | %53-85 |

## Epik ve üstü eşya, birleştirme
- Günde sandıktan 2,9-3,3, birleştirmeden 0,4-1,1 (öneride 3,3-3,9 ve 1,3).
- Birleştirme ilk turu kısaltır: birleştirmesiz 10,0 ve 13,1 gün, birleştirmeyle 8,5 ve 10,5 gün (Avcı, 2 deneme).

## Normal Güneş kilitliyken Sv 50 sandık
Yeniden oluşmuyor: sandık en çok düştüğü bölümün seviyesinde olur, bunu denetleyen test var (`test/cogalma.test.ts`).

## 0.38.0: tecrübe hızı
Tecrübe `saat` 40, `us` 1,8 (Avcı, Şifacı + Bozucu, günde 12 saatlik kazanç).

| | 0.34.0 | 0.38.0 |
|---|---|---|
| Seviyenin düşen eşyadan geri kalmadığı süre | %67 | %99-100 |
| 1. gün | Sv 10 | Sv 18 |
| 5,5. gün | Sv 28 | Sv 60 |
| Sv 99 | 28. günden sonra | 12-15. gün |
| Zor biter | 28. gün | 15-17. gün |

## 0.39.0: seviye önde, tur 25-30 gün
Tecrübe `saat` 30, `us` 2,2. Düşman `canArtis` 1,0315, `saldiriTaban` 17,5, `saldiriArtis` 1,0235. 8 deneme (Avcı, Muhafız, Bombacı):

| | Hedef | Ortalama | Aralık |
|---|---|---|---|
| 1. gün | Sv 20 | Sv 20 | 17-24 |
| 7. gün | Sv 65 | Sv 65 | 61-67 |
| İlk tur | 25-30 gün | 27 gün | 18-34 |

Avcı 29-33, Muhafız 23-34, Bombacı 18-22 gün. Fark en çok son bossta oluşur.

## 0.40.0: boss hareketleri
Alev Titanı ve Kırağı Muhafızı savaşı, ekran ölçeği 1, ekran kartı olmayan makine. İşlemci Electron'un kendi ölçümü (`getAppMetrics`, bütün süreçlerin toplamı).

| | Eski | Yeni |
|---|---|---|
| 30 kare ayarı | 30,3 kare/sn, %5,2-5,9 | 30,3 kare/sn, %5,6-6,2 |
| 60 kare ayarı | 62,5 kare/sn, %6,5-6,7 | 62,5 kare/sn, %7,5-7,9 |
| Boss gelirken ilk 7 sn (döngü belleğe çizilir) | %5,0-7,5 | %10,0-12,5 |

Bu ölçüm bellekteki döngü yoludur. Ekran kartı yolu yalnızca yazılımla taklit edilerek denendi (62,5 → 61 kare/sn), gerçek ekran kartında ölçülmedi.

## 0.42.0: ilk 20 seviyede hızlı kesim, derinlik
Her sınıfta 4 deneme. `hizliKesim`: `kat` 3, `can` 0,93. Ödül 1,12 ve 1,20 ile denendi, ikisinin arasında 1,15 seçildi (1,15'in kendisi ayrıca ölçülmedi).

| Avcı / Muhafız / Bombacı | Eski | Ödül 1,12 | Ödül 1,20 |
|---|---|---|---|
| Dakikada kesim, başlangıç | 14 / 8 / 13 | 32 / 18 / 33 | |
| 12 saatte seviye | 22 / 19 / 20 | 22 / 18 / 19 | 23 / 20 / 20 |
| 24 saatte seviye | 34 / 30 / 29 | 34 / 30 / 28 | 34 / 32 / 29 |

Art arda boss nihaisi atılırken (Kor Akrep, Hurda Yiyen): 30,3 kare/sn aynı, işlemci %3,0-3,2 → %3,8-3,9.

## 0.42.1: tek vuruşta ölmesin
Sabit 3 parça yerine parça sayısı geminin saldırısına bağlı. Avcı / Muhafız / Bombacı:

| | 0.41.0 | 0.42.0 | 0.42.1 |
|---|---|---|---|
| Tek vuruşta ölen küçük düşman (Sv 20'ye kadar, 1 deneme) | %6 / 16 / 4 | %91 / 76 / 61 | %13 / 20 / 4 |
| Dakikada kesim, 1. saat (4 deneme) | 14 / 9 / 13 | 34 / 22 / 33 | 18 / 13 / 17 |
| 12 saatte seviye | 22 / 19 / 20 | 22 / 18 / 19 | 24 / 20 / 20 |
| 24 saatte seviye | 34 / 30 / 29 | 34 / 30 / 28 | 35 / 31 / 29 |

0.42.0 sütunundaki sayılar ödül 1,12 ile ölçüldü.
