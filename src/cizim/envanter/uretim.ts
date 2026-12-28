import type { Anahtar } from '../../dil';
import { sayiYaz } from '../../dil';
import { bolumBul } from '../../mantik/bolum';
import type { Materyal } from '../../mantik/ekonomi';
import { YUVALAR, type Esya, type Yuva } from '../../mantik/esya';
import { bedelEngeli, sektorUretilir, TARIFLER, uretimBedeli, uretimOranlari, type Tarif } from '../../mantik/uretim';
import veri from '../../veri/esyalar.json';
import siniflar from '../../veri/siniflar.json';
import type { PencereDurumu } from '../../pencere/kanallar';
import { el, materyalGorseli, resim } from './el';
import type { EsyaOrtak } from './isleme';

export interface UretimArayuzu {
  yuva: Yuva;
  /** null: ulaşılan en ileri sektör. */
  sektor: number | null;
}
const sektoru = (d: PencereDurumu, a: UretimArayuzu) => a.sektor ?? bolumBul(d.enYuksek).sektor;

/** Altın sürekli değiştiği için ekran yalnızca bir tarif alınır ya da alınamaz olunca yenilenir. */
export const uretilebilenler = (d: PencereDurumu, a: UretimArayuzu) =>
  TARIFLER.map((tarif) => bedelEngeli(uretimBedeli(tarif, sektoru(d, a), d.hayatBonusu), d));

export function uretimPaneli(
  ortak: EsyaOrtak & { ozellikYazisi(e: Esya): string; goster(e: Esya): void }, a: UretimArayuzu,
): HTMLElement {
  const { d, t, dil, gonder, ciz, yuzde } = ortak;
  const sektor = sektoru(d, a);
  const ornek = (yuva: Yuva, nadirlik = 0): Esya => ({
    id: '', yuva, model: yuva === 'anaSilah' || yuva === 'yanSilah' ? siniflar[d.sinif][yuva] : veri.parcalar[yuva].model,
    sektor, nadirlik, set: null, satilabilir: false,
  });
  const uret = async (tarif: Tarif) => {
    const sonuc = await gonder({ tur: 'uret', tarif, yuva: a.yuva, sektor });
    if (sonuc?.esya) ortak.goster(sonuc.esya);
  };

  const sektorler = veri.seriler.map((seri, i) => el('button', {
    className: `kutu${i + 1 === sektor ? ' secili' : ''}`, disabled: !sektorUretilir(i + 1, d.enYuksek), onclick: () => { a.sektor = i + 1; ciz(); },
  }, resim(materyalGorseli(`cevher${i + 1}` as Materyal)), t(`seri.${seri}` as Anahtar)));
  const parcalar = YUVALAR.map((yuva) => el('button', {
    className: `uparca kutu${yuva === a.yuva ? ' secili' : ''}`, onclick: () => { a.yuva = yuva; ciz(); },
  }, ortak.esyaResmi(ornek(yuva)), el('span', {}, t(`yuva.${yuva}`))));

  const tarifKarti = (tarif: Tarif) => {
    const bedel = uretimBedeli(tarif, sektor, d.hayatBonusu);
    const engel = d.canta.length >= d.cantaYeri ? 'hata.cantaDolu' : bedelEngeli(bedel, d);
    const kalem = (gorsel: string, ad: Anahtar, gereken: number, olan: number) =>
      el('span', { className: olan >= gereken ? '' : 'eksi', title: t(ad) }, resim(gorsel), `${sayiYaz(olan, dil)} / ${sayiYaz(gereken, dil)}`);
    return el('div', { className: `tarif kutu ${tarif}` },
      el('h3', {}, t(`uretim.${tarif}`)),
      el('div', { className: 'oranlar' }, ...uretimOranlari(tarif, d.hayatBonusu).flatMap((oran, i) => {
        if (oran === 0) return [];
        const { ad, renk } = veri.nadirlikler[i]!;
        return [el('div', {}, el('b', { stil: `color:${renk}` }, t(`nadirlik.${ad}` as Anahtar)),
          el('i', {}, el('u', { stil: `width:${oran * 100}%;background:${renk}` })), el('span', {}, yuzde(oran)),
          el('em', {}, ortak.ozellikYazisi(ornek(a.yuva, i))))];
      })),
      el('div', { className: 'bedel' },
        ...(Object.entries(bedel.materyal) as [Materyal, number][]).map(([ad, n]) => kalem(materyalGorseli(ad), `materyal.${ad}`, n, d.materyal[ad] ?? 0)),
        kalem('materyal/altin.png', 'materyal.altin', bedel.altin, d.altin)),
      el('button', { className: 'dugme ana kutu', disabled: engel !== null, onclick: () => void uret(tarif) }, t(engel ?? 'uretim.uret')));
  };

  const secilen = ornek(a.yuva);
  return el('section', { className: 'uretim' },
    el('div', { className: 'usol kutu' },
      el('div', { className: 'useriler' }, ...sektorler), el('div', { className: 'uparcalar' }, ...parcalar)),
    el('div', { className: 'usag' },
      el('div', { className: 'ubaslik kutu' }, ortak.esyaResmi(secilen),
        el('div', {}, el('h2', {}, ortak.esyaAdi(secilen)),
          el('p', {}, t(a.yuva.endsWith('Silah') ? 'uretim.aciklamaSilah' : 'uretim.aciklama')))),
      el('div', { className: 'tarifler' }, ...TARIFLER.map(tarifKarti))));
}
