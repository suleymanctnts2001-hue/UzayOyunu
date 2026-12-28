import veri from '../veri/destekler.json';
import ekonomi from '../veri/ekonomi.json';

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

export type DestekSeviyeleri = Record<Destek, number>;
export const DESTEK_EN_YUKSEK = ekonomi.destek.enYuksekSeviye;
export const ilkDestekSeviyeleri = (): DestekSeviyeleri => ({ sifaci: 1, tank: 1, guclendirici: 1 });

/** Seviyenin etkiye çarpanı, 1. seviyede 1. */
export const destekCarpani = (d: Destek, seviye: number) => 1 + veri[d].seviyeArtisi * (seviye - 1);

/** `seviye`den bir sonrakine geçmenin bedeli. */
export function destekBedeli(seviye: number, indirim = 0): { altin: number; disli: number } {
  const { altin, disli, artis } = ekonomi.destek;
  const kat = artis ** (seviye - 1) * (1 - indirim);
  return { altin: Math.round(altin * kat), disli: Math.round(disli * kat) };
}
