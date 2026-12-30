import en from './en.json';
import tr from './tr.json';
import { terfiAcik } from '../veri/ekonomi.json';

export type Anahtar = keyof typeof tr;
export type Dil = 'tr' | 'en';

const sozlukler: Record<Dil, Record<Anahtar, string>> = { tr, en };

export function dilSec(sistemDili: string): Dil {
  return sistemDili.toLowerCase().startsWith('tr') ? 'tr' : 'en';
}

export type Cevir = (anahtar: Anahtar, degerler?: Record<string, string | number>) => string;

/** Terfi kapalıyken ondan söz eden yazıların `.terfisiz` hali okunur. */
const yaziBul = (sozluk: Record<string, string>, anahtar: Anahtar): string => (terfiAcik ? undefined : sozluk[`${anahtar}.terfisiz`]) ?? sozluk[anahtar]!;

/** Yazıdaki `{ad}` yerlerine verilen değerleri koyar. */
export function cevirici(dil: Dil): Cevir {
  return (anahtar, degerler = {}) =>
    yaziBul(sozlukler[dil], anahtar).replace(/\{(\w+)\}/g, (tam, ad: string) => String(degerler[ad] ?? tam));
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
  const kirpik = Math.floor(n * 10 ** basamak + 1e-6) / 10 ** basamak;
  return bicimleyici(dil, basamak).format(kirpik) + EKLER[ek];
}

/** Geri sayım: `3 gün 4 saat`, `2 sa 5 dk`. */
export function kalanYaz(ms: number, t: Cevir): string {
  const dk = Math.max(0, Math.ceil(ms / 60_000));
  const [gun, saat] = [Math.floor(dk / 1440), Math.floor(dk / 60) % 24];
  if (gun > 0) return t('etkinlik.gunSaat', { gun, saat });
  return saat > 0 ? t('etkinlik.saatDakika', { saat, dakika: dk % 60 }) : t('etkinlik.dakika', { dakika: dk });
}

export function sureYaz(saniye: number, t: Cevir): string {
  const toplam = Math.floor(saniye / 60);
  const saat = Math.floor(toplam / 60);
  return saat > 0 ? t('sure.saatDakika', { saat, dakika: toplam % 60 }) : t('sure.dakika', { dakika: toplam });
}

const RAKAM_UNLUSU = ['', 'i', 'i', 'ü', 'ü', 'e', 'ı', 'i', 'i', 'u'];
const ONLUK_UNLUSU = ['', 'u', 'i', 'u', 'ı', 'i', 'ı', 'i', 'e', 'a'];
const EK_UNLUSU: Record<string, string> = { a: 'ı', ı: 'ı', o: 'u', u: 'u', e: 'i', i: 'i', ö: 'ü', ü: 'ü' };
/** Türkçedeki "-sin" eki, son ünlüye uyar: Albay'sın, Çavuş'sun, Mareşali 3'sün. */
export function sinEki(ad: string): string {
  if (/general$/i.test(ad)) return 'sin'; // İnce l: Orgeneral'sin
  const sayi = Number(/\d+$/.exec(ad)?.[0] ?? 0);
  const unlu = sayi ? RAKAM_UNLUSU[sayi % 10] || ONLUK_UNLUSU[Math.floor(sayi / 10) % 10] || 'ü' : [...ad.toLocaleLowerCase('tr')].findLast((h) => h in EK_UNLUSU) ?? 'i';
  return `s${EK_UNLUSU[unlu]}n`;
}
