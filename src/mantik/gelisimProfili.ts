import profil from '../veri/gelisimProfili.json';
import { SEKTOR_BOLUMU } from './bolum';

/** Tasarımdaki tabloya göre `n`. bölüme gelen oyuncunun beklenen seviyesi. */
export function beklenenSeviye(n: number): number {
  const sektor = Math.floor(n / SEKTOR_BOLUMU);
  const bas = sektor === 0 ? profil.ilkSeviye : profil.sektorSonuSeviye[sektor - 1]!;
  const son = profil.sektorSonuSeviye[sektor]!;
  return Math.round(bas + ((son - bas) * (n % SEKTOR_BOLUMU)) / (SEKTOR_BOLUMU - 1));
}

/** Tersi: bu seviyedeki oyuncunun bulunması beklenen bölüm, kesirli olabilir. */
export function beklenenBolum(seviye: number): number {
  const sonlar = profil.sektorSonuSeviye;
  const i = Math.max(0, sonlar.findIndex((s) => seviye <= s));
  const bas = i === 0 ? profil.ilkSeviye : sonlar[i - 1]!;
  return i * SEKTOR_BOLUMU + ((SEKTOR_BOLUMU - 1) * (seviye - bas)) / (sonlar[i]! - bas);
}
