import type { Ayarlar } from '../mantik/ayarlar';
import { SINIFLAR, type Sinif } from '../mantik/kayit';
import siniflar from '../veri/siniflar.json';

export interface Dlc {
  ozelDepo: boolean;
  siniflar: readonly Sinif[];
}
export const DLC_SINIFLARI = SINIFLAR.filter((s) => siniflar[s].dlc);

/** Oyundaki tek sahiplik denetimi. Steam gelince (13. adım) gerçek DLC denetimi buraya bağlanır. */
export function sahipOlunanlar(ayarlar: Ayarlar): Dlc {
  const sahip: Dlc = { ozelDepo: false, siniflar: [] };
  // #gelistirici
  sahip.ozelDepo = ayarlar.ozelDepoDeneme;
  if (ayarlar.dlcSinifDeneme) sahip.siniflar = DLC_SINIFLARI;
  // #son
  return sahip;
}
