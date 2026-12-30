import veri from '../veri/menu.json';

export type GrupAdi = keyof typeof veri.gruplar;
export interface Grup {
  /** Sabit simge. Boşsa hakkı olan ilk satırınki. */
  ikon: string | null;
  satirlar: readonly string[];
  sayi: readonly string[];
  nokta: string | null;
}
export const GRUPLAR = veri.gruplar as Record<GrupAdi, Grup>;
export const grupMu = (ad: string): ad is GrupAdi => Object.hasOwn(GRUPLAR, ad);

/** Sunucudan gelen etkinliğin menüdeki özeti. `kalan`: açıksa bitişine, kapalıysa açılışına kalan ms. */
export type EtkinlikOzeti = { durum: 'acik'; hak: number; enCok: number; kalan: number } | { durum: 'kapali'; kalan: number } | { durum: 'isimYok' | 'baglantiYok' };
export interface MenuBilgisi {
  dunya: EtkinlikOzeti | null;
  karaDelik: EtkinlikOzeti | null;
}

export interface GrupOzeti {
  /** Kırmızı sayı, 0 ise çıkmaz. */
  sayi: number;
  /** Sayı yokken küçük nokta. */
  nokta: boolean;
  /** Simgesi gösterilecek satır, sabit simgelilerde null. */
  ikon: string | null;
  soluk: boolean;
}
/** Grubun düğmesinde ne görünür? `gorunen`: bu derlemede olan satırlar, `sayilar`: satırların bildirimi. */
export function grupOzeti(g: Grup, gorunen: readonly string[], sayilar: Readonly<Record<string, number>>): GrupOzeti {
  const say = (s: string) => (gorunen.includes(s) ? sayilar[s] ?? 0 : 0);
  const sayi = g.sayi.reduce((t, s) => t + say(s), 0);
  const nokta = sayi === 0 && g.nokta !== null && say(g.nokta) > 0;
  if (g.ikon !== null) return { sayi, nokta, ikon: null, soluk: false };
  const satirlar = g.satirlar.filter((s) => gorunen.includes(s));
  const hakli = satirlar.filter((s) => g.sayi.includes(s));
  const ilk = hakli.find((s) => say(s) > 0);
  // Hakla işleyen etkinliği olmayan derlemede (Steam) düğme hep soluk kalmasın
  return { sayi, nokta, ikon: ilk ?? satirlar[0] ?? null, soluk: ilk === undefined && hakli.length > 0 };
}
