import sektorler from '../veri/sektorler.json';

export const ZORLUK_BOLUMU = 10;
export const SEKTOR_BOLUMU = 30;
/** Şu an oynanabilen bölüm sayısı, verisi yazılmış sektörlerden gelir. */
export const BOLUM_SAYISI = sektorler.length * SEKTOR_BOLUMU;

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
  const sektor = Math.floor(n / SEKTOR_BOLUMU) + 1;
  const zorluk = Math.floor((n % SEKTOR_BOLUMU) / ZORLUK_BOLUMU) + 1;
  const bolum = (n % ZORLUK_BOLUMU) + 1;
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

export function bolumYazisi(n: number): string {
  const b = bolumBul(n);
  return `${b.sektor}-${b.zorluk}-${b.bolum}`;
}

/** Yenilen gemi geri gider ama bulunduğu zorluğun 1. bölümünden geriye düşmez. */
export function yenilgiBolumu(n: number, geri: number): number {
  return Math.max(n - (n % ZORLUK_BOLUMU), n - geri);
}
