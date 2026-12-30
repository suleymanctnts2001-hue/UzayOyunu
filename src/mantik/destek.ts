import veri from '../veri/destekler.json';
import ekonomi from '../veri/ekonomi.json';
import type { HayatBonusu } from './hayat';

export type Destek = keyof typeof veri;
export type DestekSecimi = readonly [Destek, Destek];

export const DESTEKLER = Object.keys(veri) as Destek[];
export const VARSAYILAN_DESTEKLER: DestekSecimi = ['sifaci', 'tank'];

/** 5 gemiden 2 farklısı seçilir. Kayıttan gelen bozuk seçim varsayılana döner. */
export function destekSecimiCoz(ham: unknown): DestekSecimi {
  if (Array.isArray(ham) && ham.length === 2 && ham[0] !== ham[1] && ham.every((d) => DESTEKLER.includes(d))) {
    return [ham[0], ham[1]];
  }
  return VARSAYILAN_DESTEKLER;
}

export type DestekSeviyeleri = Record<Destek, number>;
export const DESTEK_EN_YUKSEK = ekonomi.destek.enYuksekSeviye;
export const ilkDestekSeviyeleri = (): DestekSeviyeleri => Object.fromEntries(DESTEKLER.map((d) => [d, 1])) as DestekSeviyeleri;

/** Seviyenin etkiye çarpanı, 1. seviyede 1. */
export const destekCarpani = (d: Destek, seviye: number) => 1 + veri[d].seviyeArtisi * (seviye - 1);
/** Seviye ve hayat ağacıyla birlikte etkinin çarpanı. */
export const destekGucu = (d: Destek, seviyeler: DestekSeviyeleri, b: Pick<HayatBonusu, 'destekEtkisi'>) =>
  destekCarpani(d, seviyeler[d]) * (1 + b.destekEtkisi);

/** Bozucu'nun düşman saldırısını ve savunmasını düşürme oranı. */
export const bozmaOrani = (guc: number) => Math.min(veri.bozucu.etki.enCok, veri.bozucu.etki.dusurme * guc);
/** Yağmacı seçiliyse düşmandan gelen altın ve materyalin artışı. Sandıklara dokunmaz. */
export const yagmaOrani = (secim: readonly Destek[], seviyeler: DestekSeviyeleri, b: Pick<HayatBonusu, 'destekEtkisi'>) =>
  secim.includes('yagmaci') ? veri.yagmaci.etki.kazanc * destekGucu('yagmaci', seviyeler, b) : 0;

/** `seviye`den bir sonrakine geçmenin bedeli. */
export function destekBedeli(seviye: number, indirim = 0): { altin: number; disli: number } {
  const { altin, disli, artis, disliArtis } = ekonomi.destek;
  const bedel = (taban: number, kat: number) => Math.round(taban * kat ** (seviye - 1) * (1 - indirim));
  return { altin: bedel(altin, artis), disli: bedel(disli, disliArtis) };
}
