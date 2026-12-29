import { readFileSync, renameSync, writeFileSync } from 'node:fs';

/** Şerit konumu ve ayarlar gibi, bozulursa varsayılana dönülebilen küçük dosyalar. */
export function oku<T>(dosya: string, coz: (ham: unknown) => T): T {
  try {
    return coz(JSON.parse(readFileSync(dosya, 'utf8')));
  } catch {
    return coz(null); // İlk açılış ya da bozuk dosya
  }
}

/** Yazıldığından emin olur: elektrik kesilse de kalır. */
export function saglamYaz(dosya: string, deger: unknown): boolean {
  try {
    writeFileSync(`${dosya}.gecici`, JSON.stringify(deger), { flush: true });
    renameSync(`${dosya}.gecici`, dosya);
    return true;
  } catch (hata) {
    console.error('Dosya kaydedilemedi:', dosya, hata);
    return false;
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
