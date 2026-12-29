import { sayiYaz, type Anahtar } from '../../dil';
import {
  DAL_DUGUMLERI, DALLAR, doluMu, dugumBedeli, dugumBul, halkaPuani, HALKA_SAYISI, kosulEngeli, seviyesi, SONSUZ, ustaMi,
  type Dugum, type HayatBonusAdi, type HayatDurumu,
} from '../../mantik/hayat';
import veri from '../../veri/hayatAgaci.json';
import { basiliTut, el, elmaslar, resim } from './el';
import { HayatHaritasi, renkBul } from './hayatHaritasi';
import type { PanelOrtak } from './yetenekler';

export interface HayatArayuzu {
  secili: string;
  harita: HayatHaritasi | null; ipucu?: (d: Dugum) => string;
}

/** Yüzde olarak değil, düz sayı olarak yazılanlar. */
const DUZ_SAYI: ReadonlySet<HayatBonusAdi> = new Set([
  'cantaYeri', 'dayanma', 'kapaliSaat', 'destekBaslangic', 'normalStok', 'bossStok', 'otomatikKisalma', 'baslangicSeviyesi',
]);
/** "Hepsini ver" bir basışta en çok bu kadar seviye alır, Sonsuz Dal'ın sonu yoktur. */
const EN_COK_ADET = 10;

/** Taç alındıktan sonra aynı düğüm Sonsuz Dal olur. */
const alinacak = (h: HayatDurumu, secili: string) => (secili === 'tac' && seviyesi(h, 'tac') ? SONSUZ : secili);

/** Seçili düğüme şu anki öz ve altınla kaç seviye verilebilir? */
export function hayatAdedi(d: { hayat: HayatDurumu; altin: number; yasamOzu: number }, secili: string): number {
  const id = alinacak(d.hayat, secili);
  if (kosulEngeli(d.hayat, id)) return 0;
  const { oz, altin } = dugumBedeli(id);
  const kalan = id === SONSUZ ? EN_COK_ADET : dugumBul(id)!.enCok - seviyesi(d.hayat, id);
  return Math.min(kalan, Math.floor(d.yasamOzu / oz), altin > 0 ? Math.floor(d.altin / altin) : EN_COK_ADET);
}

const dalDugumleri = (dal: number) => DAL_DUGUMLERI.slice(dal * 5 * HALKA_SAYISI, (dal + 1) * 5 * HALKA_SAYISI);
const dalAdi = (dal: number) => `dal.${DALLAR[dal]!.ad}` as Anahtar;

