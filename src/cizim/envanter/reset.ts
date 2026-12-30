import { sayiYaz } from '../../dil';
import { BOLUM_SAYISI, bolumAdi } from '../../mantik/bolum';
import type { Esya } from '../../mantik/esya';
import { esyaAltini } from '../../mantik/reset';
import savasVerisi from '../../veri/savas.json';
import { el, resim } from './el';
import type { EsyaOrtak } from './isleme';
import { RUTBELER, rutbeBul } from '../../mantik/rutbe';
import { rutbeAdi, rutbeGorseli } from '../rutbe';

export interface TerfiArayuzu {
  /** Onay penceresi açık mı? */
  onay: boolean;
}
export interface TerfiIslemleri {
  bitti(altin: number, oz: number): void;
  /** Eşyaları seçili getirerek ilgili ekranı açar. */
  steameCek(esyalar: Esya[]): void;
  depoyaKoy(esyalar: Esya[]): void;
}

/** Onay kutusu ekran yeniden çizilse de aynı kalır, yazılan silinmez. */
const kutu = el('input', { type: 'text', maxLength: 20, autocomplete: 'off', spellcheck: false });
export const resetOnayiniTemizle = () => (kutu.value = '');

/** Büyük küçük harf ve i/ı ayrımı yapmaz, klavyesi farklı olan da yazabilsin. */
const sade = (s: string) => s.trim().replace(/[İIıi]/g, 'I').toUpperCase();
/** Tek sırada açıklamayla birlikte sığan değerli eşya. */
const TEK_SIRA = 3;

/** Terfi ekranı (`dokuman/ARAYUZ.md` 11). */
export function terfiPaneli(o: EsyaOrtak, a: TerfiArayuzu, islem: TerfiIslemleri): HTMLElement {
  const { d, t, dil, ciz, yuzde } = o;
  const r = d.reset;
  const simdiki = rutbeBul(r.sayi).sira;
  const sonraki = rutbeBul(r.sayi + 1).sira;
  const artis = `+${yuzde(savasVerisi.formul.resetArtisi)}`;
  const rutbe = (sayi: number, baslik: 'reset.simdiki' | 'reset.sonraki', sinif: string) =>
    el('div', { className: `trutbe ${sinif}` }, resim(rutbeGorseli(sayi)), el('b', {}, rutbeAdi(sayi, t)), el('span', {}, t(baslik)));
  const kazanc = (sinif: string, ikon: string, deger: string, ad: string) =>
    el('div', { className: `tkazanc kutu ${sinif}` }, resim(ikon), el('b', {}, deger), el('span', {}, ad));
  const satir = (ikon: string, ad: string, deger: string, title = '') => el('li', { title }, resim(ikon), el('span', {}, ad), el('b', {}, deger));
  const sv = (n: number) => t('esya.seviye', { seviye: n });
  const yazili = (n: number) => (n < 1e7 ? n.toLocaleString(dil) : sayiYaz(n, dil));

  const esyaSayisi = r.canta.adet + r.kusanilan.adet;
  const dokum = t('reset.altinDokum', { canta: sayiYaz(r.canta.altin, dil), takili: sayiYaz(r.kusanilan.altin, dil), sandik: sayiYaz(r.sandik.altin, dil) });
  const depoda = d.ozelDepo.esyalar.filter((e) => e).length;
  const { degerli } = r;
  const gecilen = r.acik ? BOLUM_SAYISI : d.enYuksek;
  return el('div', { className: `terfiEkrani${r.acik ? ' hazir' : ''}` },
    el('section', { className: 'tust kutu' },
      rutbe(r.sayi, 'reset.simdiki', 'simdi'), el('div', { className: 'toklar' }, el('i'), el('i'), el('i')), rutbe(r.sayi + 1, 'reset.sonraki', 'yeni'),
      kazanc('oz', 'materyal/yasam_ozu.png', `+${yazili(r.oz)}`, t('hayat.oz')),
      kazanc('altin', 'materyal/altin.png', artis, t('reset.kazanc')),
      kazanc('dusman', 'sembol/set_nova.png', artis, t('reset.dusmanGucu')),
      el('p', {}, t('reset.aciklama'))),
    el('div', { className: 'tyol', ariaLabel: t('reset.merdiven') }, ...RUTBELER.map((x, i) =>
      el('span', { className: i === simdiki && simdiki !== sonraki ? 'simdi' : i === sonraki ? 'yeni' : i < simdiki ? 'gecti' : '', title: t(`rutbe.${x}`) }, resim(rutbeGorseli(i))))),
    el('section', { className: 'tkutu kutu silinir' }, el('h3', {}, t('reset.sifirlanir')), el('ul', {},
      satir('menu/harita.png', t('reset.bolum'), bolumAdi(0, t)),
      satir('menu/yetenek.png', t('reset.seviye'), sv(r.baslangicSeviyesi)),
      satir('menu/destek.png', t('reset.destek'), sv(r.destekSeviyesi)),
      satir('materyal/disli.png', t('reset.materyal'), '0'),
      satir('menu/envanter.png', t('reset.esyaSandik', { esya: esyaSayisi, sandik: r.sandik.adet }), t('reset.altinaDoner'), dokum))),
    el('section', { className: 'tkutu kutu kalir' }, el('h3', {}, t('reset.kalir')), el('ul', {},
      satir('menu/hayat_agaci.png', t('sekme.hayat'), t('reset.aynen')),
      satir('materyal/yasam_ozu.png', t('hayat.oz'), `${yazili(d.yasamOzu)} + ${yazili(r.oz)}`),
      satir('materyal/altin.png', t('materyal.altin'), `${yazili(Math.floor(d.altin))} + ${yazili(r.altin)}`, dokum),
      satir('menu/gemi.png', t('reset.siniflar'), t('reset.aynen')),
      satir('menu/depo.png', t('ozelDepo.ad'), `${depoda} / ${d.ozelDepo.esyalar.length}`))),
    el('section', { className: `tkutu kutu kurtar${degerli.length > TEK_SIRA ? ' cok' : ''}` },
      el('h3', {}, t('reset.kurtar'), el('span', {}, t('reset.degerli', { adet: degerli.length }))),
      degerli.length > 0 && el('div', { className: 'tesyalar' }, ...degerli.map((e) =>
        el('span', { className: 'hucre kutu ekutu', stil: o.esyaStili(e), title: `${o.esyaAdi(e)} · ${sayiYaz(esyaAltini(e), dil)} ${t('materyal.altin')}` }, ...o.esyaIci(e)))),
      degerli.length <= TEK_SIRA && el('p', {}, t(degerli.length ? 'reset.kurtarNot' : 'reset.degerliYok')),
      el('div', { className: 'tdugmeler' },
        el('button', { className: 'dugme kutu', disabled: degerli.length === 0, title: t('reset.kurtarNot'), onclick: () => islem.steameCek(degerli) }, resim('sembol/steam_damga.png'), t('sekme.steam')),
        el('button', { className: 'dugme kutu', disabled: degerli.length === 0, onclick: () => islem.depoyaKoy(degerli) }, resim('menu/depo.png'), t('reset.depoyaKoy')))),
    el('section', { className: 'talt kutu' }, ...(r.acik ? [
      el('b', {}, t('reset.acikBaslik')), el('p', {}, t('reset.acikNot')),
      el('button', { className: 'dugme ana kutu', onclick: () => { a.onay = true; ciz(); kutu.focus(); } }, t('reset.basla').toLocaleUpperCase(dil)),
    ] : [
      el('b', {}, t('reset.kilitli')), el('div', { className: 'tilerleme' }, el('i', { stil: `width:${(gecilen / BOLUM_SAYISI) * 100}%` })),
      el('span', {}, t('reset.ilerleme', { n: gecilen, toplam: BOLUM_SAYISI })),
      el('button', { className: 'dugme kutu', disabled: true }, resim('menu/kilit.png'), t('reset.basla')),
    ])),
    a.onay && r.acik && onayPenceresi(o, a, islem));
}

