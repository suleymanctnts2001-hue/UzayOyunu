import { sayiYaz, type Anahtar } from '../../dil';
import { SEVIYELER, seviyeSerisi, ulasilanSeviyeler } from '../../mantik/esyaSeviyesi';
import type { Materyal } from '../../mantik/ekonomi';
import type { Esya } from '../../mantik/esya';
import { bedelEngeli, BIRLESTIRME_ADEDI, birlestirmeAdaylari, birlestirmeSansi, TARIFLER, uretimBedeli, uretimOranlari, type Tarif } from '../../mantik/uretim';
import veri from '../../veri/esyalar.json';
import type { PencereDurumu } from '../../pencere/kanallar';
import { el, materyalGorseli, resim } from './el';
import type { EsyaOrtak } from './isleme';

type UretimOrtak = EsyaOrtak & { goster(e: Esya): void; bildir(metin: string, kotu?: boolean): void };
export interface UretimArayuzu {
  /** null: ulaşılanlardan geminin takabileceği en yükseği. */
  seviye: number | null;
  /** Birleştirilecek nadirlik. */
  nadirlik: number;
  /** Oyuncunun elle değiştirdiği seçim. null: en değersizler kendiliğinden seçilir. */
  secilen: string[] | null;
  /** Şanslı birleştirme ikinci tıklamayla onaylanır. */
  onay: boolean;
}
export const yeniUretimArayuzu = (): UretimArayuzu => ({ seviye: null, nadirlik: 0, secilen: null, onay: false });
const seviyesi = (d: PencereDurumu, a: UretimArayuzu) => a.seviye ?? ulasilanSeviyeler(d.enYuksek).findLast((s) => s <= d.seviye) ?? 1;

/** Altın sürekli değiştiği için ekran yalnızca bir tarif alınır ya da alınamaz olunca yenilenir. */
export const uretilebilenler = (d: PencereDurumu, a: UretimArayuzu) =>
  TARIFLER.map((tarif) => bedelEngeli(uretimBedeli(tarif, seviyesi(d, a), d.hayatBonusu), d));

export function uretimPaneli(ortak: UretimOrtak, a: UretimArayuzu): HTMLElement {
  const { d, t, dil, gonder, ciz, yuzde } = ortak;
  const seviye = seviyesi(d, a);
  const ulasilan = ulasilanSeviyeler(d.enYuksek);
  const seri = t(`seri.${veri.seriler[seviyeSerisi(seviye) - 1]}` as Anahtar);
  const nadirlikAdi = (i: number) => el('b', { stil: `color:${veri.nadirlikler[i]!.renk}` }, t(`nadirlik.${veri.nadirlikler[i]!.ad}` as Anahtar));

  const seviyeler = SEVIYELER.map((s) => el('button', {
    className: `kutu${s === seviye ? ' secili' : ''}${s > d.seviye ? ' yuksek' : ''}`, disabled: !ulasilan.includes(s),
    title: `${t(`seri.${veri.seriler[seviyeSerisi(s) - 1]}` as Anahtar)}${s > d.seviye ? ` · ${t('kart.seviyede', { seviye: s })}` : ''}`,
    onclick: () => { a.seviye = s; a.secilen = null; a.onay = false; ciz(); },
  }, resim(materyalGorseli(`cevher${seviyeSerisi(s)}` as Materyal)), t('esya.seviye', { seviye: s })));

  const tarifKarti = (tarif: Tarif) => {
    const bedel = uretimBedeli(tarif, seviye, d.hayatBonusu);
    const engel = d.canta.length >= d.cantaYeri ? 'hata.cantaDolu' : bedelEngeli(bedel, d);
    const kalem = (gorsel: string, ad: Anahtar, gereken: number, olan: number) =>
      el('span', { className: olan >= gereken ? '' : 'eksi', title: t(ad) }, resim(gorsel), `${sayiYaz(olan, dil)} / ${sayiYaz(gereken, dil)}`);
    const uret = async () => {
      const sonuc = await gonder({ tur: 'uret', tarif, seviye });
      if (sonuc?.esya) ortak.goster(sonuc.esya);
    };
    return el('div', { className: `tarif kutu ${tarif}` },
      el('h3', {}, t(`uretim.${tarif}`)),
      el('div', { className: 'oranlar' }, ...uretimOranlari(tarif, d.hayatBonusu).flatMap((oran, i) => (oran === 0 ? [] : [
        el('div', {}, nadirlikAdi(i), el('i', {}, el('u', { stil: `width:${oran * 100}%;background:${veri.nadirlikler[i]!.renk}` })), el('span', {}, yuzde(oran)))]))),
      el('div', { className: 'bedel' },
        ...(Object.entries(bedel.materyal) as [Materyal, number][]).map(([ad, n]) => kalem(materyalGorseli(ad), `materyal.${ad}`, n, d.materyal[ad] ?? 0)),
        kalem('materyal/altin.png', 'materyal.altin', bedel.altin, d.altin)),
      el('button', { className: 'dugme ana kutu', disabled: engel !== null, onclick: () => void uret() }, t(engel ?? 'uretim.uret')));
  };

  return el('section', { className: 'uretim' },
    el('div', { className: 'useriler kutu' }, ...seviyeler),
    el('div', { className: 'usol' },
      el('div', { className: 'ubaslik' }, el('h2', {}, t('uretim.baslik')), el('p', {}, t('uretim.aciklama', { seri, seviye }))),
      el('div', { className: 'tarifler' }, ...TARIFLER.map(tarifKarti))),
    birlestirme(ortak, a, seviye, nadirlikAdi));
}

