import type { Dil } from '../dil';

/** Bu bilgisayara özel tercihler. Oyun ilerlemesinden ayrı dosyada durur. */
export interface Ayarlar {
  dil: Dil | 'sistem';
  kareHizi: number;
  /** Şeridin ve ana pencerenin büyüklük katı. */
  seritBoyutu: number;
  pencereBoyutu: number;
  /** 0-100. */
  efektSesi: number;
  muzikSesi: number;
  /** Oyun ya da film tam ekranken şerit görünse de ses çıkmaz. */
  tamEkrandaSustur: boolean;
  /** Oyun ya da film tam ekran açılınca şerit çekilir. */
  tamEkrandaGizle: boolean;
  /** Daha az ve daha sönük skill efekti. */
  efektAzalt: boolean;
  sarsinti: boolean;
  /** Menü düğmelerindeki kırmızı sayılar. */
  menuBildirimleri: boolean;
  /** Oyunun kendi fare imleçleri. */
  oyunFaresi: boolean;
  /** Kapalıyken açılışta yalnızca logo ve bar kısa süre görünür. */
  acilisAnimasyonu: boolean;
  /** Windows açılınca oyun da açılır. */
  acilistaBaslat: boolean;
  /** Geliştirme: Özel Depo DLC'si varmış gibi davranır. Steam'de yerini gerçek DLC denetimi alır. */
  ozelDepoDeneme: boolean;
  /** Geliştirme: bütün DLC sınıflarına sahipmiş gibi davranır. */
  dlcSinifDeneme: boolean;
  /** Geliştirme: Pazar DLC'si varmış gibi davranır. */
  pazarDeneme: boolean;
  /** Geliştirme: Korsan DLC'si varmış gibi davranır. */
  korsanDeneme: boolean;
  /** Korsan gemisi çıkarken kısa alarm. */
  korsanAlarmi: boolean;
  /** Alınan Korsan kaplaması ve Ganimet izi şeritte görünür. */
  korsanGorunumu: boolean;
}
export const DIL_SECENEKLERI = ['sistem', 'tr', 'en'] as const;
export const KARE_HIZLARI = [15, 30, 60] as const;
/** 0.27.0 ve öncesinin ses adları. */
const ESKI_SES: Record<string, number> = { kapali: 0, kisik: 30, orta: 60, yuksek: 100 };
export const BOYUTLAR = [0.8, 1, 1.25, 1.5] as const;
export const SERIT_YERLERI = ['sol', 'orta', 'sag'] as const;
export type SeritYeri = (typeof SERIT_YERLERI)[number];
export type AyarIstegi = Partial<Ayarlar> & { konum?: SeritYeri };

export const VARSAYILAN_AYARLAR: Ayarlar = {
  dil: 'sistem', kareHizi: 30, seritBoyutu: 1, pencereBoyutu: 1, efektSesi: 30, muzikSesi: 30, tamEkrandaSustur: true, tamEkrandaGizle: true, efektAzalt: false, sarsinti: true, menuBildirimleri: true, oyunFaresi: true, acilisAnimasyonu: true, acilistaBaslat: false, ozelDepoDeneme: false, dlcSinifDeneme: false, pazarDeneme: false, korsanDeneme: false, korsanAlarmi: true, korsanGorunumu: true,
};

/** Bozuk ya da eksik değerlerin yerine `taban`daki gelir. */
export function ayarCoz(ham: unknown, taban: Ayarlar = VARSAYILAN_AYARLAR): Ayarlar {
  const { dil, kareHizi, seritBoyutu, pencereBoyutu, efektSesi, muzikSesi, tamEkrandaSustur, tamEkrandaGizle, efektAzalt, sarsinti, menuBildirimleri, oyunFaresi, acilisAnimasyonu, acilistaBaslat, ozelDepoDeneme, dlcSinifDeneme, pazarDeneme, korsanDeneme, korsanAlarmi, korsanGorunumu } = (typeof ham === 'object' && ham !== null ? ham : {}) as Partial<Ayarlar>;
  const boyut = (x: unknown, yedek: number) => (BOYUTLAR as readonly unknown[]).includes(x) ? (x as number) : yedek;
  const ses = (x: unknown, yedek: number) => {
    if (typeof x === 'string' && Object.hasOwn(ESKI_SES, x)) return ESKI_SES[x]!;
    return typeof x === 'number' && Number.isFinite(x) ? Math.round(Math.min(100, Math.max(0, x))) : yedek;
  };
  const anahtar = (x: unknown, yedek: boolean) => (typeof x === 'boolean' ? x : yedek);
  return {
    dil: DIL_SECENEKLERI.includes(dil as Dil) ? dil! : taban.dil,
    kareHizi: (KARE_HIZLARI as readonly unknown[]).includes(kareHizi) ? kareHizi! : taban.kareHizi,
    seritBoyutu: boyut(seritBoyutu, taban.seritBoyutu),
    pencereBoyutu: boyut(pencereBoyutu, taban.pencereBoyutu),
    efektSesi: ses(efektSesi, taban.efektSesi),
    muzikSesi: ses(muzikSesi, taban.muzikSesi),
    tamEkrandaSustur: anahtar(tamEkrandaSustur, taban.tamEkrandaSustur),
    tamEkrandaGizle: anahtar(tamEkrandaGizle, taban.tamEkrandaGizle),
    efektAzalt: anahtar(efektAzalt, taban.efektAzalt),
    sarsinti: anahtar(sarsinti, taban.sarsinti),
    menuBildirimleri: anahtar(menuBildirimleri, taban.menuBildirimleri),
    oyunFaresi: anahtar(oyunFaresi, taban.oyunFaresi),
    acilisAnimasyonu: anahtar(acilisAnimasyonu, taban.acilisAnimasyonu),
    acilistaBaslat: anahtar(acilistaBaslat, taban.acilistaBaslat),
    ozelDepoDeneme: anahtar(ozelDepoDeneme, taban.ozelDepoDeneme),
    dlcSinifDeneme: anahtar(dlcSinifDeneme, taban.dlcSinifDeneme),
    pazarDeneme: anahtar(pazarDeneme, taban.pazarDeneme),
    korsanDeneme: anahtar(korsanDeneme, taban.korsanDeneme),
    korsanAlarmi: anahtar(korsanAlarmi, taban.korsanAlarmi),
    korsanGorunumu: anahtar(korsanGorunumu, taban.korsanGorunumu),
  };
}
