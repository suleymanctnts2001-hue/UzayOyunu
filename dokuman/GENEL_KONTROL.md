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
Simülasyon oyuncusu, Şifacı + Bozucu, günde 12 saatlik kazanç. Öneri: `saldiriTaban` 12, tecrübe `saat` 110 ve `us` 1,75. Oyuna uygulanmadı, onay bekliyor.

| | Hedef | Şu an (4 deneme, 3 sınıf) | Öneri (2 deneme, Avcı) |
|---|---|---|---|
| Kolay biter | Sv 35 | Sv 19-26, 0,5-1,1. gün | Sv 32-33, 6. gün |
| Normal biter | Sv 65 | Sv 49-55, 3. gün | Sv 58-62, 11-12. gün |
| Zor biter | Sv 95, 30. gün | Sv 80-84, 8-11. gün | Sv 93-97, 25-27. gün |
| Düştüğü an takılabilen eşya | | %2-7 | %59-61 |

## Epik ve üstü eşya, birleştirme
- Günde sandıktan 2,9-3,3, birleştirmeden 0,4-1,1 (öneride 3,3-3,9 ve 1,3).
- Birleştirme ilk turu kısaltır: birleştirmesiz 10,0 ve 13,1 gün, birleştirmeyle 8,5 ve 10,5 gün (Avcı, 2 deneme).

## Normal Güneş kilitliyken Sv 50 sandık
Yeniden oluşmuyor: sandık en çok düştüğü bölümün seviyesinde olur, bunu denetleyen test var (`test/cogalma.test.ts`).
