import type { Dil } from '../dil';
import sesVerisi from '../veri/sesler.json';
import type { SesDuzeyi } from './sesler';

/** Bu bilgisayara özel tercihler. Oyun ilerlemesinden ayrı dosyada durur. */
export interface Ayarlar {
  dil: Dil | 'sistem';
  kareHizi: number;
  /** Şeridin ve ana pencerenin büyüklük katı. */
  seritBoyutu: number;
  pencereBoyutu: number;
  efektSesi: SesDuzeyi;
  muzikSesi: SesDuzeyi;
  /** Oyun ya da film tam ekran açılınca şerit çekilir. */
  tamEkrandaGizle: boolean;
  /** Geliştirme: Özel Depo DLC'si varmış gibi davranır. Steam'de yerini gerçek DLC denetimi alır. */
  ozelDepoDeneme: boolean;
}
export const DIL_SECENEKLERI = ['sistem', 'tr', 'en'] as const;
export const KARE_HIZLARI = [15, 30, 60] as const;
export const SES_DUZEYLERI = Object.keys(sesVerisi.duzeyler) as SesDuzeyi[];
export const BOYUTLAR = [0.8, 1, 1.25, 1.5] as const;
export const SERIT_YERLERI = ['sol', 'orta', 'sag'] as const;
export type SeritYeri = (typeof SERIT_YERLERI)[number];
export type AyarIstegi = Partial<Ayarlar> & { konum?: SeritYeri };

export const VARSAYILAN_AYARLAR: Ayarlar = {
  dil: 'sistem', kareHizi: 30, seritBoyutu: 1, pencereBoyutu: 1, efektSesi: 'kisik', muzikSesi: 'kisik', tamEkrandaGizle: true, ozelDepoDeneme: false,
};

/** Bozuk ya da eksik değerlerin yerine `taban`daki gelir. */
export function ayarCoz(ham: unknown, taban: Ayarlar = VARSAYILAN_AYARLAR): Ayarlar {
  const { dil, kareHizi, seritBoyutu, pencereBoyutu, efektSesi, muzikSesi, tamEkrandaGizle, ozelDepoDeneme } = (typeof ham === 'object' && ham !== null ? ham : {}) as Partial<Ayarlar>;
  const boyut = (x: unknown, yedek: number) => (BOYUTLAR as readonly unknown[]).includes(x) ? (x as number) : yedek;
  const ses = (x: SesDuzeyi | undefined, yedek: SesDuzeyi) => (x && SES_DUZEYLERI.includes(x) ? x : yedek);
  return {
    dil: DIL_SECENEKLERI.includes(dil as Dil) ? dil! : taban.dil,
    kareHizi: (KARE_HIZLARI as readonly unknown[]).includes(kareHizi) ? kareHizi! : taban.kareHizi,
    seritBoyutu: boyut(seritBoyutu, taban.seritBoyutu),
    pencereBoyutu: boyut(pencereBoyutu, taban.pencereBoyutu),
    efektSesi: ses(efektSesi, taban.efektSesi),
    muzikSesi: ses(muzikSesi, taban.muzikSesi),
    tamEkrandaGizle: typeof tamEkrandaGizle === 'boolean' ? tamEkrandaGizle : taban.tamEkrandaGizle,
    ozelDepoDeneme: typeof ozelDepoDeneme === 'boolean' ? ozelDepoDeneme : taban.ozelDepoDeneme,
  };
}
