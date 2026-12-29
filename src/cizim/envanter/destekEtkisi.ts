import { bozmaOrani, destekGucu, yagmaOrani, type Destek } from '../../mantik/destek';
import veri from '../../veri/destekler.json';
import type { PanelOrtak } from './yetenekler';

/** Desteğin şu anki etkisi, bir cümleyle. `kisa` olan karttaki iki satıra sığar. */
export function destekEtkisi({ d, t, yuzde }: Pick<PanelOrtak, 'd' | 't' | 'yuzde'>, x: Destek, kisa = false): string {
  const kat = destekGucu(x, d.destekSeviye, d.hayatBonusu);
  switch (x) {
    case 'sifaci': return t(kisa ? 'destek.sifaci.kisa' : 'destek.sifaci.etki', { sn: veri.sifaci.etki.aralik, oran: yuzde(veri.sifaci.etki.sifaOrani * kat) });
    case 'tank': return t(kisa ? 'destek.tank.kisa' : 'destek.tank.etki', { oran: yuzde(veri.tank.hedefPayi * kat) });
    case 'guclendirici': {
      const { aralik, saldiri, sure } = veri.guclendirici.etki;
      return t(kisa ? 'destek.guclendirici.kisa' : 'destek.guclendirici.etki', { sn: aralik, sure, oran: yuzde(saldiri * kat) });
    }
    case 'bozucu': return t(kisa ? 'destek.bozucu.kisa' : 'destek.bozucu.etki', { oran: yuzde(bozmaOrani(kat)) });
    case 'yagmaci': return t(kisa ? 'destek.yagmaci.kisa' : 'destek.yagmaci.etki', { oran: yuzde(yagmaOrani([x], d.destekSeviye, d.hayatBonusu)), saldiri: yuzde(veri.yagmaci.etki.saldiri) });
  }
}
