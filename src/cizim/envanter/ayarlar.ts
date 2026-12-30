import type { Anahtar } from '../../dil';
import { BOYUTLAR, DIL_SECENEKLERI, KARE_HIZLARI, SERIT_YERLERI, type Ayarlar } from '../../mantik/ayarlar';
import { el, resim } from './el';
import type { PanelOrtak } from './yetenekler';

export function anahtar(metin: string, acik: boolean, degisti: (acik: boolean) => void): HTMLElement {
  const e = el('button', { className: 'anahtar', onclick: () => degisti(!acik) }, el('i'), metin);
  e.setAttribute('role', 'switch');
  e.setAttribute('aria-checked', String(acik));
  return e;
}

type SesAdi = 'efektSesi' | 'muzikSesi';
/** Sürgüler yeniden çizimde aynı kalır, klavyeyle ayarlarken odak kaybolmaz. */
const surguler: Record<SesAdi, HTMLInputElement> = {
  efektSesi: el('input', { type: 'range', min: '0', max: '100', step: '1' }),
  muzikSesi: el('input', { type: 'range', min: '0', max: '100', step: '1' }),
};
let tutulan = false;
for (const s of Object.values(surguler)) s.onpointerdown = () => (tutulan = true);
for (const ad of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(ad, () => (tutulan = false));
/** Sürgü tutulurken ekran yeniden çizilirse sürükleme yarıda kalır. */
export const surguTutuluyor = () => tutulan;

type Ortak = PanelOrtak & { yedekAl(): void };

/** Ayarlar ekranı (`dokuman/ARAYUZ.md` 12). */
export function ayarPaneli({ d, t, gonder, yuzde, yedekAl }: Ortak, ayarlar: Ayarlar): HTMLElement {
  const { ayarla } = window.envanter;
  const kutu = (sinif: string, ikon: string, baslik: Anahtar, ...satirlar: HTMLElement[]) =>
    el('section', { className: `akutu kutu ${sinif}` }, el('h2', {}, resim(ikon), t(baslik)), el('div', { className: 'asatirlar' }, ...satirlar));
  const satir = (baslik: string, aciklama: string | null, ...icerik: HTMLElement[]) =>
    el('div', { className: 'asatir' }, el('div', { className: 'ayazi' }, el('b', {}, baslik), aciklama !== null && el('small', {}, aciklama)), ...icerik);
  const secenekler = <T,>(liste: readonly T[], secili: T, yaz: (x: T) => string, sec: (x: T) => void) =>
    el('div', { className: 'asecenek' }, ...liste.map((x) =>
      el('button', { className: `kutu${x === secili ? ' secili' : ''}`, ariaPressed: String(x === secili), onclick: () => sec(x) }, yaz(x))));
  const ackapa = (ad: string, acik: boolean, degisti: (acik: boolean) => void) => {
    const e = el('button', { className: `salter${acik ? ' acik' : ''}`, ariaLabel: ad, onclick: () => degisti(!acik) });
    e.setAttribute('role', 'switch');
    e.setAttribute('aria-checked', String(acik));
    return e;
  };
  const acikAyar = (ad: 'tamEkrandaSustur' | 'efektAzalt' | 'sarsinti' | 'tamEkrandaGizle' | 'menuBildirimleri' | 'acilistaBaslat' | 'oyunFaresi' | 'acilisAnimasyonu' | 'korsanAlarmi' | 'korsanGorunumu', aciklama = true) =>
    satir(t(`ayar.${ad}`), aciklama ? t(`ayar.${ad}.aciklama` as Anahtar) : null, ackapa(t(`ayar.${ad}`), ayarlar[ad], (x) => ayarla({ [ad]: x })));
  const ses = (ad: SesAdi) => {
    const s = surguler[ad];
    const yazi = el('span', { className: 'ayuzde' });
    const goster = () => {
      s.style.setProperty('--dolu', `${s.value}%`);
      yazi.textContent = yuzde(Number(s.value) / 100);
    };
    s.value = String(ayarlar[ad]);
    s.ariaLabel = t(`ayar.${ad}`);
    s.oninput = goster;
    s.onchange = () => ayarla({ [ad]: Number(s.value) });
    goster();
    return satir(t(`ayar.${ad}`), null, s, yazi);
  };
  const boyut = (ad: 'seritBoyutu' | 'pencereBoyutu') =>
    satir(t(`ayar.${ad}`), null, secenekler(BOYUTLAR, ayarlar[ad] as (typeof BOYUTLAR)[number], (n) => t(`ayar.boyut.${n}`), (n) => ayarla({ [ad]: n })));

  return el('div', { className: 'ayarlarEkrani' },
    kutu('ases', 'menu/ses.png', 'ayar.grup.ses', ses('efektSesi'), ses('muzikSesi'), acikAyar('tamEkrandaSustur', false), acikAyar('korsanAlarmi', false)),
    kutu('agoruntu', 'menu/harita.png', 'ayar.grup.goruntu',
      satir(t('ayar.kare'), t('ayar.kare.aciklama'), secenekler(KARE_HIZLARI, ayarlar.kareHizi as (typeof KARE_HIZLARI)[number],
        (n) => (n === KARE_HIZLARI.at(-1) ? t('ayar.kare.deger', { n }) : String(n)), (n) => ayarla({ kareHizi: n }))),
      acikAyar('efektAzalt'), acikAyar('sarsinti'), acikAyar('tamEkrandaGizle'), acikAyar('menuBildirimleri')),
    kutu('aserit', 'menu/gemi.png', 'ayar.grup.serit',
      satir(t('ayar.konum'), t('ayar.konum.aciklama')),
      el('div', { className: 'ayerler' }, ...SERIT_YERLERI.map((yer) => el('button', {
        className: `ayer ${yer}${d.seritYeri === yer ? ' secili' : ''}`, ariaPressed: String(d.seritYeri === yer), onclick: () => ayarla({ konum: yer }),
      }, el('i', { className: 'kutu' }), el('span', {}, t(`ayar.konum.${yer}`))))),
      boyut('seritBoyutu'), boyut('pencereBoyutu'), acikAyar('acilistaBaslat', false)),
    kutu('agenel', 'menu/ayarlar.png', 'ayar.grup.genel',
      satir(t('ayar.dil'), null, secenekler(DIL_SECENEKLERI, ayarlar.dil, (x) => t(`ayar.dil.${x}`), (x) => ayarla({ dil: x }))),
      satir(t('ayar.yedek'), null, el('button', { className: 'dugme kutu ayedek', title: t('ayar.yedek.aciklama'), onclick: yedekAl }, t('dugme.yedekAl'))),
      satir(t('ayar.sandik'), t('ayar.sandik.aciklama', { dk: d.otomatikAralik / 60 }), ackapa(t('ayar.sandik'), d.otomatikAcma, (acik) => void gonder({ tur: 'otomatikAcma', acik }))),
      acikAyar('oyunFaresi'), acikAyar('acilisAnimasyonu'),
      ...(d.korsan.kalici.some((u) => u !== 'unvan') ? [acikAyar('korsanGorunumu')] : []),
      // #gelistirici
      satir(t('ayar.ozelDepo'), t('ayar.ozelDepo.aciklama'), ackapa(t('ayar.ozelDepo'), ayarlar.ozelDepoDeneme, (acik) => ayarla({ ozelDepoDeneme: acik }))),
      satir(t('ayar.dlcSinif'), t('ayar.dlcSinif.aciklama'), ackapa(t('ayar.dlcSinif'), ayarlar.dlcSinifDeneme, (acik) => ayarla({ dlcSinifDeneme: acik }))),
      satir(t('ayar.pazar'), t('ayar.dlcSinif.aciklama'), ackapa(t('ayar.pazar'), ayarlar.pazarDeneme, (acik) => ayarla({ pazarDeneme: acik }))),
      satir(t('ayar.korsanDlc'), t('ayar.dlcSinif.aciklama'), ackapa(t('ayar.korsanDlc'), ayarlar.korsanDeneme, (acik) => ayarla({ korsanDeneme: acik }))),
      // #son
      el('div', { className: 'ahakkinda' }, resim('logo/starbelt_logo_isikli.png'), el('span', {}, t('ayar.hakkinda', { surum: d.surum }))),
    ));
}
