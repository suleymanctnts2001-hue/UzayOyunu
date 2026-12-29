import type { Anahtar, Cevir } from '../dil';
import esyaVerisi from '../veri/esyalar.json';
import ilerleme from '../veri/ilerleme.json';
import sektorler from '../veri/sektorler.json';

/** Sıra: bir zorlukta bütün sektörler, sonra öteki zorluk. */
export const SEKTOR_BOLUMU = 10;
export const ZORLUK_BOLUMU = sektorler.length * SEKTOR_BOLUMU;
export const ZORLUK_SAYISI = ilerleme.zorluklar.length;
export const BOLUM_SAYISI = ZORLUK_SAYISI * ZORLUK_BOLUMU;

export type OdaTuru = 'normal' | 'ortaboss' | 'boss';

export interface Bolum {
  n: number;
  sektor: number;
  zorluk: number;
  bolum: number;
  tur: OdaTuru;
}

/** `n` sıfırdan başlayan genel bölüm numarasıdır. */
export function bolumBul(n: number): Bolum {
  const zorluk = Math.floor(n / ZORLUK_BOLUMU) + 1;
  const sektor = Math.floor((n % ZORLUK_BOLUMU) / SEKTOR_BOLUMU) + 1;
  const bolum = (n % SEKTOR_BOLUMU) + 1;
  return { n, sektor, zorluk, bolum, tur: bolum === 10 ? 'boss' : bolum === 5 ? 'ortaboss' : 'normal' };
}

export interface Ilerleme {
  enYuksek: number;
  yenilenBosslar: readonly number[];
}
/** Son bölümün ötesi olmadığı için onun geçildiği yenilen bosstan anlaşılır. */
export const bolumGecildi = ({ enYuksek, yenilenBosslar }: Ilerleme, n: number) => n < enYuksek || yenilenBosslar.includes(n);

/** `bas`tan başlayan `adet` bölümün kaçı geçildi? */
export const gecilenSayisi = (i: Ilerleme, bas: number, adet: number) =>
  Array.from({ length: adet }, (_, k) => bas + k).filter((n) => bolumGecildi(i, n)).length;

/** Sektörün bu zorluktaki ilk bölümü. */
export const sektorBasi = (zorluk: number, sektor: number) => (zorluk - 1) * ZORLUK_BOLUMU + (sektor - 1) * SEKTOR_BOLUMU;

export interface ZorlukDurumu {
  z: number; // 1-3
  acik: boolean;
  gecilen: number;
  bitti: boolean;
  secili: boolean;
}
/** Zorluk listesinin satırları. */
export const zorlukDurumlari = (i: Ilerleme, secili: number): ZorlukDurumu[] =>
  Array.from({ length: ZORLUK_SAYISI }, (_, k) => {
    const gecilen = gecilenSayisi(i, k * ZORLUK_BOLUMU, ZORLUK_BOLUMU);
    return { z: k + 1, acik: k * ZORLUK_BOLUMU <= i.enYuksek, gecilen, bitti: gecilen === ZORLUK_BOLUMU, secili: k + 1 === secili };
  });

/** Dar yerlerdeki yazı, örneğin `K1-7`: zorluğun harfi, sektör, bölüm. */
export function bolumYazisi(n: number, t: Cevir): string {
  const b = bolumBul(n);
  return `${t(`zorlukHarfi.${ilerleme.zorluklar[b.zorluk - 1]}` as Anahtar)}${b.sektor}-${b.bolum}`;
}
export const zorlukAdi = (zorluk: number, t: Cevir) => t(`zorluk.${ilerleme.zorluklar[zorluk - 1]}` as Anahtar);
/** Uzun yazı, örneğin `Kolay · Hurda 7`. */
export function bolumAdi(n: number, t: Cevir): string {
  const b = bolumBul(n);
  return `${zorlukAdi(b.zorluk, t)} · ${t(`seri.${esyaVerisi.seriler[b.sektor - 1]}` as Anahtar)} ${b.bolum}`;
}

/** Yenilen gemi geri gider ama bulunduğu sektörün 1. bölümünden geriye düşmez. */
export function yenilgiBolumu(n: number, geri: number): number {
  return Math.max(n - (n % SEKTOR_BOLUMU), n - geri);
}