/** Aynı seviye ve nadirlikten 9 eşya, bir üst nadirlikten rastgele 1 eşya olur. */
function birlestirme(
  ortak: UretimOrtak, a: UretimArayuzu, seviye: number, nadirlikAdi: (i: number) => HTMLElement,
): HTMLElement {
  const { d, t, gonder, ciz } = ortak;
  const adaylar = birlestirmeAdaylari(d.canta, seviye, a.nadirlik);
  const kimlikler = new Set(adaylar.map((e) => e.id));
  /** En üst derece yalnızca gösterilir. Veriye yeni derece eklenince kendiliğinden birleştirilir olur. */
  const enUst = a.nadirlik === veri.nadirlikler.length - 1;
  const secilen = enUst ? [] : (a.secilen ?? adaylar.slice(0, BIRLESTIRME_ADEDI).map((e) => e.id)).filter((id) => kimlikler.has(id));
  const satilabilir = adaylar.filter((e) => e.satilabilir && secilen.includes(e.id)).length;
  const degistir = (id: string) => {
    if (!secilen.includes(id) && secilen.length >= BIRLESTIRME_ADEDI) secilen.shift(); // En eski seçim düşer
    a.secilen = secilen.includes(id) ? secilen.filter((x) => x !== id) : [...secilen, id];
    ciz();
  };
  const sans = birlestirmeSansi(a.nadirlik);
  const oran = ortak.yuzde(sans);
  const birlestir = async () => {
    if (sans < 1 && !a.onay) {
      a.onay = true;
      ciz();
      return;
    }
    a.onay = false;
    const sonuc = await gonder({ tur: 'birlestir', idler: secilen });
    if (!sonuc?.esya) return;
    a.secilen = null;
    const nadirlik = t(`nadirlik.${veri.nadirlikler[sonuc.esya.nadirlik]!.ad}` as Anahtar);
    const oldu = sonuc.esya.nadirlik > a.nadirlik;
    if (sans < 1) ortak.bildir(t(oldu ? 'birlestir.oldu' : 'birlestir.olmadi', { nadirlik }), !oldu);
    ortak.goster(sonuc.esya);
  };
  const hazir = secilen.length === BIRLESTIRME_ADEDI;
  return el('div', { className: 'birlestir kutu' },
    el('div', { className: 'ubaslik' }, el('h2', {}, t('birlestir.baslik')), el('p', {}, t('birlestir.aciklama', { adet: BIRLESTIRME_ADEDI, seviye }))),
    el('div', { className: 'bnadirlik' }, ...veri.nadirlikler.map((_, i) => {
      const adet = birlestirmeAdaylari(d.canta, seviye, i).length;
      const son = i === veri.nadirlikler.length - 1;
      return el('button', { className: `kutu${i === a.nadirlik ? ' secili' : ''}`, onclick: () => { a.nadirlik = i; a.secilen = null; a.onay = false; ciz(); } },
        nadirlikAdi(i), el('span', { className: !son && adet >= BIRLESTIRME_ADEDI ? 'arti' : '' }, son ? String(adet) : `${adet}/${BIRLESTIRME_ADEDI}`));
    })),
    adaylar.length === 0 ? el('p', { className: 'bbos' }, t('birlestir.bos'))
      : el('div', { className: 'bliste' }, ...adaylar.map((e) => el('button', {
          className: `hucre kutu ekutu${secilen.includes(e.id) ? ' alinan' : ''}`, stil: ortak.esyaStili(e), title: ortak.esyaAdi(e),
          ariaPressed: String(secilen.includes(e.id)), onclick: () => (enUst ? ortak.goster(e) : degistir(e.id)),
        }, ...ortak.esyaIci(e)))),
    enUst ? el('div', { className: 'balt' }, el('p', {}, nadirlikAdi(a.nadirlik), t('birlestir.enUst'))) : el('div', { className: 'balt' },
      el('p', { className: satilabilir ? 'buyari' : '' }, ...(satilabilir ? [t('birlestir.satilabilir', { adet: satilabilir })]
        : [nadirlikAdi(a.nadirlik), ' → ', nadirlikAdi(a.nadirlik + 1)]), sans < 1 && el('span', { className: 'bsans' }, t('birlestir.sans', { oran }))),
      el('button', { className: `dugme kutu ${a.onay ? 'uyari' : 'ana'}`, disabled: !hazir, onclick: () => void birlestir() },
        a.onay && hazir ? t('birlestir.onay', { oran }) : t('birlestir.dugme', { adet: secilen.length, hedef: BIRLESTIRME_ADEDI }))));
}
