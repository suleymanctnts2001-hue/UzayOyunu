import type { Anahtar, Cevir } from '../dil';
import esyaVerisi from '../veri/esyalar.json';
import ilerleme from '../veri/ilerleme.json';
import galaksi2 from '../veri/galaksi2.json';
import sektorler from '../veri/sektorler.json';
import { galaksiKur, puanYeri, yerPuani, type Gecilenler, type Yer } from './galaksi2';

/** Sıra: bir zorlukta bütün sektörler, sonra öteki zorluk. */
export const SEKTOR_BOLUMU = 10;
export const ZORLUK_BOLUMU = sektorler.length * SEKTOR_BOLUMU;
export const ZORLUK_SAYISI = ilerleme.zorluklar.length;
/** 1. galaksinin bölümleri, 0'dan 149'a. 2. galaksi 150'den sürer, `Galaksi2` hesaplar. */
export const BOLUM_SAYISI = ZORLUK_SAYISI * ZORLUK_BOLUMU;
export const Galaksi2 = galaksiKur(galaksi2, BOLUM_SAYISI);

export type OdaTuru = 'normal' | 'ortaboss' | 'boss';

export interface Bolum {
  n: number;
  sektor: number;
  zorluk: number;
  bolum: number;
  tur: OdaTuru;
  /** 2. galaksideki yeri. O zaman sektör ve zorluk 1. galaksinin sonuncusudur, bölüm aşamanınkidir. */
  yer?: Yer;
}

/** `n` sıfırdan başlayan genel bölüm numarasıdır. */
export function bolumBul(n: number): Bolum {
  if (Galaksi2.var(n)) {
    const yer = Galaksi2.yer(n);
    return { n, sektor: sektorler.length, zorluk: ZORLUK_SAYISI, bolum: Math.min(yer.bolum, SEKTOR_BOLUMU), tur: 'normal', yer };
  }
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
/** 2. galaksi, Zor Boşluk Efendisi yenilince açılır. */
export const galaksi2Acik = (d: Pick<Ilerleme, 'yenilenBosslar'>) => galaksi2.acik && d.yenilenBosslar.includes(BOLUM_SAYISI - 1);
interface Yol extends Ilerleme {
  galaksi2: Gecilenler;
}
/** Oyuncunun ulaştığı en ileri bölüm, iki galakside. Ödüllerin ve tezgâhların seviyesi buna bakar. */
export const enIleriBolum = (d: Yol): number => (galaksi2Acik(d) ? Galaksi2.enIleri(d.galaksi2) : null) ?? d.enYuksek;
/** Bu bölüme gidilebilir mi? */
export const bolumAcik = (d: Yol, n: number): boolean =>
  Number.isInteger(n) && (Galaksi2.var(n) ? galaksi2Acik(d) && Galaksi2.acikMi(d.galaksi2, n) : n >= 0 && n <= d.enYuksek);
/** Kazanınca gidilecek bölüm. */
export const sonrakiBolum = (d: Yol, n: number): number =>
  Galaksi2.var(n) ? Galaksi2.sonraki(d.galaksi2, n)
    : n < BOLUM_SAYISI - 1 ? n + 1
      : galaksi2Acik(d) ? Galaksi2.enIleri(d.galaksi2) ?? n : n;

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
  if (b.yer) return `${t(`asamaHarfi.${b.yer.asama}` as Anahtar)}${galaksi2.gezegenler.findIndex((g) => g.ad === b.yer!.gezegen) + 1}-${b.yer.bolum}`;
  return `${t(`zorlukHarfi.${ilerleme.zorluklar[b.zorluk - 1]}` as Anahtar)}${b.sektor}-${b.bolum}`;
}
export const zorlukAdi = (zorluk: number, t: Cevir) => t(`zorluk.${ilerleme.zorluklar[zorluk - 1]}` as Anahtar);
/** 2. galaksideki yerin uzun yazısı, örneğin `Yüzey · Organix 7`. Gezegen savaşının numarası yoktur. */
const yerAdi = ({ gezegen, asama, bolum }: Yer, t: Cevir) =>
  bolum > galaksi2.asamaBolumu ? t('galaksi2.savas', { gezegen: t(`gezegen.${gezegen}` as Anahtar) }) : `${t(`asama.${asama}` as Anahtar)} · ${t(`gezegen.${gezegen}` as Anahtar)} ${bolum}`;
/** Sıralamaya giden bölüm puanı: 1. galakside 1-150, 2. galakside daha büyük. */
export const bolumPuani = (n: number): number => (Galaksi2.var(n) ? yerPuani(Galaksi2.yer(n)) : n + 1);
export const puanGecerli = (puan: number): boolean => Number.isInteger(puan) && ((puan >= 1 && puan <= BOLUM_SAYISI) || puanYeri(puan) !== null);
/** Puanın adı. Başka oyuncudan gelir, tanınmayan 1. galaksinin sonuna çekilir. */
export function puanAdi(puan: number, t: Cevir): string {
  const yer = puanYeri(puan);
  return yer ? yerAdi(yer, t) : bolumAdi(Math.max(0, Math.min(BOLUM_SAYISI, puan) - 1), t);
}

/** Uzun yazı, örneğin `Kolay · Hurda 7`. */
export function bolumAdi(n: number, t: Cevir): string {
  const b = bolumBul(n);
  if (b.yer) return yerAdi(b.yer, t);
  return `${zorlukAdi(b.zorluk, t)} · ${t(`seri.${esyaVerisi.seriler[b.sektor - 1]}` as Anahtar)} ${b.bolum}`;
}

/** Yenilen gemi geri gider ama bulunduğu sektörün 1. bölümünden geriye düşmez. */
export function yenilgiBolumu(n: number, geri: number): number {
  if (Galaksi2.var(n)) return Galaksi2.yenilgi(n, geri);
  return Math.max(n - (n % SEKTOR_BOLUMU), n - geri);
}
