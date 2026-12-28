import veri from '../veri/destekler.json';

export type Destek = keyof typeof veri;
export type DestekSecimi = readonly [Destek, Destek];

export const DESTEKLER = Object.keys(veri) as Destek[];
export const VARSAYILAN_DESTEKLER: DestekSecimi = ['sifaci', 'tank'];

/** 3 gemiden 2 farklısı seçilir. Kayıttan gelen bozuk seçim varsayılana döner. */
export function destekSecimiCoz(ham: unknown): DestekSecimi {
  if (Array.isArray(ham) && ham.length === 2 && ham[0] !== ham[1] && ham.every((d) => DESTEKLER.includes(d))) {
    return [ham[0], ham[1]];
  }
  return VARSAYILAN_DESTEKLER;
}
