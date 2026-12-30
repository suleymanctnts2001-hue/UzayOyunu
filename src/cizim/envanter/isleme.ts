import type { Anahtar } from '../../dil';
import { sayiYaz } from '../../dil';
import { kartAdi } from '../../mantik/ekonomi';
import type { EkOzellik, Esya } from '../../mantik/esya';
import { bedelEngeli, ekYuvaSayisi, islemeBedeli, islemeEngeli, islemeHakki } from '../../mantik/uretim';
import veri from '../../veri/esyalar.json';
import { el, materyalGorseli, resim, type Cocuk } from './el';
import type { PanelOrtak } from './yetenekler';

/** Eşya gösteren panellerin ortak yardımcıları. */
export interface EsyaOrtak extends PanelOrtak {
  renk(e: Esya): string;
  esyaResmi(e: Esya): HTMLElement;
  /** Küçük kutunun içi: görsel, seviye ve damga. */
  esyaIci(e: Esya): Cocuk[];
  /** Kutunun nadirlik renkleri. */
  esyaStili(e: Esya): string;
  esyaAdi(e: Esya): string;
  /** Seviyesiz adı. */
  sadeAd(e: Esya): string;
}
export interface IslemeArayuzu {
  id: string | null;
  /** Satılamaz olacağı uyarısı gösteriliyor, onay bekleniyor. */
  onay: boolean;
}

export const ekYaz = ({ t, yuzde }: Pick<PanelOrtak, 't' | 'yuzde'>, { ad, deger }: EkOzellik) => `${t(`ek.${ad}`)} +${yuzde(deger)}`;

/** Veri Kartı basma ve Yeniden İşle penceresi. */
export function islemePenceresi(ortak: EsyaOrtak, e: Esya, a: IslemeArayuzu): HTMLElement {
  const { d, t, dil, gonder, ciz } = ortak;
  const kart = d.materyal[kartAdi(e.nadirlik)] ?? 0;
  const ekler = e.ekler ?? [];
  const bedel = islemeBedeli(e, d.hayatBonusu);
  const kapat = () => {
    a.id = null;
    a.onay = false;
    ciz();
  };
  const bas = async () => {
    if (e.satilabilir && !a.onay) {
      a.onay = true;
      ciz();
      return;
    }
    a.onay = false;
    await gonder({ tur: 'kartBas', id: e.id, onay: true });
  };
  const kartBedeli = () => [resim(materyalGorseli(kartAdi(e.nadirlik))), '1'];

  const satir = (_: unknown, i: number): HTMLElement => {
    const ek = ekler[i];
    if (!ek) {
      const sirada = i === ekler.length && !e.bekleyenEk;
      return el('div', { className: 'esatir kutu bos' }, el('span', {}, t('isleme.bosYuva')),
        sirada && el('button', { className: 'dugme ana kutu', disabled: kart < 1, onclick: () => void bas() }, t('isleme.kartBas'), ...kartBedeli()));
    }
    if (e.bekleyenEk?.yuva === i) {
      const sec = (yeni: boolean) => void gonder({ tur: 'islemeSec', id: e.id, yeni });
      return el('div', { className: 'esatir kutu secim' },
        el('button', { className: 'dugme kutu', onclick: () => sec(false) }, el('small', {}, t('isleme.eskisi')), ekYaz(ortak, ek)),
        el('button', { className: 'dugme ana kutu', onclick: () => sec(true) }, el('small', {}, t('isleme.yenisi')), ekYaz(ortak, e.bekleyenEk.ek)));
    }
    const engel = islemeEngeli(e, i);
    const sabit = !!e.islemeYuvalari?.includes(i);
    return el('div', { className: 'esatir kutu' }, el('b', {}, ekYaz(ortak, ek)), sabit && el('em', {}, t('isleme.sabit')),
      !engel && el('button', {
        className: 'dugme kutu', disabled: !!e.bekleyenEk || bedelEngeli(bedel, d) !== null,
        onclick: () => void gonder({ tur: 'yenidenIsle', id: e.id, yuva: i }),
      }, t('isleme.yeniden'), ...kartBedeli(), resim('materyal/altin.png'), sayiYaz(bedel.altin, dil)));
  };

  const hak = islemeHakki(e);
  const perde = el('div', { className: 'ipencere' },
    el('div', { className: 'ikutu kutu' },
      el('div', { className: 'iust' },
        el('div', { className: 'resim kutu', stil: `--c:${ortak.renk(e)}` }, ortak.esyaResmi(e)),
        el('div', {}, el('h3', {}, ortak.esyaAdi(e)),
          el('span', { stil: `color:${ortak.renk(e)}` }, t(`nadirlik.${veri.nadirlikler[e.nadirlik]!.ad}` as Anahtar))),
        el('span', { className: 'ikart' }, resim(materyalGorseli(kartAdi(e.nadirlik))), t('isleme.kartin', { kart: t(`materyal.${kartAdi(e.nadirlik)}`), adet: kart })),
        el('button', { className: 'kapat kutu', title: t('dugme.kapat'), ariaLabel: t('dugme.kapat'), onclick: kapat }, '✕')),
      ...Array.from({ length: ekYuvaSayisi(e) }, satir),
      a.onay
        ? el('div', { className: 'iuyari kutu', role: 'alert' },
            el('div', {}, resim('sembol/steam_damga.png'), el('p', {}, t('isleme.satilamazOnay'))),
            el('div', { className: 'dugmeler' },
              el('button', { className: 'dugme uyari kutu', onclick: () => void bas() }, t('isleme.onayla')),
              el('button', { className: 'dugme kutu', onclick: () => { a.onay = false; ciz(); } }, t('isleme.vazgec'))))
        : el('p', { className: 'inot' },
            e.satilabilir ? t('isleme.satilabilir') : hak > 0 ? t('isleme.hak', { adet: hak }) : t('isleme.hakYok'),
            ` ${t('isleme.kaynak')}`)));
  perde.onclick = (olay) => {
    if (olay.target === perde) kapat();
  };
  return perde;
}
