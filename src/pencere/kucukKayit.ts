import { readFileSync, renameSync, writeFileSync } from 'node:fs';

/** Şerit konumu ve ayarlar gibi, bozulursa varsayılana dönülebilen küçük dosyalar. */
export function oku<T>(dosya: string, coz: (ham: unknown) => T): T {
  try {
    return coz(JSON.parse(readFileSync(dosya, 'utf8')));
  } catch {
    return coz(null); // İlk açılış ya da bozuk dosya
  }
}

export function yaz(dosya: string, deger: unknown): void {
  try {
    writeFileSync(`${dosya}.gecici`, JSON.stringify(deger));
    renameSync(`${dosya}.gecici`, dosya);
  } catch (hata) {
    console.error('Dosya kaydedilemedi:', dosya, hata);
  }
}
