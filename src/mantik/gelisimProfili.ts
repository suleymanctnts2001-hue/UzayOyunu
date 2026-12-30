import ekonomi from '../veri/ekonomi.json';
import galaksi2 from '../veri/galaksi2.json';
import profil from '../veri/gelisimProfili.json';

const acikGezegen = galaksi2.acik ? galaksi2.gezegenler.filter((g) => g.acik).length : 0;
/** En yüksek gemi seviyesi: 1. galaksi 99, Organix ile 114, sonraki her açık gezegen 9 ekler. */
export const EN_YUKSEK_SEVIYE = ekonomi.enYuksekSeviye + (acikGezegen && galaksi2.seviye.ilk + (acikGezegen - 1) * galaksi2.seviye.sonraki);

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
  const son = sonlar.at(-1)!;
  if (seviye > son) return sonlar.length * ADIM - 1 + (seviye - son) * profil.galaksi2Bolumu;
  const i = Math.max(0, sonlar.findIndex((s) => seviye <= s));
  const bas = i === 0 ? profil.ilkSeviye : sonlar[i - 1]!;
  return i * ADIM + ((ADIM - 1) * (seviye - bas)) / (sonlar[i]! - bas);
}
