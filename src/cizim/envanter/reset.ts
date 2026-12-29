import { sayiYaz, type Anahtar } from '../../dil';
import { bolumYazisi } from '../../mantik/bolum';
import { esyaAltini } from '../../mantik/reset';
import savasVerisi from '../../veri/savas.json';
import { el, resim } from './el';
import type { EsyaOrtak } from './isleme';
import { RUTBELER, rutbeBul } from '../../mantik/rutbe';
import { rutbeAdi, rutbeGorseli } from '../rutbe';

/** Onay kutusu ekran yeniden çizilse de aynı kalır, yazılan silinmez. */
const kutu = el('input', { type: 'text', maxLength: 20, autocomplete: 'off', spellcheck: false });
export const resetOnayiniTemizle = () => (kutu.value = '');

/** Büyük küçük harf ve i/ı ayrımı yapmaz, klavyesi farklı olan da yazabilsin. */
const sade = (s: string) => s.trim().replace(/[İIıi]/g, 'I').toUpperCase();

export function resetPaneli(o: EsyaOrtak, geri: () => void, bitti: (altin: number, oz: number) => void): HTMLElement {
  const { d, t, dil, gonder, yuzde } = o;
  const r = d.reset;
  const kelime = t('reset.kelime');
  const onayli = () => r.acik && sade(kutu.value) === sade(kelime);
  const satir = (ikon: string, ad: string, deger: string) => el('li', {}, resim(ikon), el('span', {}, ad), el('b', {}, deger));
  const materyal = Object.values(d.materyal).reduce((a, b) => a + b, 0);
  const depoda = d.ozelDepo.esyalar.filter((e) => e).length;

  const sifirla = el('button', { className: 'dugme uyari kutu', disabled: !onayli(), onclick: () => void yap() }, t('reset.basla'));
  const yap = async () => {
    if (!onayli()) return;
    const sonuc = await gonder({ tur: 'reset', onay: true });
    if (!sonuc) return;
    resetOnayiniTemizle();
    bitti(sonuc.altin ?? 0, r.oz);
  };
  kutu.disabled = !r.acik;
  kutu.placeholder = kelime;
  kutu.ariaLabel = t('reset.yaz', { kelime });
  kutu.oninput = () => (sifirla.disabled = !onayli());
  kutu.onkeydown = (olay) => {
    if (olay.key === 'Enter') void yap();
  };

  const rozet = (reset: number, baslik: Anahtar, sinif = '') => el('div', { className: sinif },
    resim(rutbeGorseli(reset)), el('span', {}, t(baslik)), el('b', {}, rutbeAdi(reset, t)));
  const satilabilir = r.satilabilir;
  const simdiki = rutbeBul(r.sayi).sira;
  return el('section', { className: 'reset kutu' },
    el('div', { className: 'rust' },
      el('button', { className: 'dugme kutu', onclick: geri }, `‹ ${t('stat.geri')}`),
      el('div', { className: 'rterfi' }, rozet(r.sayi, 'reset.simdiki'), el('i', {}, '→'), rozet(r.sayi + 1, 'reset.sonraki', 'yeni')),
      el('div', {},
        el('p', {}, t('reset.aciklama', { artis: yuzde(savasVerisi.formul.resetArtisi), toplam: yuzde(savasVerisi.formul.resetArtisi * (r.sayi + 1)) })))),
    el('div', { className: 'rmerdiven', ariaLabel: t('reset.merdiven') }, ...RUTBELER.map((x, i) =>
      el('span', { className: i === simdiki ? 'simdi' : i < simdiki ? 'gecti' : '', title: t(`rutbe.${x}`) }, resim(rutbeGorseli(i))))),
    el('div', { className: 'rsutunlar' },
      el('div', { className: 'rkutu kutu silinir' }, el('h3', {}, t('reset.sifirlanir')), el('ul', {},
        satir('menu/harita.png', t('reset.bolum'), `${bolumYazisi(d.enYuksek, t)} → ${bolumYazisi(0, t)}`),
        satir('menu/yetenek.png', t('reset.seviye'), `${d.seviye} → ${r.baslangicSeviyesi}`),
        satir('menu/destek.png', t('reset.destek'), `${Object.values(d.destekSeviye).join(', ')} → ${r.destekSeviyesi}`),
        satir('materyal/disli.png', t('reset.materyal'), `${sayiYaz(materyal, dil)} → 0`),
        satir('menu/envanter.png', t('reset.esya'), String(r.canta.adet + r.kusanilan.adet)),
        satir('sandiklar/normal_kapali.png', t('reset.sandik'), String(r.sandik.adet)))),
      el('div', { className: 'rkutu kutu kalir' }, el('h3', {}, t('reset.kalir')), el('ul', {},
        satir('menu/hayat_agaci.png', t('sekme.hayat'), t('reset.aynen')),
        satir('materyal/yasam_ozu.png', t('hayat.oz'), `${d.yasamOzu.toLocaleString(dil)} + ${r.oz}`),
        satir('materyal/altin.png', t('materyal.altin'), `${sayiYaz(d.altin, dil)} + ${sayiYaz(r.altin, dil)}`),
        satir('menu/gemi.png', t('reset.siniflar'), t('reset.aynen')),
        satir('menu/depo.png', t('ozelDepo.ad'), `${depoda} / ${d.ozelDepo.esyalar.length}`)),
        el('p', {}, t('reset.altinDokum', { canta: sayiYaz(r.canta.altin, dil), takili: sayiYaz(r.kusanilan.altin, dil), sandik: sayiYaz(r.sandik.altin, dil) }))),
      el('div', { className: 'rkutu kutu steam' }, el('h3', {}, resim('sembol/steam_damga.png'), t('reset.satilabilir', { adet: satilabilir.length })),
        satilabilir.length
          ? el('div', { className: 'rliste' }, ...satilabilir.map((e) =>
              el('span', { className: 'hucre kutu ekutu', stil: o.esyaStili(e), title: `${o.esyaAdi(e)} · ${sayiYaz(esyaAltini(e), dil)} ${t('materyal.altin')}` }, ...o.esyaIci(e))))
          : el('p', {}, t('reset.satilabilirYok')),
        satilabilir.length > 0 && el('p', {}, t('reset.satUyari')),
        satilabilir.length > 0 && el('button', { className: 'dugme ana kutu', onclick: () => window.envanter.sekmeAc('steam') }, t('reset.satmayaDon')))),
    el('div', { className: 'ronay' },
      el('p', {}, r.acik ? t('reset.yaz', { kelime }) : t('reset.kilitli')), kutu, sifirla));
}
