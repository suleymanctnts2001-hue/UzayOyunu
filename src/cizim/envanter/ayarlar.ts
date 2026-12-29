import { BOYUTLAR, DIL_SECENEKLERI, KARE_HIZLARI, SERIT_YERLERI, SES_DUZEYLERI, type Ayarlar } from '../../mantik/ayarlar';
import { el } from './el';
import type { PanelOrtak } from './yetenekler';

export function anahtar(metin: string, acik: boolean, degisti: (acik: boolean) => void): HTMLElement {
  const e = el('button', { className: 'anahtar', onclick: () => degisti(!acik) }, el('i'), metin);
  e.setAttribute('role', 'switch');
  e.setAttribute('aria-checked', String(acik));
  return e;
}

export function ayarPaneli({ d, t, gonder }: PanelOrtak, ayarlar: Ayarlar): HTMLElement {
  const { ayarla } = window.envanter;
  const dugme = (metin: string, secili: boolean, onclick: () => void) =>
    el('button', { className: `adugme kutu${secili ? ' secili' : ''}`, onclick }, metin);
  const satir = (baslik: string, aciklama: string | null, ...icerik: HTMLElement[]) =>
    el('div', { className: 'ayar' }, el('div', {}, el('h3', {}, baslik), aciklama !== null && el('p', {}, aciklama)),
      el('div', { className: 'adizi' }, ...icerik));
  return el('section', { className: 'ayarDis kutu' }, el('div', { className: 'ayarlar' },
    satir(t('ayar.dil'), null, ...DIL_SECENEKLERI.map((x) => dugme(t(`ayar.dil.${x}`), ayarlar.dil === x, () => ayarla({ dil: x })))),
    ...(['efektSesi', 'muzikSesi'] as const).map((ad) => satir(t(`ayar.${ad}`), null,
      ...SES_DUZEYLERI.map((x) => dugme(t(`ayar.ses.${x}`), ayarlar[ad] === x, () => ayarla({ [ad]: x }))))),
    satir(t('ayar.konum'), t('ayar.konum.aciklama'),
      ...SERIT_YERLERI.map((x) => dugme(t(`ayar.konum.${x}`), false, () => ayarla({ konum: x })))),
    ...(['seritBoyutu', 'pencereBoyutu'] as const).map((ad) => satir(t(`ayar.${ad}`), t(`ayar.${ad}.aciklama`),
      ...BOYUTLAR.map((n) => dugme(t(`ayar.boyut.${n}`), ayarlar[ad] === n, () => ayarla({ [ad]: n }))))),
    satir(t('ayar.kare'), t('ayar.kare.aciklama'),
      ...KARE_HIZLARI.map((n) => dugme(t('ayar.kare.deger', { n }), ayarlar.kareHizi === n, () => ayarla({ kareHizi: n })))),
    satir(t('ayar.tamEkran'), t('ayar.tamEkran.aciklama'),
      anahtar(t(ayarlar.tamEkrandaGizle ? 'ayar.acik' : 'ayar.kapali'), ayarlar.tamEkrandaGizle, (x) => ayarla({ tamEkrandaGizle: x }))),
    ...(['efektAzalt', 'sarsinti', 'menuBildirimleri'] as const).map((ad) => satir(t(`ayar.${ad}`), t(`ayar.${ad}.aciklama`),
      anahtar(t(ayarlar[ad] ? 'ayar.acik' : 'ayar.kapali'), ayarlar[ad], (x) => ayarla({ [ad]: x })))),
    satir(t('ayar.sandik'), null,
      anahtar(t('sandik.otomatik', { dk: d.otomatikAralik / 60 }), d.otomatikAcma, (acik) => void gonder({ tur: 'otomatikAcma', acik }))),
    // #gelistirici
    satir(t('ayar.ozelDepo'), t('ayar.ozelDepo.aciklama'),
      anahtar(t(ayarlar.ozelDepoDeneme ? 'ayar.acik' : 'ayar.kapali'), ayarlar.ozelDepoDeneme, (acik) => ayarla({ ozelDepoDeneme: acik }))),
    satir(t('ayar.dlcSinif'), t('ayar.dlcSinif.aciklama'),
      anahtar(t(ayarlar.dlcSinifDeneme ? 'ayar.acik' : 'ayar.kapali'), ayarlar.dlcSinifDeneme, (acik) => ayarla({ dlcSinifDeneme: acik }))),
    // #son
  ));
}
