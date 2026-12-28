import { bozmaOrani, destekGucu, yagmaOrani, type Destek } from '../../mantik/destek';
import veri from '../../veri/destekler.json';
import type { PanelOrtak } from './yetenekler';

/** Desteğin şu anki etkisi, bir cümleyle. */
export function destekEtkisi({ d, t, yuzde }: Pick<PanelOrtak, 'd' | 't' | 'yuzde'>, x: Destek): string {
  const kat = destekGucu(x, d.destekSeviye, d.hayatBonusu);
  switch (x) {
    case 'sifaci': return t('destek.sifaci.etki', { sn: veri.sifaci.etki.aralik, oran: yuzde(veri.sifaci.etki.sifaOrani * kat) });
    case 'tank': return t('destek.tank.etki', { oran: yuzde(veri.tank.hedefPayi * kat) });
    case 'guclendirici': {
      const { aralik, saldiri, sure } = veri.guclendirici.etki;
      return t('destek.guclendirici.etki', { sn: aralik, sure, oran: yuzde(saldiri * kat) });
    }
    case 'bozucu': return t('destek.bozucu.etki', { oran: yuzde(bozmaOrani(kat)) });
    case 'yagmaci': return t('destek.yagmaci.etki', { oran: yuzde(yagmaOrani([x], d.destekSeviye, d.hayatBonusu)), saldiri: yuzde(veri.yagmaci.etki.saldiri) });
  }
}
