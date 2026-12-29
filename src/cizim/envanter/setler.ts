import type { Anahtar } from '../../dil';
import { ekipmanEtkisi, setEtkisi, setSayilari, SET_ESIKLERI, type SetEsigi } from '../../mantik/ekipman';
import { SETLER, type SetAdi } from '../../mantik/esya';
import type { SektorEtkisi } from '../../mantik/savas';
import { el, resim } from './el';
import type { PanelOrtak } from './yetenekler';

const setYazisi = ({ t, yuzde }: PanelOrtak, set: SetAdi, esik: SetEsigi) => {
  const [ad, x] = Object.entries(setEtkisi(set, esik))[0]!;
  return t(`setEtki.${ad}` as Anahtar, { deger: yuzde(x) });
};

/** Setin 3 basamağı, açılmış olanlar parlak. */
export const setListesi = (o: PanelOrtak, set: SetAdi): HTMLElement => {
  const sayi = setSayilari(o.d.kusanilan)[set] ?? 0;
  return el('div', { className: 'setListe kutu' }, el('b', {}, o.t('kart.set', { set: o.t(`set.${set}`) })),
    ...SET_ESIKLERI.map((esik) => el('p', { className: sayi >= esik ? 'arti' : '' }, `${esik}: ${setYazisi(o, set, esik)}`)));
};

const DIRENC_IKONU: Record<SektorEtkisi, string> = { yavaslama: 'yavaslama', zehir: 'zehir', yanma: 'yanma', zayiflama: 'kirik_kalkan' };

/** Kuşanılan setler ve seri dirençleri, geminin altında küçük rozetler. */
export function ekipmanRozetleri(o: PanelOrtak): HTMLElement {
  const sayilar = setSayilari(o.d.kusanilan);
  const { direnc } = ekipmanEtkisi(o.d.kusanilan);
  return el('div', { className: 'rozetler' },
    ...SETLER.filter((s) => sayilar[s]).map((s) => el('span', { className: `rozetli${sayilar[s]! >= 2 ? ' acik' : ''}` },
      resim(`sembol/set_${s}.png`), String(sayilar[s]), setListesi(o, s))),
    ...(Object.entries(direnc) as [SektorEtkisi, number][]).filter(([, x]) => x > 0).map(([ad, x]) =>
      el('span', { className: 'rozetli', title: `${o.t(`direnc.${ad}`)}\n${o.t('ipucu.direnc')}` }, resim(`durum/${DIRENC_IKONU[ad]}.png`), o.yuzde(x))));
}
