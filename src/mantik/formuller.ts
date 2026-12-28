import dusmanVerisi from '../veri/dusmanlar.json';
import veri from '../veri/savas.json';
import { SEKTOR_BOLUMU } from './bolum';

export interface Ozellikler {
  saldiri: number;
  can: number;
  savunma: number;
  /** Saniyedeki atış sayısı. */
  saldiriHizi: number;
  kritikSansi: number;
  /** 1.5 = %150 */
  kritikHasari: number;
  /** Saniyede yenilenen can. */
  canYenileme: number;
  bossHasari: number;
  kacinma: number;
  yetenekHasari: number;
  beklemeAzaltma: number;
}
export type DusmanTipi = keyof typeof dusmanVerisi.tipler;

const f = veri.formul;
const resetCarpani = (reset: number) => 1 + f.resetArtisi * reset;

export const dusmanCan = (n: number, tip: DusmanTipi, reset = 0) =>
  f.canTaban * f.canArtis ** n * resetCarpani(reset) * dusmanVerisi.tipler[tip].can;

/** Saldırı her sektörde kendi oranıyla büyür: önceki sektörlerin 30'ar bölümü üst üste biner. */
const saldiriCarpani = (n: number) =>
  f.saldiriArtis.reduce((t, artis, i) => t * artis ** Math.max(0, Math.min(SEKTOR_BOLUMU, n - i * SEKTOR_BOLUMU)), 1);

export const dusmanSaldiri = (n: number, tip: DusmanTipi, reset = 0) =>
  f.saldiriTaban * saldiriCarpani(n) * resetCarpani(reset) * dusmanVerisi.tipler[tip].saldiri;

export const alinanHasar = (saldiri: number, savunma: number, n: number) => {
  const k = f.kTaban * f.kArtis ** n;
  return (saldiri * k) / (k + savunma);
};

export function seviyeOzellikleri(temel: Ozellikler, seviye: number): Ozellikler {
  const carpan = veri.seviyeArtisi ** (seviye - 1);
  return { ...temel, saldiri: temel.saldiri * carpan, can: temel.can * carpan, savunma: temel.savunma * carpan };
}

/** Eşya ve yeteneklerden gelen toplam ekler. `...Orani` olanlar yüzdedir. */
export type Bonus = Partial<
  Record<
    | 'saldiri' | 'can' | 'savunma' | 'canYenileme' | 'kritikHasari' | 'yetenekHasari' | 'saldiriOrani' | 'beklemeAzaltma'
    | 'kritikSansi' | 'hizOrani' | 'canOrani' | 'savunmaOrani' | 'canYenilemeOrani' | 'bossHasari' | 'kacinma',
    number
  >
>;

export function bonuslariTopla(...liste: Bonus[]): Bonus {
  const t: Bonus = {};
  for (const b of liste) for (const [ad, d] of Object.entries(b) as [keyof Bonus, number][]) t[ad] = (t[ad] ?? 0) + d;
  return t;
}

/** Taç bütün özellikleri, Sonsuz Dal saldırı, can ve savunmayı çarpar. */
export function hepsiniArtir(o: Ozellikler, tumu: number, guc: number): Ozellikler {
  const s = Object.fromEntries(Object.entries(o).map(([ad, x]) => [ad, x * (1 + tumu)])) as unknown as Ozellikler;
  return { ...s, saldiri: s.saldiri * (1 + guc), can: s.can * (1 + guc), savunma: s.savunma * (1 + guc) };
}

export function bonuslariUygula(temel: Ozellikler, b: Bonus): Ozellikler {
  return {
    saldiri: (temel.saldiri + (b.saldiri ?? 0)) * (1 + (b.saldiriOrani ?? 0)),
    can: (temel.can + (b.can ?? 0)) * (1 + (b.canOrani ?? 0)),
    savunma: (temel.savunma + (b.savunma ?? 0)) * (1 + (b.savunmaOrani ?? 0)),
    canYenileme: (temel.canYenileme + (b.canYenileme ?? 0)) * (1 + (b.canYenilemeOrani ?? 0)),
    saldiriHizi: temel.saldiriHizi * (1 + (b.hizOrani ?? 0)),
    kritikSansi: temel.kritikSansi + (b.kritikSansi ?? 0),
    kritikHasari: temel.kritikHasari + (b.kritikHasari ?? 0),
    yetenekHasari: temel.yetenekHasari + (b.yetenekHasari ?? 0),
    beklemeAzaltma: temel.beklemeAzaltma + (b.beklemeAzaltma ?? 0),
    bossHasari: temel.bossHasari + (b.bossHasari ?? 0),
    kacinma: temel.kacinma + (b.kacinma ?? 0),
  };
}
