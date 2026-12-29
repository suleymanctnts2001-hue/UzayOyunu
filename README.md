# UzayOyunu

Görev çubuğunun üstünde duran, tam otomatik uzay RPG'si (Windows, Steam). Tasarım: `dokuman/TASARIM.md`.

## Çalıştırma

[Node.js](https://nodejs.org) 22.12 veya üstü gerekir.

```bash
npm install
npm run dev
```

| Komut | Ne yapar |
|---|---|
| `npm run dev` | Oyunu geliştirme modunda açar |
| `npm test` | Mantık testlerini çalıştırır |
| `npm run tip` | TypeScript tip kontrolü |
| `npm run denge` | Denge simülasyonu: gerçek ilerleme hızı, bölüm süreleri, ölüm oranı |
| `npm run paket` | `dist/` içine Windows zip'i üretir |
| `npm run paket:kurulum` | Arkadaş denemesi için kendini güncelleyen kurulum dosyası (`dokuman/SUNUCU.md`) |

## Klasörler

- `src/mantik`: çizimden ve Electron'dan bağımsız kurallar, testleri `test/` içinde
- `src/cizim`: Canvas 2D ile şerit, `envanter/` içinde ana pencere
- `src/pencere`: Electron pencereleri, tepsi, sürükleme, kayıt dosyası
- `arac`: denge simülasyonu, ses üretici (`python3 arac/ses_uret.py`, numpy ve ffmpeg ister)
- `sesler`: oyunun sesleri ve müzikleri
- `src/veri`: ayarlanabilir bütün sayılar
- `src/dil`: Türkçe ve İngilizce yazılar
