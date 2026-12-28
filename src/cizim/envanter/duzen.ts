import { sayiYaz, type Anahtar } from '../../dil';
import { DESTEK_EN_YUKSEK, destekBedeli, DESTEKLER, type Destek, type DestekSecimi } from '../../mantik/destek';
import { SINIFLAR, type Sinif } from '../../mantik/kayit';
import { agac, agacAktifleri, agacUstalari, yetenekYeri, type Yetenek } from '../../mantik/yetenek';
import destekVerisi from '../../veri/destekler.json';
import gelecek from '../../veri/gelecek.json';
import siniflar from '../../veri/siniflar.json';
import { destekEtkisi } from './destekEtkisi';
import { basiliTut, el, resim } from './el';
import type { PanelOrtak } from './yetenekler';
import { yetenekAciklamasi, yetenekAdi, yetenekIkonu } from '../yetenekYazisi';

/** Ana gemi ve destek seçimi ayrı bölümlerdedir. */
export interface DuzenArayuzu {
  bolum: 'ana' | 'destek';
  /** null: kayıtlı seçim gösteriliyor. */
  secim: Destek[] | null;
  /** DLC sınıfının tanıtımı açıksa hangisi. */
  incelenen: Sinif | null;
  /** Tanıtımda açıklaması okunan skil. */
  incelenenSkil: Yetenek | null;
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
    ...(a.bolum === 'ana' ? a.incelenen ? incele(o, a, a.incelenen) : anaGemiler(o, a) : destekGemileri(o, a)));
}

const dlcEtiketi = (t: DuzenOrtak['t']) => el('em', { className: 'dlc' }, t('duzen.dlc'));

function anaGemiler({ d, t, ciz, sinifaGec }: DuzenOrtak, a: DuzenArayuzu): HTMLElement[] {
  return [
    el('p', {}, t('duzen.gemiAciklama')),
    el('div', { className: 'siniflar' },
      ...SINIFLAR.filter((s) => siniflar[s].acik).map((s) => {
        const secilen = s === d.sinif;
        const { dlc } = siniflar[s];
        const incele = () => { a.incelenen = s; a.incelenenSkil = null; ciz(); };
        if (!d.oynanabilir.includes(s)) {
          return el('div', { className: 'sinif kilitli kutu' }, dlcEtiketi(t),
            resim(siniflar[s].gorselYan), el('b', {}, resim(siniflar[s].sembol), t(`sinif.${s}`)),
            el('span', { className: 'seviye' }, resim('yetenek_ekrani/kilit.png'), t('duzen.kilitli')), el('p', {}, t(`sinif.${s}.not`)),
            el('button', { className: 'dugme kutu', onclick: incele }, t('dugme.incele')));
        }
        return el('div', { className: `sinif kutu${secilen ? ' secili' : ''}` }, dlc && dlcEtiketi(t),
          resim(siniflar[s].gorselYan), el('b', {}, resim(siniflar[s].sembol), t(`sinif.${s}`)),
          el('span', { className: 'seviye' }, t('destek.seviye', { seviye: d.sinifSeviyeleri[s] })), el('p', {}, t(`sinif.${s}.not`)),
          el('button', { className: 'dugme kutu', disabled: secilen, ariaPressed: String(secilen), onclick: () => sinifaGec(s) }, t(secilen ? 'dugme.gemiSecili' : 'dugme.gemiSec')));
      }),
      ...[...SINIFLAR.filter((s) => !siniflar[s].acik), ...gelecek.siniflar].map((s) => el('div', { className: 'sinif yakinda kutu' }, dlcEtiketi(t),
        resim(`sembol/sinif_${s}.png`), el('b', {}, t(`sinif.${s}` as Anahtar)), el('span', {}, t('duzen.yakinda'))))),
  ];
}

/** Gemi, kısa tanıtım, özellikler ve skiller. Sahip olunmayan sınıf da incelenir. */
function incele({ d, t, dil, ciz, yuzde, sinifaGec }: DuzenOrtak, a: DuzenArayuzu, s: Sinif): HTMLElement[] {
  const { temel, gorselYan, sembol } = siniflar[s];
  const agaci = agac(s);
  const skil = (a.incelenenSkil ??= agaci.aktif[0]![0]!);
  const kutu = (id: Yetenek) => el('button', {
    className: `iskil${id === skil ? ' secili' : ''}`, title: t(`yetenek.${id}` as Anahtar), ariaPressed: String(id === skil),
    onclick: () => { a.incelenenSkil = id; ciz(); },
  }, resim(yetenekIkonu(s, id)));
  const ozellikler: [Anahtar, string][] = [
    ['ozellik.saldiri', String(temel.saldiri)], ['ozellik.can', String(temel.can)], ['ozellik.savunma', String(temel.savunma)],
    ['ozellik.saldiriHizi', temel.saldiriHizi.toLocaleString(dil)], ['ozellik.kritikSansi', yuzde(temel.kritikSansi)], ['ozellik.kritikHasari', yuzde(temel.kritikHasari)],
  ];
  const acilis = yetenekYeri(agaci, skil)!.seviye;
  const sahip = d.oynanabilir.includes(s);
  return [el('div', { className: 'incele kutu' },
    el('div', { className: 'igemi' }, resim(gorselYan), el('h3', {}, resim(sembol), t(`sinif.${s}`), siniflar[s].dlc && dlcEtiketi(t)),
      el('p', {}, t(`sinif.${s}.tanitim` as Anahtar)),
      el('dl', {}, ...ozellikler.map(([ad, x]) => el('div', {}, el('dt', {}, t(ad)), el('dd', {}, x))))),
    el('div', { className: 'iskiller' },
      el('h4', {}, t('duzen.aktifler')), el('div', { className: 'isira' }, ...agacAktifleri(agaci).map(kutu)),
      el('h4', {}, t('duzen.ustalar')), el('div', { className: 'isira' }, ...agacUstalari(agaci).map(kutu)),
      el('div', { className: 'iyazi' }, resim(yetenekIkonu(s, skil)), el('div', {},
        el('b', {}, yetenekAdi(t, s, skil)), el('span', {}, t('duzen.acilis', { n: acilis })), el('p', {}, yetenekAciklamasi(t, dil, s, skil, 1)))),
      el('div', { className: 'ialt' }, el('p', {}, sahip ? '' : t('duzen.dlcGerek')),
        el('button', { className: 'dugme kutu', onclick: () => { a.incelenen = null; ciz(); } }, t('dugme.geri')),
        sahip && el('button', { className: 'dugme ana kutu', disabled: s === d.sinif, onclick: () => sinifaGec(s) }, t(s === d.sinif ? 'dugme.gemiSecili' : 'dugme.gemiSec')))))];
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
      })),
  ];
}
