import type { Anahtar } from '../dil';
import veri from '../veri/esyalar.json';
import { kartAdi, type Materyal, type Materyaller } from './ekonomi';
import { esyaGucu, type Esya, type Yuva } from './esya';
import { seviyeKati, SEVIYELER } from './esyaSeviyesi';
import type { HayatBonusu } from './hayat';

export interface Bedel {
  altin: number;
  materyal: Materyaller;
}

const indir = (x: number, oran: number) => Math.max(1, Math.round(x * (1 - oran)));

export function bedelEngeli({ altin, materyal }: Bedel, var_: { altin: number; materyal: Materyaller }): Anahtar | null {
  if (var_.altin < altin) return 'hata.altinYetmez';
  return (Object.entries(materyal) as [Materyal, number][]).some(([ad, n]) => (var_.materyal[ad] ?? 0) < n) ? 'hata.materyalYetmez' : null;
}

export const ekYuvaSayisi = (e: Esya) => veri.nadirlikler[e.nadirlik]!.ekYuva;
/** Kaç yuvası Yeniden İşle için sabitlenebilir? Epik 1, Efsanevi 2, üstü 3. */
export const islemeHakki = (e: Esya) => veri.isleme.yuva[e.nadirlik]!;

export const islemeBedeli = (e: Esya, b?: HayatBonusu): Bedel => ({
  altin: indir(veri.isleme.altin * seviyeKati(e.seviye, veri.uretimAltinArtisi), b?.islemeMaliyeti ?? 0), materyal: { [kartAdi(e.nadirlik)]: 1 },
});

/** Bu yuva yeniden işlenemiyorsa nedeni. Para durumuna bakmaz. */
export function islemeEngeli(e: Esya, yuva: number): Anahtar | null {
  if (!e.ekler?.[yuva]) return 'hata.islemOlmadi';
  if (islemeHakki(e) === 0) return 'hata.islemeNadirlik';
  const sabit = e.islemeYuvalari ?? [];
  return sabit.includes(yuva) || sabit.length < islemeHakki(e) ? null : 'hata.islemeSabit';
}

export const BIRLESTIRME_ADEDI = veri.birlestirmeAdedi;
const EN_UST = veri.nadirlikler.length - 1;
/** Bu nadirlikten bir üste çıkma şansı. Efsanevi'ye kadar kesindir. */
export const birlestirmeSansi = (nadirlik: number) => veri.birlestirmeSansi[nadirlik] ?? 0;

/** Birlikte konabilen seviyeler: 1-5, 10-15 ... 90-95, 100-105. Tek kalan sonuncu kendi başınadır: 110. */
export const SEVIYE_GRUPLARI: readonly (readonly [number, number])[] = Array.from({ length: Math.ceil(SEVIYELER.length / 2) }, (_, i) => [SEVIYELER[i * 2]!, SEVIYELER[i * 2 + 1] ?? SEVIYELER[i * 2]!]);
export const seviyeGrubu = (seviye: number) => Math.floor(SEVIYELER.indexOf(seviye) / 2);

const konabilir = (e: Esya) => !e.bekleyenEk && !e.zincir && !e.kilitli;

/** Çantada birleştirilebilecek eşyalar, en zayıfı başta. Kart basılmışlar ve etkinlikten gelenler sona kalır. */
export function birlestirmeAdaylari(canta: readonly Esya[], grup: number, nadirlik: number): Esya[] {
  const kartli = (e: Esya) => Number((e.ekler?.length ?? 0) > 0) + (e.bagli ? 2 : 0); // Satılamayan, çıkanı da satılamaz yapar
  return canta.filter((e) => e.nadirlik === nadirlik && konabilir(e) && seviyeGrubu(e.seviye) === grup)
    .sort((a, b) => kartli(a) - kartli(b) || esyaGucu(a) - esyaGucu(b));
}

/** Eksik yerleri dolduran kristaller. Dolmuyorsa ya da bu nadirlikte kristal kullanılamıyorsa null. */
export function kristalBedeli(nadirlik: number, adet: number): Materyaller | null {
  const { enCokYer, yerBasina, tur } = veri.birlestirmeKristali;
  const eksik = BIRLESTIRME_ADEDI - adet;
  if (eksik === 0) return {};
  const ad = tur[nadirlik] as Materyal | undefined;
  return ad && eksik > 0 && eksik <= enCokYer ? { [ad]: eksik * yerBasina } : null;
}

/** İki anlamlı basamak: 431.257 → 430.000 */
const yuvarla = (x: number) => {
  const birim = 10 ** Math.max(0, Math.floor(Math.log10(x)) - 1);
  return Math.round(x / birim) * birim;
};
/** Bu seviyedeki oyuncunun `saat` saatlik altın kazancı kadar fiyat. Parça seçme ve Hurdacı aynı tabanı kullanır. */
export const saatlikFiyat = (saat: number, sv: number): number => yuvarla(veri.parcaSecme.taban * veri.parcaSecme.artis ** sv * saat);
/** Parça seçmenin altını: çıkacak nadirliğe göre birkaç saatlik altın kazancı, gruptaki en yüksek seviyeden. Hangi parça olduğu değiştirmez. */
export function parcaUcreti(esyalar: readonly Pick<Esya, 'seviye' | 'nadirlik'>[], b?: HayatBonusu): number {
  const { saat, enCokIndirim } = veri.parcaSecme;
  const sv = Math.max(1, ...esyalar.map((e) => e.seviye));
  return saatlikFiyat((saat[esyalar[0]?.nadirlik ?? 0] ?? 0) * (1 - Math.min(enCokIndirim, b?.parcaSecme ?? 0)), sv);
}

/** Çıkacak seviyelerin olasılığı: konan eşyaların oranı, kristal katılmaz. */
export function seviyeOlasiliklari(esyalar: readonly Esya[]): { seviye: number; oran: number }[] {
  return [...new Set(esyalar.map((e) => e.seviye))].sort((a, b) => a - b)
    .map((seviye) => ({ seviye, oran: esyalar.filter((e) => e.seviye === seviye).length / esyalar.length }));
}

/** Bu eşyalar şu an birleştirilemiyorsa nedeni. */
export function birlestirmeEngeli(esyalar: readonly Esya[], parca: Yuva | null, var_: { altin: number; materyal: Materyaller }, b?: HayatBonusu): Anahtar | null {
  const ilk = esyalar[0];
  if (!ilk || ilk.nadirlik >= EN_UST || new Set(esyalar).size !== esyalar.length ||
    !esyalar.every((e) => e.nadirlik === ilk.nadirlik && konabilir(e) && seviyeGrubu(e.seviye) === seviyeGrubu(ilk.seviye))) return 'hata.birlestirilemez';
  const materyal = kristalBedeli(ilk.nadirlik, esyalar.length);
  if (!materyal) return 'hata.birlestirilemez';
  return bedelEngeli({ altin: parca ? parcaUcreti(esyalar, b) : 0, materyal }, var_);
}

/** Çantadaki eşyalarla, kristal harcamadan şu an kaç birleştirme yapılabilir? */
export function birlestirmeSayisi(canta: readonly Esya[]): number {
  const adet = new Map<string, number>();
  for (const e of canta) {
    if (!konabilir(e) || e.nadirlik >= EN_UST) continue;
    const ad = `${seviyeGrubu(e.seviye)}.${e.nadirlik}`;
    adet.set(ad, (adet.get(ad) ?? 0) + 1);
  }
  return [...adet.values()].reduce((t, n) => t + Math.floor(n / BIRLESTIRME_ADEDI), 0);
}
