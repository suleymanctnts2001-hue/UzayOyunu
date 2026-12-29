import { sayiYaz, type Anahtar } from '../../dil';
import { DESTEK_EN_YUKSEK, destekBedeli, DESTEKLER, type Destek, type DestekSecimi } from '../../mantik/destek';
import { SINIFLAR, type Sinif } from '../../mantik/kayit';
import { agac, agacAktifleri, agacUstalari, yetenekYeri, type Yetenek } from '../../mantik/yetenek';
import destekVerisi from '../../veri/destekler.json';
import savas from '../../veri/savas.json';
import siniflar from '../../veri/siniflar.json';
import { destekEtkisi } from './destekEtkisi';
import { basiliTut, el, resim } from './el';
import type { PanelOrtak } from './yetenekler';
import { yetenekAciklamasi, yetenekAdi, yetenekIkonu } from '../yetenekYazisi';

/** Ana gemi ve destek seçimi ayrı bölümlerdedir. */
export interface DuzenArayuzu {
  bolum: 'ana' | 'destek';
  /** Biri çıkarılıp yerine yenisi seçilmediyse boş yer null'dır. Tamamı null: kayıtlı seçim gösteriliyor. */
  secim: (Destek | null)[] | null;
  /** İki gemi seçiliyken seçilen üçüncü: hangisinin çıkacağı soruluyor. */
  giren: Destek | null;
  /** Tanıtımı açık olan sınıf. */
  incelenen: Sinif | null;
  /** Tanıtımda açıklaması okunan skil. */
  incelenenSkil: Yetenek | null;
}
export const yeniDuzenArayuzu = (): DuzenArayuzu => ({ bolum: 'ana', secim: null, giren: null, incelenen: null, incelenenSkil: null });

export type DuzenOrtak = PanelOrtak & {
  sinifaGec(s: Sinif): void;
  duzenKaydet(s: DestekSecimi): void;
  steamSayfasi(): void;
};

/** Kartların ışığı ve kenarı, sınıfın renginde. */
const SINIF_RENGI: Record<Sinif, string> = { avci: '#46aaff', muhafiz: '#5ac8ff', bombaci: '#ff963c', keskin: '#ff5454', hayalet: '#50e678', firtina: '#ffd246', tasiyici: '#46e1e1' };
const DESTEK_RENGI: Record<Destek, string> = { sifaci: '#54e082', tank: '#5aaaff', guclendirici: '#ffa046', bozucu: '#ba82ff', yagmaci: '#ffd45a' };

/** Düzen ekranı (`dokuman/ARAYUZ.md` 9). */
export function duzenPaneli(o: DuzenOrtak, a: DuzenArayuzu): HTMLElement {
  const { d, t, ciz } = o;
  const sekme = (bolum: DuzenArayuzu['bolum'], ikon: string, ad: Anahtar, alt: string) => el('button', {
    className: `dsekme kutu${a.bolum === bolum ? ' secili' : ''}`, ariaPressed: String(a.bolum === bolum), onclick: () => { a.bolum = bolum; a.incelenen = null; ciz(); },
  }, resim(ikon), el('b', {}, t(ad)), el('span', {}, alt));
  const secim = a.secim ?? d.destekler;
  return el('div', { className: 'duzen' },
    sekme('ana', siniflar[d.sinif].gorselYan, 'duzen.gemi', t(`sinif.${d.sinif}`)),
    sekme('destek', destekVerisi[d.destekler[0]].gorselYan, 'duzen.baslik', `${secim.filter((x) => x).length} / ${secim.length}`),
    ...(a.bolum === 'ana' ? a.incelenen ? incele(o, a, a.incelenen) : anaGemiler(o, a) : destekGemileri(o, a, secim)));
}

const dlcEtiketi = (t: DuzenOrtak['t']) => el('em', { className: 'dlc kutu' }, t('duzen.dlc'));

