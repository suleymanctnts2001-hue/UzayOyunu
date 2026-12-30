import type { Ayarlar } from '../mantik/ayarlar';
import { SINIFLAR, type Sinif } from '../mantik/kayit';
import siniflar from '../veri/siniflar.json';

export interface Dlc {
  ozelDepo: boolean;
  siniflar: readonly Sinif[];
  /** Hurdacıya günde daha çok satış, daha az vergi. */
  pazar: boolean;
}
export const DLC_SINIFLARI = SINIFLAR.filter((s) => siniflar[s].dlc);

/** Oyundaki tek sahiplik denetimi. Steam gelince (13. adım) gerçek DLC denetimi buraya bağlanır. Arkadaş denemesinde hepsi açıktır. */
export function sahipOlunanlar(ayarlar: Ayarlar, arkadasDenemesi = false): Dlc {
  if (arkadasDenemesi) return { ozelDepo: true, siniflar: DLC_SINIFLARI, pazar: true };
  const sahip: Dlc = { ozelDepo: false, siniflar: [], pazar: false };
  // #gelistirici
  sahip.ozelDepo = ayarlar.ozelDepoDeneme;
  if (ayarlar.dlcSinifDeneme) sahip.siniflar = DLC_SINIFLARI;
  sahip.pazar = ayarlar.pazarDeneme;
  // #son
  return sahip;
}
