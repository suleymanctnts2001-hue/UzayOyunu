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
  /** Daha az ve daha sönük skill efekti. */
  efektAzalt: boolean;
  sarsinti: boolean;
  /** Menü düğmelerindeki kırmızı sayılar. */
  menuBildirimleri: boolean;
  /** Geliştirme: Özel Depo DLC'si varmış gibi davranır. Steam'de yerini gerçek DLC denetimi alır. */
  ozelDepoDeneme: boolean;
  /** Geliştirme: bütün DLC sınıflarına sahipmiş gibi davranır. */
  dlcSinifDeneme: boolean;
}
export const DIL_SECENEKLERI = ['sistem', 'tr', 'en'] as const;
export const KARE_HIZLARI = [15, 30, 60] as const;
export const SES_DUZEYLERI = Object.keys(sesVerisi.duzeyler) as SesDuzeyi[];
export const BOYUTLAR = [0.8, 1, 1.25, 1.5] as const;
export const SERIT_YERLERI = ['sol', 'orta', 'sag'] as const;
export type SeritYeri = (typeof SERIT_YERLERI)[number];
export type AyarIstegi = Partial<Ayarlar> & { konum?: SeritYeri };

export const VARSAYILAN_AYARLAR: Ayarlar = {
  dil: 'sistem', kareHizi: 30, seritBoyutu: 1, pencereBoyutu: 1, efektSesi: 'kisik', muzikSesi: 'kisik', tamEkrandaGizle: true, efektAzalt: false, sarsinti: true, menuBildirimleri: true, ozelDepoDeneme: false, dlcSinifDeneme: false,
};

/** Bozuk ya da eksik değerlerin yerine `taban`daki gelir. */
export function ayarCoz(ham: unknown, taban: Ayarlar = VARSAYILAN_AYARLAR): Ayarlar {
  const { dil, kareHizi, seritBoyutu, pencereBoyutu, efektSesi, muzikSesi, tamEkrandaGizle, efektAzalt, sarsinti, menuBildirimleri, ozelDepoDeneme, dlcSinifDeneme } = (typeof ham === 'object' && ham !== null ? ham : {}) as Partial<Ayarlar>;
  const boyut = (x: unknown, yedek: number) => (BOYUTLAR as readonly unknown[]).includes(x) ? (x as number) : yedek;
  const ses = (x: SesDuzeyi | undefined, yedek: SesDuzeyi) => (x && SES_DUZEYLERI.includes(x) ? x : yedek);
  const anahtar = (x: unknown, yedek: boolean) => (typeof x === 'boolean' ? x : yedek);
  return {
    dil: DIL_SECENEKLERI.includes(dil as Dil) ? dil! : taban.dil,
    kareHizi: (KARE_HIZLARI as readonly unknown[]).includes(kareHizi) ? kareHizi! : taban.kareHizi,
    seritBoyutu: boyut(seritBoyutu, taban.seritBoyutu),
    pencereBoyutu: boyut(pencereBoyutu, taban.pencereBoyutu),
    efektSesi: ses(efektSesi, taban.efektSesi),
    muzikSesi: ses(muzikSesi, taban.muzikSesi),
    tamEkrandaGizle: anahtar(tamEkrandaGizle, taban.tamEkrandaGizle),
    efektAzalt: anahtar(efektAzalt, taban.efektAzalt),
    sarsinti: anahtar(sarsinti, taban.sarsinti),
    menuBildirimleri: anahtar(menuBildirimleri, taban.menuBildirimleri),
    ozelDepoDeneme: anahtar(ozelDepoDeneme, taban.ozelDepoDeneme),
    dlcSinifDeneme: anahtar(dlcSinifDeneme, taban.dlcSinifDeneme),
  };
}