function anaGemiler({ d, t, ciz, sinifaGec, steamSayfasi }: DuzenOrtak, a: DuzenArayuzu): HTMLElement[] {
  const dlcler = SINIFLAR.filter((s) => siniflar[s].dlc);
  const eksik = dlcler.some((s) => !d.oynanabilir.includes(s));
  return [el('div', { className: 'dkartlar' },
    ...SINIFLAR.map((s) => {
      const secilen = s === d.sinif;
      const sahip = d.oynanabilir.includes(s);
      const incele = (skil: Yetenek | null) => { a.incelenen = s; a.incelenenSkil = skil; ciz(); };
      return el('section', { className: `sinif kutu${secilen ? ' secili' : ''}${sahip ? '' : ' kilitli'}`, stil: `--r:${SINIF_RENGI[s]}` },
        resim(siniflar[s].gorselYan, 'gemi'),
        sahip ? el('em', { className: 'seviye kutu' }, t('esya.seviye', { seviye: d.sinifSeviyeleri[s] })) : dlcEtiketi(t),
        el('b', {}, resim(siniflar[s].sembol), t(`sinif.${s}`)), el('p', {}, t(`sinif.${s}.not`)),
        el('div', { className: 'dskiller' }, ...siniflar[s].onemli.map((id) =>
          el('button', { className: 'kutu', title: t(`yetenek.${id}` as Anahtar), onclick: () => incele(id as Yetenek) }, resim(yetenekIkonu(s, id as Yetenek))))),
        sahip
          ? el('button', { className: `dugme kutu${secilen ? ' ana' : ''}`, ariaPressed: String(secilen), onclick: () => secilen || sinifaGec(s) }, t(secilen ? 'dugme.gemiSecili' : 'dugme.gemiSec'))
          : el('button', { className: 'dugme sade kutu', onclick: () => incele(null) }, t('dugme.incele')));
    }),
    ...(eksik ? [el('section', { className: 'sinif dlcKarti kutu' },
      el('div', { className: 'dlcGemileri' }, ...dlcler.map((s) => resim(siniflar[s].gorselYan))),
      el('b', {}, t('duzen.dlcBaslik', { n: dlcler.length })), el('p', {}, t('duzen.dlcNot')),
      el('button', { className: 'dugme ana kutu', onclick: steamSayfasi }, t('dugme.steamSayfasi')))] : []))];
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
      el('p', {}, t(`sinif.${s}.tanitim`)),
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

function destekGemileri(o: DuzenOrtak, a: DuzenArayuzu, secim: readonly (Destek | null)[]): HTMLElement[] {
  const { d, t, dil, gonder, ciz, duzenKaydet } = o;
  const uygula = (yeni: (Destek | null)[]) => {
    const [ilk, ikinci] = yeni;
    a.giren = null;
    a.secim = yeni;
    if (ilk && ikinci) {
      if (d.destekler[0] === ilk && d.destekler[1] === ikinci) a.secim = null; // Aynı seçime dönüldü
      else return duzenKaydet([ilk, ikinci]);
    }
    ciz();
  };
  const degistir = (eski: Destek | null, yeni: Destek | null) => uygula(secim.map((x) => (x === eski ? yeni : x)));
  const sec = (x: Destek) => {
    if (secim.includes(x)) degistir(x, null);
    else if (secim.includes(null)) degistir(null, x);
    else {
      a.giren = x;
      ciz();
    }
  };
  const eksik = secim.includes(null);
  return [el('div', { className: 'dkartlar destekler' }, ...DESTEKLER.map((x) => {
      const seviye = d.destekSeviye[x];
      const bedel = destekBedeli(seviye, d.hayatBonusu.destekMaliyeti);
      const yer = secim.indexOf(x);
      const altin = d.altin >= bedel.altin;
      const disli = (d.materyal.disli ?? 0) >= bedel.disli;
      return el('section', { className: `destek kutu${yer >= 0 ? ' secili' : ''}`, stil: `--r:${DESTEK_RENGI[x]}` },
        resim(destekVerisi[x].gorselYan, 'gemi'), yer >= 0 && el('em', { className: 'dno' }, String(yer + 1)),
        el('b', {}, t(`destek.${x}`)), el('span', { className: 'dseviye' }, t('destek.seviye', { seviye })),
        el('p', { title: destekEtkisi(o, x) }, destekEtkisi(o, x, true)),
        el('button', { className: `dugme kutu${yer >= 0 ? ' ana' : ''}`, ariaPressed: String(yer >= 0), onclick: () => sec(x) }, t(yer >= 0 ? 'dugme.destekCikar' : 'dugme.destekSec')),
        el('button', {
          className: 'gelistir kutu', disabled: !altin || !disli || seviye >= DESTEK_EN_YUKSEK,
          title: t('dugme.basiliTut'), ...basiliTut(() => gonder({ tur: 'destekGelistir', destek: x })),
        }, ...(seviye >= DESTEK_EN_YUKSEK ? [t('dugme.enYuksek')] : [
          el('b', {}, t('dugme.destekGelistir')),
          el('span', {}, resim('materyal/disli.png'), el('i', { className: disli ? '' : 'eksi' }, sayiYaz(bedel.disli, dil)),
            resim('materyal/altin.png'), el('i', { className: altin ? 'altin' : 'eksi' }, bedel.altin < 1e5 ? bedel.altin.toLocaleString(dil) : sayiYaz(bedel.altin, dil)))])));
    })),
    el('section', { className: 'dbilgi kutu' },
      ...secim.map((x) => (x ? resim(destekVerisi[x].gorselYan) : el('i', { className: 'dbos' }, '?'))),
      el('div', {}, el('b', {}, t(eksik ? 'duzen.eksik' : 'duzen.destekBilgi')), el('p', {}, t(eksik ? 'duzen.eksikNot' : 'duzen.aciklama', { sn: Math.round(savas.destekDonusu * (1 - d.hayatBonusu.destekCezasi)) })))),
    ...(a.giren ? [cikanSorusu(o, a, secim as Destek[], (cikan) => degistir(cikan, a.giren))] : []),
  ];
}

/** Üçüncü gemi seçilince hangisinin çıkacağı sorulur. */
function cikanSorusu({ t, ciz }: DuzenOrtak, a: DuzenArayuzu, secim: readonly Destek[], cikar: (x: Destek) => void): HTMLElement {
  const kapat = () => { a.giren = null; ciz(); };
  const perde = el('div', { className: 'operde' }, el('div', { className: 'okutu kutu' },
    el('h3', {}, t('duzen.hangisi')), el('p', {}, t('duzen.hangisiNot', { gemi: t(`destek.${a.giren!}`) })),
    el('div', { className: 'dcikan' }, ...secim.map((x) => el('button', { className: 'kutu', stil: `--r:${DESTEK_RENGI[x]}`, onclick: () => cikar(x) },
      resim(destekVerisi[x].gorselYan), el('b', {}, t('duzen.cikar', { gemi: t(`destek.${x}`) }))))),
    el('div', { className: 'oalt' }, el('button', { className: 'dugme kutu', onclick: kapat }, t('dugme.vazgec')))));
  perde.onclick = (olay) => { if (olay.target === perde) kapat(); };
  return perde;
}