/** Yanlışlıkla terfi edilmesin: kelime yazılmadan düğme açılmaz. */
function onayPenceresi({ d, t, dil, ciz, gonder }: EsyaOrtak, a: TerfiArayuzu, islem: TerfiIslemleri): HTMLElement {
  const r = d.reset;
  const kelime = t('reset.kelime');
  const onayli = () => r.acik && sade(kutu.value) === sade(kelime);
  const kapat = () => {
    a.onay = false;
    resetOnayiniTemizle();
    ciz();
  };
  const yap = async () => {
    if (!onayli()) return;
    const sonuc = await gonder({ tur: 'reset', onay: true });
    if (!sonuc) return;
    a.onay = false;
    resetOnayiniTemizle();
    islem.bitti(sonuc.altin ?? 0, r.oz);
  };
  const terfi = el('button', { className: 'dugme uyari kutu', disabled: !onayli(), onclick: () => void yap() }, t('reset.basla').toLocaleUpperCase(dil));
  kutu.placeholder = kelime;
  kutu.ariaLabel = t('reset.yaz', { kelime });
  kutu.oninput = () => (terfi.disabled = !onayli());
  kutu.onkeydown = (olay) => {
    if (olay.key === 'Enter') void yap();
  };
  const perde = el('div', { className: 'operde' }, el('div', { className: 'okutu kutu tonay' },
    el('h3', {}, t('reset.onayBaslik')),
    r.degerli.length > 0 && el('p', { className: 'tuyari' }, t('reset.degerliUyari', { adet: r.degerli.length })),
    d.hurdaci && el('p', { className: 'thurdaci' }, t('reset.hurdaci')),
    el('p', {}, t('reset.yaz', { kelime })), kutu,
    el('div', { className: 'oalt' }, el('button', { className: 'dugme kutu', onclick: kapat }, t('dugme.vazgec')), terfi)));
  perde.onclick = (olay) => { if (olay.target === perde) kapat(); };
  return perde;
}
