import en from './en.json';
import tr from './tr.json';

export type Anahtar = keyof typeof tr;
export type Dil = 'tr' | 'en';

const sozlukler: Record<Dil, Record<Anahtar, string>> = { tr, en };

export function dilSec(sistemDili: string): Dil {
  return sistemDili.toLowerCase().startsWith('tr') ? 'tr' : 'en';
}

export type Cevir = (anahtar: Anahtar, degerler?: Record<string, string | number>) => string;

/** Yazıdaki `{ad}` yerlerine verilen değerleri koyar. */
export function cevirici(dil: Dil): Cevir {
  return (anahtar, degerler = {}) =>
    sozlukler[dil][anahtar].replace(/\{(\w+)\}/g, (tam, ad: string) => String(degerler[ad] ?? tam));
}

export const yuzdeYaz = (x: number, dil: Dil) =>
  (dil === 'tr' ? '%' : '') + (x * 100).toLocaleString(dil, { maximumFractionDigits: 1 }) + (dil === 'tr' ? '' : '%');

// Her karede yeniden kurulursa sayı yazmak çizimin en pahalı işi oluyor.
const bicimler = new Map<string, Intl.NumberFormat>();
function bicimleyici(dil: Dil, basamak: number): Intl.NumberFormat {
  const ad = `${dil}${basamak}`;
  let b = bicimler.get(ad);
  if (!b) bicimler.set(ad, (b = new Intl.NumberFormat(dil, { maximumFractionDigits: basamak })));
  return b;
}

const EKLER = ['', 'K', 'M', 'B', 'T'];

/** Büyük sayıları kısaltır: 1234 → 1,23K. */
export function sayiYaz(sayi: number, dil: Dil): string {
  let n = Math.floor(sayi);
  let ek = 0;
  while (n >= 1000 && ek < EKLER.length - 1) {
    n /= 1000;
    ek++;
  }
  const basamak = ek === 0 || n >= 100 ? 0 : n >= 10 ? 1 : 2;
  const kirpik = Math.floor(n * 10 ** basamak) / 10 ** basamak;
  return bicimleyici(dil, basamak).format(kirpik) + EKLER[ek];
}

export function sureYaz(saniye: number, t: Cevir): string {
  const toplam = Math.floor(saniye / 60);
  const saat = Math.floor(toplam / 60);
  return saat > 0 ? t('sure.saatDakika', { saat, dakika: toplam % 60 }) : t('sure.dakika', { dakika: toplam });
}
