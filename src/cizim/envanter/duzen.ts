import { sayiYaz, type Anahtar } from '../../dil';
import { DESTEK_EN_YUKSEK, destekBedeli, DESTEKLER, type Destek, type DestekSecimi } from '../../mantik/destek';
import { SINIFLAR, type Sinif } from '../../mantik/kayit';
import destekVerisi from '../../veri/destekler.json';
import gelecek from '../../veri/gelecek.json';
import siniflar from '../../veri/siniflar.json';
import { destekEtkisi } from './destekEtkisi';
import { basiliTut, el, resim } from './el';
import type { PanelOrtak } from './yetenekler';

/** Ana gemi ve destek seçimi ayrı bölümlerdedir. */
export interface DuzenArayuzu {
  bolum: 'ana' | 'destek';
  /** null: kayıtlı seçim gösteriliyor. */
  secim: Destek[] | null;
}

export type DuzenOrtak = PanelOrtak & {
  sinifaGec(s: Sinif): void;
  duzenKaydet(s: DestekSecimi): void;
};

export function duzenPaneli(o: DuzenOrtak, a: DuzenArayuzu): HTMLElement {
  const { d, t, ciz } = o;
  const sekme = (bolum: DuzenArayuzu['bolum'], ikon: string, ad: Anahtar, alt: string) => el('button', {
    className: `dsekme kutu${a.bolum === bolum ? ' secili' : ''}`, ariaPressed: String(a.bolum === bolum), onclick: () => { a.bolum = bolum; ciz(); },
  }, resim(ikon), el('b', {}, t(ad)), el('span', {}, alt));
  return el('section', { className: 'duzen kutu' },
    el('div', { className: 'dsekmeler' },
      sekme('ana', siniflar[d.sinif].gorselYan, 'duzen.gemi', t(`sinif.${d.sinif}`)),
      sekme('destek', destekVerisi[d.destekler[0]].gorselYan, 'duzen.baslik', d.destekler.map((x) => t(`destek.${x}`)).join(' + '))),
    ...(a.bolum === 'ana' ? anaGemiler(o) : destekGemileri(o, a)));
}

function anaGemiler({ d, t, sinifaGec }: DuzenOrtak): HTMLElement[] {
  return [
    el('p', {}, t('duzen.gemiAciklama')),
    el('div', { className: 'siniflar' },
      ...SINIFLAR.map((s) => {
        const secilen = s === d.sinif;
        return el('div', { className: `sinif kutu${secilen ? ' secili' : ''}` },
          resim(siniflar[s].gorselYan), el('b', {}, resim(siniflar[s].sembol), t(`sinif.${s}`)),
          el('span', { className: 'seviye' }, t('destek.seviye', { seviye: d.sinifSeviyeleri[s] })), el('p', {}, t(`sinif.${s}.not`)),
          el('button', { className: 'dugme kutu', disabled: secilen, ariaPressed: String(secilen), onclick: () => sinifaGec(s) }, t(secilen ? 'dugme.gemiSecili' : 'dugme.gemiSec')));
      }),
      ...gelecek.siniflar.map((s) => el('div', { className: 'sinif yakinda kutu' },
        resim(`sembol/sinif_${s}.png`), el('b', {}, t(`sinif.${s}` as Anahtar)), el('span', {}, t('duzen.yakinda'))))),
  ];
}

function destekGemileri(o: DuzenOrtak, a: DuzenArayuzu): HTMLElement[] {
  const { d, t, dil, gonder, ciz, duzenKaydet } = o;
  const secim = a.secim ?? [...d.destekler];
  const degisti = secim.length === 2 && !secim.every((x) => d.destekler.includes(x));
  const degistir = (x: Destek) => {
    // Üçüncü gemi seçilince en eski seçim düşer.
    a.secim = secim.includes(x) ? secim.filter((y) => y !== x) : [...secim, x].slice(-2);
    ciz();
  };
  return [
    el('div', { className: 'dbaslik' }, el('p', {}, t('duzen.aciklama')),
      el('span', {}, t(degisti ? 'duzen.kaydedilmedi' : secim.length < 2 ? 'duzen.eksik' : 'duzen.guncel')),
      el('button', { className: 'dugme ana kutu', disabled: !degisti, onclick: () => duzenKaydet([secim[0]!, secim[1]!]) }, t('dugme.kaydet'))),
    el('div', { className: 'destekler' },
      ...DESTEKLER.map((x) => {
        const seviye = d.destekSeviye[x];
        const bedel = destekBedeli(seviye, d.hayatBonusu.destekMaliyeti);
        const secilen = secim.includes(x);
        const yeter = d.altin >= bedel.altin && (d.materyal.disli ?? 0) >= bedel.disli;
        return el('div', { className: `destek kutu${secilen ? ' secili' : ''}` },
          resim(destekVerisi[x].gorselYan), el('b', {}, t(`destek.${x}`)), el('span', { className: 'seviye' }, t('destek.seviye', { seviye })),
          el('p', {}, destekEtkisi(o, x)),
          el('button', { className: 'dugme kutu', ariaPressed: String(secilen), onclick: () => degistir(x) }, t(secilen ? 'duzen.secili' : 'dugme.destekSec')),
          el('button', {
            className: 'dugme gelistir kutu', disabled: !yeter || seviye >= DESTEK_EN_YUKSEK,
            title: t('dugme.basiliTut'), ...basiliTut(() => gonder({ tur: 'destekGelistir', destek: x })),
          }, ...(seviye >= DESTEK_EN_YUKSEK ? [t('dugme.enYuksek')] : [
            el('span', {}, t('dugme.destekGelistir')), el('span', {}, resim('materyal/altin.png'), sayiYaz(bedel.altin, dil), resim('materyal/disli.png'), sayiYaz(bedel.disli, dil))])));
      }),
      ...Array.from({ length: gelecek.destekSayisi }, () => el('div', { className: 'destek yakinda kutu' },
        resim('menu/kilit.png'), el('b', {}, t('duzen.yeniDestek')), el('span', {}, t('duzen.yakinda'))))),
  ];
}
