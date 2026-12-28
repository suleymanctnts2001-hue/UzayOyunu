import type { Anahtar } from '../dil';
import veri from '../veri/esyalar.json';
import type { Materyal, Materyaller } from './ekonomi';
import { bolumBul } from './bolum';
import type { Esya } from './esya';
import type { HayatBonusu } from './hayat';

export type Tarif = keyof typeof veri.uretim;
export const TARIFLER = Object.keys(veri.uretim) as Tarif[];

export interface Bedel {
  altin: number;
  materyal: Materyaller;
}

const indir = (x: number, oran: number) => Math.max(1, Math.round(x * (1 - oran)));

export function uretimBedeli(tarif: Tarif, sektor: number, b?: HayatBonusu): Bedel {
  const { altin, cevher, materyal } = veri.uretim[tarif];
  const oran = b?.uretimMaliyeti ?? 0;
  const hepsi = { [`cevher${sektor}`]: cevher, ...materyal } as Record<Materyal, number>;
  return {
    altin: indir(altin * veri.uretimAltinArtisi ** (sektor - 1), oran),
    materyal: Object.fromEntries(Object.entries(hepsi).map(([ad, n]) => [ad, indir(n, oran)])),
  };
}

/** Nadir ve üstü ihtimalleri `uretimSansi` kadar göreli artar, fark alt nadirliklerden düşer. */
export function uretimOranlari(tarif: Tarif, b?: HayatBonusu): number[] {
  const oranlar = veri.uretim[tarif].oranlar;
  const iyi = oranlar.slice(2).reduce((x, y) => x + y, 0);
  if (iyi >= 1) return oranlar;
  const kat = Math.min(1 / iyi, 1 + (b?.uretimSansi ?? 0));
  return oranlar.map((o, i) => (i >= 2 ? o * kat : (o * (1 - iyi * kat)) / (1 - iyi)));
}

/** Yalnızca ulaşılmış sektörün eşyası üretilir. */
export const sektorUretilir = (sektor: number, enYuksek: number) =>
  Number.isInteger(sektor) && sektor >= 1 && sektor <= bolumBul(enYuksek).sektor;

export function bedelEngeli({ altin, materyal }: Bedel, var_: { altin: number; materyal: Materyaller }): Anahtar | null {
  if (var_.altin < altin) return 'hata.altinYetmez';
  return (Object.entries(materyal) as [Materyal, number][]).some(([ad, n]) => (var_.materyal[ad] ?? 0) < n) ? 'hata.materyalYetmez' : null;
}

export const ekYuvaSayisi = (e: Esya) => veri.nadirlikler[e.nadirlik]!.ekYuva;
/** Kaç yuvası Yeniden İşle için sabitlenebilir? Epik 1, Efsanevi 2, Kadim 3, Kozmik 4. */
export const islemeHakki = (e: Esya) => veri.isleme.yuva[e.nadirlik]!;

export const islemeBedeli = (e: Esya, b?: HayatBonusu): Bedel => ({
  altin: indir(veri.isleme.altin * veri.uretimAltinArtisi ** (e.sektor - 1), b?.islemeMaliyeti ?? 0), materyal: { veriKarti: 1 },
});

/** Bu yuva yeniden işlenemiyorsa nedeni. Para durumuna bakmaz. */
export function islemeEngeli(e: Esya, yuva: number): Anahtar | null {
  if (!e.ekler?.[yuva]) return 'hata.islemOlmadi';
  if (islemeHakki(e) === 0) return 'hata.islemeNadirlik';
  const sabit = e.islemeYuvalari ?? [];
  return sabit.includes(yuva) || sabit.length < islemeHakki(e) ? null : 'hata.islemeSabit';
}

export const BIRLESTIRME_ADEDI = veri.birlestirmeAdedi;
/** Bu nadirlikten bir üste çıkma şansı. Efsanevi'ye kadar kesindir. */
export const birlestirmeSansi = (nadirlik: number) => veri.birlestirmeSansi[nadirlik] ?? 0;

/** Çantada birleştirilebilecek eşyalar. En değersizi (kart basılmamış, satılamaz) başta gelir. */
export function birlestirmeAdaylari(canta: readonly Esya[], sektor: number, nadirlik: number): Esya[] {
  const deger = (e: Esya) => (e.ekler?.length ?? 0) * 2 + Number(e.satilabilir);
  return canta.filter((e) => e.sektor === sektor && e.nadirlik === nadirlik && !e.bekleyenEk).sort((a, b) => deger(a) - deger(b));
}

/** Farklı 9 eşya, aynı seri ve nadirlik, en üst nadirlik değil. */
export const birlestirilir = (esyalar: readonly Esya[]) => {
  const ilk = esyalar[0];
  return !!ilk && new Set(esyalar).size === BIRLESTIRME_ADEDI && ilk.nadirlik < veri.nadirlikler.length - 1 &&
    esyalar.every((e) => e.sektor === ilk.sektor && e.nadirlik === ilk.nadirlik && !e.bekleyenEk);
};
