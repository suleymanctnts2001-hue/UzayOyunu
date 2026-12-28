import profil from '../veri/gelisimProfili.json';

/** Profilin bir adımı, bölüm. */
const ADIM = profil.adim;

/** Tasarımdaki tabloya göre `n`. bölüme gelen oyuncunun beklenen seviyesi. */
export function beklenenSeviye(n: number): number {
  const adim = Math.floor(n / ADIM);
  const bas = adim === 0 ? profil.ilkSeviye : profil.adimSonuSeviye[adim - 1]!;
  const son = profil.adimSonuSeviye[adim]!;
  return Math.round(bas + ((son - bas) * (n % ADIM)) / (ADIM - 1));
}

/** Tersi: bu seviyedeki oyuncunun bulunması beklenen bölüm, kesirli olabilir. */
export function beklenenBolum(seviye: number): number {
  const sonlar = profil.adimSonuSeviye;
  const i = Math.max(0, sonlar.findIndex((s) => seviye <= s));
  const bas = i === 0 ? profil.ilkSeviye : sonlar[i - 1]!;
  return i * ADIM + ((ADIM - 1) * (seviye - bas)) / (sonlar[i]! - bas);
}
