import { sayiYaz, type Anahtar } from '../../dil';
import {
  bekleyenBonus, DAL_DUGUMLERI, DALLAR, doluMu, dugumBedeli, dugumBul, halkaPuani, HALKA_SAYISI, kosulEngeli, seviyesi, SONSUZ, ustaMi,
  type HayatBonusAdi, type HayatDurumu,
} from '../../mantik/hayat';
import veri from '../../veri/hayatAgaci.json';
import { el, resim } from './el';
import { HayatHaritasi } from './hayatHaritasi';
import type { PanelOrtak } from './yetenekler';

export interface HayatArayuzu {
  secili: string;
  harita: HayatHaritasi | null;
}

/** Yüzde olarak değil, düz sayı olarak yazılanlar. */
const DUZ_SAYI: ReadonlySet<HayatBonusAdi> = new Set([
  'cantaYeri', 'dayanma', 'kapaliSaat', 'destekBaslangic', 'normalStok', 'bossStok', 'otomatikKisalma', 'baslangicSeviyesi',
]);

/** Taç alındıktan sonra aynı düğüm Sonsuz Dal olur. */
const alinacak = (h: HayatDurumu, secili: string) => (secili === 'tac' && seviyesi(h, 'tac') ? SONSUZ : secili);

export function hayatAlinabilir(d: { hayat: HayatDurumu; altin: number; yasamOzu: number }, secili: string): boolean {
  const { oz, altin } = dugumBedeli(alinacak(d.hayat, secili));
  return d.yasamOzu >= oz && d.altin >= altin;
}

