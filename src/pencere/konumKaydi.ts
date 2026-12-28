import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { konumCoz, type Nokta } from '../mantik/konum';

export function konumOku(dosya: string): Nokta | null {
  try {
    return konumCoz(JSON.parse(readFileSync(dosya, 'utf8')));
  } catch {
    return null; // İlk açılış ya da bozuk dosya: varsayılan yer kullanılır.
  }
}

export function konumYaz(dosya: string, konum: Nokta): void {
  try {
    writeFileSync(`${dosya}.gecici`, JSON.stringify(konum));
    renameSync(`${dosya}.gecici`, dosya);
  } catch (hata) {
    console.error('Şerit konumu kaydedilemedi:', hata);
  }
}
