import type { Anahtar } from '../dil';
import veri from '../veri/esyalar.json';
import type { Materyal, Materyaller } from './ekonomi';
import type { Esya } from './esya';
import { seviyeKati, seviyeSerisi, ulasilanSeviyeler } from './esyaSeviyesi';
import type { HayatBonusu } from './hayat';

export type Tarif = keyof typeof veri.uretim;
export const TARIFLER = Object.keys(veri.uretim) as Tarif[];

export interface Bedel {
  altin: number;
  materyal: Materyaller;
}

const indir = (x: number, oran: number) => Math.max(1, Math.round(x * (1 - oran)));

/** Serinin cevheri gerekir, miktarı ve altın seviyeyle artar. */
export function uretimBedeli(tarif: Tarif, seviye: number, b?: HayatBonusu): Bedel {
  const { altin, cevher, materyal } = veri.uretim[tarif];
  const oran = b?.uretimMaliyeti ?? 0;
  const hepsi = { [`cevher${seviyeSerisi(seviye)}`]: cevher * (1 + (veri.uretimCevherArtisi * (seviye - 1)) / 94), ...materyal } as Record<Materyal, number>;
  return {
    altin: indir(altin * seviyeKati(seviye, veri.uretimAltinArtisi), oran),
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

/** Yalnızca ulaşılmış seviyenin eşyası üretilir. */
export const seviyeUretilir = (seviye: number, enYuksek: number) => ulasilanSeviyeler(enYuksek).includes(seviye);

export function bedelEngeli({ altin, materyal }: Bedel, var_: { altin: number; materyal: Materyaller }): Anahtar | null {
  if (var_.altin < altin) return 'hata.altinYetmez';
  return (Object.entries(materyal) as [Materyal, number][]).some(([ad, n]) => (var_.materyal[ad] ?? 0) < n) ? 'hata.materyalYetmez' : null;
}

export const ekYuvaSayisi = (e: Esya) => veri.nadirlikler[e.nadirlik]!.ekYuva;
/** Kaç yuvası Yeniden İşle için sabitlenebilir? Epik 1, Efsanevi 2, üstü 3. */
export const islemeHakki = (e: Esya) => veri.isleme.yuva[e.nadirlik]!;

export const islemeBedeli = (e: Esya, b?: HayatBonusu): Bedel => ({
  altin: indir(veri.isleme.altin * seviyeKati(e.seviye, veri.uretimAltinArtisi), b?.islemeMaliyeti ?? 0), materyal: { veriKarti: 1 },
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
export function birlestirmeAdaylari(canta: readonly Esya[], seviye: number, nadirlik: number): Esya[] {
  const deger = (e: Esya) => (e.ekler?.length ?? 0) * 2 + Number(e.satilabilir);
  return canta.filter((e) => e.seviye === seviye && e.nadirlik === nadirlik && !e.bekleyenEk && !e.zincir && !e.kilitli).sort((a, b) => deger(a) - deger(b));
}

/** Çantadaki eşyalarla şu an kaç birleştirme yapılabilir? */
export function birlestirmeSayisi(canta: readonly Esya[]): number {
  const adet = new Map<string, number>();
  for (const e of canta) {
    if (e.zincir || e.kilitli || e.bekleyenEk || e.nadirlik >= veri.nadirlikler.length - 1) continue;
    const ad = `${e.seviye}.${e.nadirlik}`;
    adet.set(ad, (adet.get(ad) ?? 0) + 1);
  }
  return [...adet.values()].reduce((t, n) => t + Math.floor(n / BIRLESTIRME_ADEDI), 0);
}

/** Farklı 9 eşya, aynı seviye ve nadirlik, en üst nadirlik değil. */
export const birlestirilir = (esyalar: readonly Esya[]) => {
  const ilk = esyalar[0];
  return !!ilk && new Set(esyalar).size === BIRLESTIRME_ADEDI && ilk.nadirlik < veri.nadirlikler.length - 1 &&
    esyalar.every((e) => e.seviye === ilk.seviye && e.nadirlik === ilk.nadirlik && !e.bekleyenEk && !e.zincir && !e.kilitli);
};