export function hayatPaneli({ d, t, dil, gonder, ciz, yuzde }: PanelOrtak, a: HayatArayuzu): HTMLElement {
  const { hayat: h } = d;
  const bonusAdi = (dugum: { id: string; bonus: HayatBonusAdi | null; dal: number }) =>
    dugum.bonus === 'ustalik' ? `${t(`dal.${DALLAR[dugum.dal]!.ad}` as Anahtar)} · ${t('hayat.ustalik')}` : t(`hayat.${dugum.bonus ?? 'kok'}`);
  a.harita ??= new HayatHaritasi((id) => {
    a.secili = id;
    ciz();
  }, bonusAdi, (dal) => t(`dal.${DALLAR[dal]!.ad}` as Anahtar));
  const harita = a.harita;
  harita.guncelle(h, a.secili);

  const satir = (sinif: string, renk: string, ikon: string, ad: string, dugumler: typeof DAL_DUGUMLERI, git: () => void) => {
    const dolu = dugumler.filter((x) => doluMu(h, x)).length;
    const oz = (al: (x: (typeof dugumler)[number]) => number) => dugumler.reduce((top, x) => top + x.oz * al(x), 0);
    const oran = oz((x) => seviyesi(h, x.id)) / oz((x) => x.enCok);
    return el('button', { className: `hdal kutu ${sinif}`, stil: `--c:${renk}`, onclick: git },
      resim(ikon), el('b', {}, ad), el('span', {}, `${dolu}/${dugumler.length}`),
      el('i', { stil: `background:linear-gradient(90deg, ${renk} ${oran * 100}%, #1b2f50 0)` }));
  };

  const kart = (): HTMLElement => {
    const id = alinacak(h, a.secili);
    const sonsuz = id === SONSUZ;
    const dugum = dugumBul(a.secili)!;
    const bonus: HayatBonusAdi | null = sonsuz ? 'guc' : dugum.bonus;
    const seviye = seviyesi(h, id);
    const dolu = !sonsuz && doluMu(h, dugum);
    const engel = kosulEngeli(h, id);
    const { oz, altin } = dugumBedeli(id);
    const kat = dugum.tur === 'kucuk' && ustaMi(h, dugum.dal) ? 1 + veri.ustalik : 1;
    const birim = (sonsuz ? veri.sonsuz.bonus.guc : dugum.deger) * kat;
    const aciklama = (sv: number) => {
      if (!bonus) return t('hayat.kok.aciklama');
      const x = birim * sv;
      const sayi = bonus === 'otomatikKisalma' ? x / 60 : x;
      return t(`hayat.${bonus}.aciklama`, { deger: DUZ_SAYI.has(bonus) ? sayi.toLocaleString(dil) : yuzde(sayi) });
    };
    const dalAdi = dugum.dal >= 0 ? t(`dal.${DALLAR[dugum.dal]!.ad}` as Anahtar) : '';
    const yer = dugum.tur === 'kok' ? t('hayat.merkez') : dugum.tur === 'tac' ? t('hayat.sonu')
      : t('hayat.halka', { dal: dalAdi, no: dugum.halka + 1 });
    const ikon = dugum.tur === 'kucuk' ? DALLAR[dugum.dal]!.kucuk[Number(id.at(-1))]!.ikon
      : `hayat_agaci/${dugum.dal < 0 ? dugum.id : DALLAR[dugum.dal]!.ad}.png`;
    const cokSeviye = sonsuz || dugum.enCok > 1;
    const al = async () => {
      if (await gonder({ tur: 'dugumAl', id })) harita.parlat(id);
    };
    const bedel = (yol: string, ad: Anahtar, miktar: number, var_: number) =>
      el('span', { className: var_ >= miktar ? '' : 'eksi', title: t(ad) }, resim(yol), sayiYaz(miktar, dil));
    return el('aside', { className: 'hkart kutu', stil: `--dal:${dugum.dal < 0 ? '#ffd98a' : DALLAR[dugum.dal]!.renk}` },
      el('div', { className: 'ust' }, el('div', { className: 'simge kutu' }, resim(ikon)),
        el('div', {}, el('h3', {}, sonsuz ? t('hayat.guc') : bonusAdi(dugum)), el('span', { className: 'yer' }, yer),
          el('b', {}, sonsuz ? t('hayat.sonsuzSeviye', { simdi: seviye }) : t('hayat.seviye', { simdi: seviye, enCok: dugum.enCok })))),
      cokSeviye && seviye > 0 && el('div', {}, el('h4', {}, t('hayat.simdi')), el('p', {}, aciklama(seviye))),
      cokSeviye && !dolu && el('div', {}, el('h4', {}, t('hayat.sonraki')), el('p', { className: 'arti' }, aciklama(seviye + 1))),
      !cokSeviye && el('p', {}, aciklama(1)),
      bonus && bekleyenBonus(bonus) && el('p', { className: 'bekleyen' }, t('hayat.bekleyen')),
      el('div', { className: 'alt' },
        !dolu && dugum.tur === 'buyuk' && el('p', { className: 'not' }, t('hayat.kucukSayisi', { simdi: halkaPuani(h, dugum.dal, dugum.halka), gereken: veri.buyukIcinKucuk })),
        !dolu && engel && el('p', { className: 'eksi' }, t(engel)),
        !dolu && el('div', { className: 'bedel' }, el('h4', {}, t('hayat.maliyet')),
          bedel('materyal/yasam_ozu.png', 'hayat.oz', oz, d.yasamOzu), altin > 0 && bedel('materyal/altin.png', 'materyal.altin', altin, d.altin)),
        el('button', { className: 'dugme ana kutu', disabled: dolu || !!engel || !hayatAlinabilir(d, a.secili), onclick: () => void al() },
          t(dolu ? 'hayat.dolu' : cokSeviye && seviye > 0 ? 'hayat.gelistir' : 'hayat.ac')),
        el('p', { className: 'not' }, t('hayat.kalici'))));
  };

  return el('section', { className: 'hayat' }, harita.tuval,
    el('div', { className: 'hoz kutu', title: t('hayat.oz') }, resim('materyal/yasam_ozu.png'), d.yasamOzu.toLocaleString(dil)),
    el('nav', { className: 'hdallar' },
      ...DALLAR.map((dal, i) => satir('', dal.renk, `hayat_agaci/${dal.ad}.png`, t(`dal.${dal.ad}` as Anahtar),
        DAL_DUGUMLERI.slice(i * 5 * HALKA_SAYISI, (i + 1) * 5 * HALKA_SAYISI), () => harita.dalaGit(i))),
      satir('tumu', '#38b6ff', 'hayat_agaci/kok.png', t('hayat.tumu'), DAL_DUGUMLERI, () => harita.tumunuGoster()),
      el('div', { className: 'hkucukKutu kutu' }, harita.kucuk)),
    kart());
}
