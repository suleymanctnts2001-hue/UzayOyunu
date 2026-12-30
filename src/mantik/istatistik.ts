import type { Esya } from './esya';
import type { Ozellikler } from './formuller';

/** Sıralamalara giden kalıcı sayılar. Terfide silinmez. */
export interface Toplamlar {
  /** Tek vuruşta en yüksek hasar. */
  hasar: number;
  /** Oyunun açık olduğu saniyeler. */
  sure: number;
  boss: number;
  dusman: number;
  altin: number;
  efsanevi: number;
  sandik: number;
  /** Geçilen bölüm, yinelenenler dahil. Sıralamadaki `bolum` en ileri bölümdür. */
  gecilen: number;
  birlestirme: number;
}
export type ToplamAdi = keyof Toplamlar;
export interface SinifRekoru {
  seviye: number;
  /** En ileri bölüm, 1-150. */
  bolum: number;
  hasar: number;
  guc: number;
  /** Boşluk Efendisi'ni en kısa yenme süresi (ms), yenilmediyse null. */
  hizliBoss: number | null;
}
export interface Istatistik {
  /** Sayaçların başladığı an (ms). Oynanan süre bundan beri geçen gerçek zamanı aşamaz. */
  baslangic: number;
  sinif: Partial<Record<string, SinifRekoru>>;
  tum: Toplamlar;
  /** `no`: haftanın pazartesisi, UTC gece yarısı (ms). */
  hafta: Toplamlar & { no: number };
  /** Test düğmesi kullanılmış kayıttan skor gitmez. */
  testli: boolean;
}

const bosToplam = (): Toplamlar => ({ hasar: 0, sure: 0, boss: 0, dusman: 0, altin: 0, efsanevi: 0, sandik: 0, gecilen: 0, birlestirme: 0 });
export const bosRekor = (): SinifRekoru => ({ seviye: 1, bolum: 1, hasar: 0, guc: 0, hizliBoss: null });

const GUN = 86_400_000;
/** İçinde bulunulan haftanın pazartesisi, UTC. 1 Ocak 1970 perşembedir. */
export const haftaBul = (simdi: number): number => Math.floor((simdi / GUN + 3) / 7) * 7 * GUN - 3 * GUN;

export const yeniIstatistik = (simdi: number): Istatistik => ({
  baslangic: simdi, sinif: {}, tum: bosToplam(), hafta: { ...bosToplam(), no: haftaBul(simdi) }, testli: false,
});

/** Geminin tek sayıyla gücü: saniyedeki hasar, can ve savunma. */
export const gemiGucu = (o: Ozellikler): number =>
  Math.round(o.saldiri * o.saldiriHizi * (1 + Math.min(1, o.kritikSansi) * (o.kritikHasari - 1)) * 10 + o.can + o.savunma * 5);

export const rekor = (i: Istatistik, sinif: string): SinifRekoru => (i.sinif[sinif] ??= bosRekor());

export function ekle(i: Istatistik, ad: Exclude<ToplamAdi, 'hasar'>, miktar: number): void {
  i.tum[ad] += miktar;
  i.hafta[ad] += miktar;
}
export function vurusIsle(i: Istatistik, sinif: string, hasar: number): void {
  const r = rekor(i, sinif);
  for (const x of [i.tum, i.hafta, r]) x.hasar = Math.max(x.hasar, hasar);
}
export function esyaGeldi(i: Istatistik, e: Pick<Esya, 'nadirlik'>): void {
  if (e.nadirlik >= 4) ekle(i, 'efsanevi', 1);
}
/** Yeni hafta başladıysa haftalık sayılar sıfırlanır. */
export function haftayiIsle(i: Istatistik, simdi: number): void {
  const no = haftaBul(simdi);
  if (no !== i.hafta.no) i.hafta = { ...bosToplam(), no };
}

const sayi = (x: unknown, enAz = 0) => (typeof x === 'number' && Number.isFinite(x) && x >= enAz ? x : enAz);
const toplamCoz = (x: unknown): Toplamlar =>
  Object.fromEntries(Object.keys(bosToplam()).map((ad) => [ad, sayi((x as Record<string, unknown> | undefined)?.[ad])])) as unknown as Toplamlar;
export function istatistikCoz(ham: unknown, simdi: number, siniflar: readonly string[]): Istatistik {
  const h = (ham ?? {}) as Partial<Istatistik>;
  const siniflari = Object.entries(h.sinif ?? {}).filter(([s, r]) => siniflar.includes(s) && r).map(([s, r]) => [s, {
    seviye: sayi(r!.seviye, 1), bolum: sayi(r!.bolum, 1), hasar: sayi(r!.hasar), guc: sayi(r!.guc),
    hizliBoss: typeof r!.hizliBoss === 'number' && r!.hizliBoss > 0 ? r!.hizliBoss : null,
  }]);
  return {
    baslangic: sayi(h.baslangic) || simdi, sinif: Object.fromEntries(siniflari), tum: toplamCoz(h.tum),
    hafta: { ...toplamCoz(h.hafta), no: sayi(h.hafta?.no) || haftaBul(simdi) }, testli: h.testli === true,
  };
}
