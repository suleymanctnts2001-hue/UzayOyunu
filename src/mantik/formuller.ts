import dusmanVerisi from '../veri/dusmanlar.json';
import veri from '../veri/savas.json';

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

export const dusmanSaldiri = (n: number, tip: DusmanTipi, reset = 0) =>
  f.saldiriTaban * f.saldiriArtis ** n * resetCarpani(reset) * dusmanVerisi.tipler[tip].saldiri;

export const alinanHasar = (saldiri: number, savunma: number, n: number) => {
  const k = f.kTaban * f.kArtis ** n;
  return (saldiri * k) / (k + savunma);
};

export function seviyeOzellikleri(temel: Ozellikler, seviye: number): Ozellikler {
  const carpan = veri.seviyeArtisi ** (seviye - 1);
  return { ...temel, saldiri: temel.saldiri * carpan, can: temel.can * carpan, savunma: temel.savunma * carpan };
}
