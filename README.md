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
| `npm run denge` | Denge simülasyonu: bölüm bölüm süre, kalan can, ölüm oranı |
| `npm run paket` | `dist/` içine Windows zip'i üretir |

## Klasörler

- `src/mantik`: çizimden ve Electron'dan bağımsız kurallar, testleri `test/` içinde
- `src/cizim`: Canvas 2D ile şerit
- `src/pencere`: Electron penceresi, tepsi, sürükleme
- `arac`: denge simülasyonu
- `src/veri`: ayarlanabilir bütün sayılar
- `src/dil`: Türkçe ve İngilizce yazılar
