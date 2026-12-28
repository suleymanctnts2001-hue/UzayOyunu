import type { Dil } from '../dil';

/** Bu bilgisayara özel tercihler. Oyun ilerlemesinden ayrı dosyada durur. */
export interface Ayarlar {
  dil: Dil | 'sistem';
  kareHizi: number;
}
export const DIL_SECENEKLERI = ['sistem', 'tr', 'en'] as const;
export const KARE_HIZLARI = [15, 30, 60] as const;
export const SERIT_YERLERI = ['sol', 'orta', 'sag'] as const;
export type SeritYeri = (typeof SERIT_YERLERI)[number];
export type AyarIstegi = Partial<Ayarlar> & { konum?: SeritYeri };

export const VARSAYILAN_AYARLAR: Ayarlar = { dil: 'sistem', kareHizi: 30 };

/** Bozuk ya da eksik değerlerin yerine `taban`daki gelir. */
export function ayarCoz(ham: unknown, taban: Ayarlar = VARSAYILAN_AYARLAR): Ayarlar {
  const { dil, kareHizi } = (typeof ham === 'object' && ham !== null ? ham : {}) as Partial<Ayarlar>;
  return {
    dil: DIL_SECENEKLERI.includes(dil as Dil) ? dil! : taban.dil,
    kareHizi: (KARE_HIZLARI as readonly unknown[]).includes(kareHizi) ? kareHizi! : taban.kareHizi,
  };
}