export function hayatPaneli({ d, t, dil, gonder, ciz, yuzde }: PanelOrtak, a: HayatArayuzu): HTMLElement {
  const { hayat: h } = d;
  const bonusAdi = (dugum: Dugum) =>
    dugum.bonus === 'ustalik' ? `${t(dalAdi(dugum.dal))} · ${t('hayat.ustalik')}` : t(`hayat.${dugum.bonus ?? 'kok'}`);
  /** Düğümün adı, verdiği, seviyesi ve bedeli. */
  const dugumYazisi = (x: Dugum): string => {
    const kat = x.tur === 'kucuk' && ustaMi(h, x.dal) ? 1 + veri.ustalik : 1;
    const seviye = seviyesi(h, x.id);
    const deger = x.deger * kat;
    const yazi = x.bonus && DUZ_SAYI.has(x.bonus) ? (x.bonus === 'otomatikKisalma' ? deger / 60 : deger).toLocaleString(dil) : yuzde(deger);
    const { oz, altin } = dugumBedeli(x.id);
    const engel = doluMu(h, x) ? 'hayat.dolu' : kosulEngeli(h, x.id);
    return [
      bonusAdi(x),
      (x.bonus ? t(`hayat.${x.bonus}.aciklama`, { deger: yazi }) : t('hayat.kok.aciklama')) + (x.enCok > 1 ? ` (${t('hayat.herSeviye')})` : ''),
      ...(x.enCok > 1 ? [t('hayat.seviye', { simdi: seviye, enCok: x.enCok })] : []),
      ...(doluMu(h, x) ? [] : [`${t('hayat.bedeli')}: ${oz} ${t('hayat.oz')}${altin > 0 ? `, ${sayiYaz(altin, dil)} ${t('materyal.altin')}` : ''}`]),
      ...(engel ? [t(engel)] : []),
    ].join('\n');
  };
  a.harita ??= new HayatHaritasi((id) => {
    a.secili = id;
    ciz();
  }, bonusAdi, (dal) => t(dalAdi(dal)), (x) => a.ipucu!(x));
  a.ipucu = dugumYazisi;
  const harita = a.harita;
  harita.guncelle(h, a.secili);
  const dugum = dugumBul(a.secili)!;

  const dalaGit = (dal: number) => {
    harita.dalaGit(dal);
    // Dalda sıradaki alınabilir düğüm seçilir, hepsi doluysa sonuncusu.
    const kendi = dalDugumleri(dal);
    a.secili = (kendi.find((x) => !doluMu(h, x) && !kosulEngeli(h, x.id)) ?? kendi.find((x) => !doluMu(h, x)) ?? kendi.at(-1)!).id;
    ciz();
  };
  const dalDugmesi = (dal: number) => {
    const { ad, renk } = DALLAR[dal]!;
    const kendi = dalDugumleri(dal);
    const topla = (al: (x: Dugum) => number) => kendi.reduce((top, x) => top + al(x), 0);
    const oran = topla((x) => seviyesi(h, x.id)) / topla((x) => x.enCok);
    const secili = dugum.dal === dal;
    return el('button', { className: `hdal kutu${secili ? ' secili' : ''}`, stil: `--r:${renk};top:${56 + dal * 43}px`, ariaPressed: String(secili), onclick: () => dalaGit(dal) },
      resim(`hayat_agaci/${ad}.png`), el('b', {}, t(dalAdi(dal))), el('span', {}, `${kendi.filter((x) => doluMu(h, x)).length}/${kendi.length}`),
      el('i', {}, el('i', { stil: `width:${Math.max(4, oran * 113)}px` })));
  };

  const kart = (): HTMLElement => {
    const id = alinacak(h, a.secili);
    const sonsuz = id === SONSUZ;
    const bonus: HayatBonusAdi | null = sonsuz ? 'guc' : dugum.bonus;
    const seviye = seviyesi(h, id);
    const dolu = !sonsuz && doluMu(h, dugum);
    const engel = dolu ? null : kosulEngeli(h, id);
    const { oz, altin } = dugumBedeli(id);
    const kat = dugum.tur === 'kucuk' && ustaMi(h, dugum.dal) ? 1 + veri.ustalik : 1;
    const birim = (sonsuz ? veri.sonsuz.bonus.guc : dugum.deger) * kat;
    const degerYaz = (sv: number) => {
      const x = birim * sv;
      return DUZ_SAYI.has(bonus!) ? (bonus === 'otomatikKisalma' ? x / 60 : x).toLocaleString(dil) : yuzde(x);
    };
    const cokSeviye = sonsuz || dugum.enCok > 1;
    // Çok seviyelide "Saldırı +{deger}" cümlesi ad ve sayı olarak ikiye ayrılır.
    const [bas = '', son = null] = bonus ? t(`hayat.${bonus}.aciklama`, { deger: '\n' }).split('\n') : [t('hayat.kok.aciklama')];
    const isaret = /[+-]$/.exec(bas)?.[0] ?? '';
    const yer = dugum.tur === 'kok' ? t('hayat.merkez') : dugum.tur === 'tac' ? t('hayat.sonu')
      : t('hayat.halka', { dal: t(dalAdi(dugum.dal)), no: dugum.halka + 1 });
    const ikon = dugum.tur === 'kucuk' ? DALLAR[dugum.dal]!.kucuk[Number(id.at(-1))]!.ikon
      : `hayat_agaci/${dugum.dal < 0 ? dugum.id : DALLAR[dugum.dal]!.ad}.png`;
    const al = async (adet: number) => {
      const oldu = await gonder({ tur: 'dugumAl', id, adet });
      if (oldu) harita.parlat(id);
      return oldu;
    };
    const adet = hayatAdedi(d, a.secili);
    const bedel = (yol: string, ad: Anahtar, miktar: number, var_: number) =>
      el('span', { className: var_ >= miktar ? '' : 'eksi', title: t(ad) }, resim(yol), miktar < 100_000 ? miktar.toLocaleString(dil) : sayiYaz(miktar, dil));
    return el('aside', { className: `hkart kutu${cokSeviye ? '' : ' tek'}`, stil: `--r:${renkBul(dugum)};--dal:${renkBul(dugum)}` },
      el('div', { className: 'hsimge' }, el('div', {}), resim(ikon)),
      el('h2', {}, sonsuz ? t('hayat.guc') : bonusAdi(dugum)),
      el('p', { className: 'yer' }, yer),
      !sonsuz && cokSeviye && elmaslar(seviye, dugum.enCok, !engel, 'helmas'),
      cokSeviye && el('b', { className: 'hseviye' }, sonsuz ? t('hayat.sonsuzSeviye', { simdi: seviye }) : t('hayat.seviye', { simdi: seviye, enCok: dugum.enCok })),
      cokSeviye ? el('p', { className: 'hetki' }, bas.replace(/\s*[+-]$/, '') + (son ?? ''))
        : el('p', { className: 'hcumle' }, son === null ? bas : bas + degerYaz(1) + son),
      cokSeviye && el('div', { className: 'hdeger' }, el('b', {}, isaret + degerYaz(seviye)), !dolu && el('i', {}), !dolu && el('b', { className: 'arti' }, isaret + degerYaz(seviye + 1))),
      !dolu && dugum.tur === 'buyuk' && el('p', { className: 'hkucuk' }, t('hayat.kucukSayisi', { simdi: halkaPuani(h, dugum.dal, dugum.halka), gereken: veri.buyukIcinKucuk })),
      el('hr', {}),
      !dolu && el('div', { className: 'hbedel' }, el('small', {}, t('hayat.bedeli')),
        bedel('materyal/yasam_ozu.png', 'hayat.oz', oz, d.yasamOzu), altin > 0 && bedel('materyal/altin.png', 'materyal.altin', altin, d.altin)),
      el('button', { className: 'dugme ana kutu hgelistir', disabled: dolu || adet < 1, title: t(engel ?? (cokSeviye ? 'dugme.basiliTut' : 'hayat.ac')), ...basiliTut(() => al(1)) },
        t(dolu ? 'hayat.dolu' : cokSeviye && seviye > 0 ? 'hayat.gelistir' : 'hayat.ac').toLocaleUpperCase(dil)),
      engel ? el('p', { className: 'hengel' }, t(engel))
        : cokSeviye && !dolu && el('button', { className: 'dugme kutu hhepsi', disabled: adet < 1, onclick: () => void al(adet) }, t('dugme.hepsiniVer') + (adet ? ` (${adet})` : '')),
      el('p', { className: 'hnot' }, t('hayat.kalici')));
  };

  const dugme = (sinif: string, metin: string, islem: () => void) => el('button', { className: `kutu ${sinif}`, onclick: islem }, metin);
  return el('section', { className: 'hayat' },
    el('div', { className: 'hoz kutu' }, resim('materyal/yasam_ozu.png'), t('hayat.oz'), el('b', {}, d.yasamOzu.toLocaleString(dil))),
    ...DALLAR.map((_, i) => dalDugmesi(i)),
    el('div', { className: 'hkucukKutu kutu' }, harita.kucuk,
      dugme('merkez', t('hayat.merkeze'), () => harita.merkezeGit()), dugme('uzak', '−', () => harita.yakinlik(1 / 1.35)), dugme('yakin', '+', () => harita.yakinlik(1.35))),
    el('div', { className: 'hharitaKutu kutu' }, harita.tuval),
    kart());
}
