import { sayiYaz, yuzdeYaz } from '../../dil';
import { rekorAltini, type KapiCevabi, type KapiGucu, type KapiIstegi, type KapiSonucu } from '../../mantik/karaDelik';
import siniflar from '../../veri/siniflar.json';
import veri from '../../veri/karaDelik.json';
import { gorselAdresi } from '../gorseller';
import { kalanYaz } from '../../dil';
import { el, resim, type Cocuk } from './el';
import type { EsyaOrtak } from './isleme';

export interface KaraDelikArayuzu {
  cevap: KapiCevabi | null;
  /** `cevap` geldiğindeki süreölçer, kalan süre buradan sayılır. */
  alindi: number;
  istenen: number;
  bekliyor: boolean;
  guc: KapiGucu | null;
  zamanlayici?: ReturnType<typeof setTimeout>;
}
export const yeniKaraDelikArayuzu = (): KaraDelikArayuzu => ({ cevap: null, alindi: 0, istenen: -Infinity, bekliyor: false, guc: null });
const YENILEME = 10_000;

const svg = (ic: string): HTMLElement => {
  const e = el('i', { className: 'kgsimge' });
  e.innerHTML = `<svg viewBox="0 0 34 34">${ic}</svg>`;
  return e;
};
const GUC_SIMGESI: Record<KapiGucu, () => HTMLElement> = {
  yikim: () => svg('<path d="M17 3l3 10 10-3-7 7 7 8-10-3-3 10-3-10-10 3 7-8-7-7 10 3z" fill="#ff8a4a" stroke="#ffd9a0"/>'),
  dayaniklilik: () => svg('<path d="M17 3l12 4v9c0 8-6 12-12 15C11 28 5 24 5 16V7z" fill="#2f7ed8" stroke="#a9dcff" stroke-width="1.5"/><path d="M17 10v13M10.5 16.5h13" stroke="#fff" stroke-width="3"/>'),
  onarim: () => svg('<path d="M12 4h10v8h8v10h-8v8H12v-8H4V12h8z" fill="#2fae5e" stroke="#b6ffd0" stroke-width="1.5"/>'),
  seriAtis: () => svg('<path d="M3 8l9 9-9 9V20l3-3-3-3zM12 8l9 9-9 9v-6l3-3-3-3zM21 8l9 9-9 9v-6l3-3-3-3z" fill="#4fc3ff" stroke="#d3f2ff"/>'),
  keskinGoz: () => svg('<circle cx="17" cy="17" r="10" fill="#3a1220" stroke="#ff6b7d" stroke-width="2.5"/><path d="M17 2v9M17 23v9M2 17h9M23 17h9" stroke="#ffc2ca" stroke-width="2.5"/><circle cx="17" cy="17" r="2.5" fill="#fff"/>'),
  define: () => resim('materyal/altin.png', 'kgsimge'),
};

/** Kara Delik Geçidi penceresi ve giriş sonucu (`dokuman/TASARIM.md` 22). */
export function karaDelikPaneli(o: EsyaOrtak & { bildir(metin: string, kotu?: boolean): void }, a: KaraDelikArayuzu): HTMLElement {
  const { t, dil, ciz } = o;
  const iste = async (istek: KapiIstegi) => {
    if (a.bekliyor) return;
    a.bekliyor = true;
    a.istenen = performance.now();
    if (istek.is !== 'durum') ciz();
    const cevap = await window.envanter.karaDelik(istek);
    a.bekliyor = false;
    a.cevap = cevap ?? { baglanti: 'yok', an: 0, durum: null, dakikalik: 0, kazanc: 0, suruyor: false, sonuc: null };
    a.alindi = a.istenen = performance.now();
    if (a.cevap.hata) o.bildir(t(a.cevap.hata), true);
    ciz();
  };
  if (performance.now() - a.istenen > YENILEME) setTimeout(() => void iste({ is: 'durum' }));
  clearTimeout(a.zamanlayici);
  a.zamanlayici = setTimeout(() => { if (document.querySelector('.karaDelik')) ciz(); }, YENILEME + 100);
  const { cevap } = a;
  const e = cevap?.durum ?? null;
  const say = (x: number) => sayiYaz(x, dil);
  const altin = (x: number) => el('span', { className: 'kaltin' }, resim('materyal/altin.png'), el('b', {}, say(x)));

  const sonucKarti = (s: KapiSonucu) => el('div', { className: 'ksonucPerde' }, el('section', { className: 'ksonuc kutu' },
    el('div', { className: 'kparilti' }), resim('kara_delik/ekran/ikon.png'),
    el('div', { className: 'kulasilan' }, el('span', {}, t('kapi.ulasilan')), el('b', {}, String(s.dalga)),
      el('em', {}, s.dalga === 0 ? t('kapi.gecilmedi') : s.dalga > s.eski ? (s.eski > 0 ? t('kapi.yeniRekor', { n: s.eski }) : t('kapi.ilkRekor')) : t('kapi.rekorun', { n: s.eski }))),
    el('div', { className: 'kodeme kutu' },
      el('div', {}, el('span', {}, t('kapi.dalgaAltini')), altin(s.dalgaAltini)),
      s.rekorlar.length > 0 && el('div', {}, el('span', {}, s.rekorlar.length === 1 ? t('kapi.rekorOdulu', { n: s.rekorlar[0]! }) : t('kapi.rekorOdulleri', { n: s.rekorlar.length })), altin(s.rekorAltini)),
      el('div', { className: 'ktoplam' }, el('span', {}, t('kapi.toplam')), altin(s.toplam))),
    el('button', { className: 'dsaldir kutu', disabled: a.bekliyor, onclick: () => void iste({ is: 'al' }) }, t(s.toplam > 0 ? 'kapi.al' : 'kapi.tamam'))));
  const sonuc = cevap?.sonuc ? [sonucKarti(cevap.sonuc)] : [];

  if (!e) {
    const isimYok = cevap?.baglanti === 'isimYok';
    return el('div', { className: 'dunya karaDelik' }, el('section', { className: 'kutu dyok' }, resim('kara_delik/ekran/ikon.png'),
      ...(!cevap ? [el('p', {}, t('siralama.yukleniyor'))]
        : isimYok ? [el('h2', {}, t('isim.baslik')), el('p', {}, t('etkinlik.isimGerek')), el('button', { className: 'dugme kutu', onclick: () => window.envanter.sekmeAc('siralama') }, t('sekme.siralama'))]
          : [el('h2', {}, t('etkinlik.baglantiYok')), el('p', {}, t('kapi.baglantiAciklama'))])), ...sonuc);
  }

  const an = cevap!.an + performance.now() - a.alindi;
  if (!a.guc || !e.gucler.includes(a.guc)) a.guc = e.gucler[0]!;
  const yenilenme = t('etkinlik.yarin');
  const bas = (yazi: string, alt: string) => el('div', { className: 'kbas' }, el('h4', {}, yazi), el('small', {}, alt));
  const guc = (g: KapiGucu) => {
    const secili = a.guc === g;
    return el('button', { className: `kapiguc kutu${secili ? ' secili' : ''}`, ariaPressed: String(secili), onclick: () => { a.guc = g; ciz(); } },
      GUC_SIMGESI[g](), el('span', {}, el('b', {}, t(`kapi.guc.${g}`)), el('small', {}, t(`kapi.guc.${g}.etki`, { oran: yuzdeYaz(veri.gucler[g], dil) }))), secili && el('i', { className: 'ktik' }, '✓'));
  };
  const siradaki = veri.odul.rekor.find((r) => !e.rekorlar.includes(r.dalga))?.dalga;
  const rekor = ({ dalga, dakika }: (typeof veri.odul.rekor)[number]) => {
    const alindi = e.rekorlar.includes(dalga);
    return el('div', { className: `dbsatir kutu${alindi ? ' alindi' : dalga === siradaki ? ' ben' : ''}` }, el('b', {}, t('kapi.nDalga', { n: dalga })), altin(rekorAltini(cevap!.dakikalik, dakika)),
      el('em', {}, alindi ? `${t('kapi.alindi')} ✓` : dalga === siradaki ? t('kapi.kaldi', { n: dalga - e.dalga }) : ''));
  };
  const giris = (): Cocuk[] => {
    if (e.hak === 0 && !cevap!.suruyor) return [el('p', { className: 'dmola' }, yenilenme)];
    return [
      el('button', { className: 'dsaldir kutu', disabled: cevap!.suruyor || a.bekliyor, onclick: () => void iste({ is: 'basla', guc: a.guc! }) }, t(cevap!.suruyor ? 'kapi.suruyor' : 'kapi.girisYap'), el('small', {}, t('kapi.dalgadanBaslar', { n: e.baslangic }))),
      el('small', {}, t('kapi.enFazla', { dakika: veri.sure / 60 })),
    ];
  };
  const filo = (): Cocuk[] => {
    const liste = e.filo!;
    const ben = liste.findIndex((s) => s.ben);
    const satirlar = liste.map((s, i) => ({ ...s, sira: i + 1 }));
    // İlk üçte değilse üçüncü satır oyuncunundur
    const gorunen = ben > 2 ? [...satirlar.slice(0, 2), satirlar[ben]!] : satirlar.slice(0, 3);
    return gorunen.map((s) => el('div', { className: `dbsatir kutu${s.ben ? ' ben' : ''}` }, el('b', { className: `dsira ksira${s.sira}` }, String(s.sira)), el('span', { className: 'dbgemi' }, resim(siniflar[s.sinif].gorselYan)),
      el('span', { className: 'dad' }, el('em', {}, s.ben ? t('siralama.sen') : s.ad)), el('b', {}, s.dalga > 0 ? t('kapi.nDalga', { n: s.dalga }) : '-')));
  };
  const enler = (): Cocuk[] => (e.enler.length === 0 ? [el('p', {}, t('kapi.rekorYok'))]
    : e.enler.map((s, i) => el('div', { className: `dbsatir kutu${s.once === 0 ? ' ben' : ''}` }, el('b', { className: `dsira ksira${i + 1}` }, String(i + 1)),
      el('span', { className: 'dad' }, el('em', {}, s.once === 0 ? t('kapi.buHafta') : s.once === 1 ? t('kapi.gecenHafta') : t('kapi.haftaOnce', { n: s.once }))), el('b', {}, t('kapi.nDalga', { n: s.dalga })))));

  return el('div', { className: 'dunya karaDelik' },
    el('div', { className: 'dbitis', title: t('kapi.yeniHafta.aciklama') }, el('span', {}, t('kapi.yeniHafta')), el('b', {}, kalanYaz(e.bitis - an, t))),
    el('section', { className: 'kafis kutu' }, el('div', { className: 'kafisArka', stil: `background-image:linear-gradient(90deg,#040314d0,#04031400 45%),url("${gorselAdresi('kara_delik/ekran/afis.png')}")` }),
      el('div', { className: 'dafisUst' }, el('h2', {}, t('kapi.slogan')), el('p', {}, t('kapi.sloganAlt'))),
      el('div', { className: 'kkural kutu' }, el('span', {}, t('kapi.haftaKurali')), el('b', {}, t(`kapi.kural.${e.kural}`)), el('small', {}, `· ${t(`kapi.kural.${e.kural}.etki`)}`))),
    el('section', { className: 'kgucler kutu' }, bas(t('kapi.gucSec'), t('kapi.gucNot')), el('div', {}, ...e.gucler.map(guc))),
    el('section', { className: 'dhak khak kutu' }, el('h3', {}, t('kapi.hakkin')),
      el('div', { className: 'delmas' }, ...Array.from({ length: e.enCok }, (_, i) => el('i', { className: i < e.hak ? '' : 'yok' })),
        e.enCok === veri.zaman.gunlukHak && el('span', { className: 'kdlc kutu', title: t('kapi.dlc.aciklama', { n: veri.zaman.gunlukHak + veri.zaman.dlcHak }) }, resim('menu/kilit.png'), t('kapi.dlc')), el('b', {}, `${e.hak} / ${e.enCok}`)),
      el('small', {}, yenilenme, t('kapi.birikmez')), el('div', { className: 'dbas' }, ...giris())),
    el('section', { className: 'krekor kutu' }, bas(t('kapi.rekorlar'), t('kapi.haftadaBir')), el('div', { className: 'ksatirlar' }, ...veri.odul.rekor.map(rekor)),
      el('div', { className: 'kkazanc' }, el('span', {}, t('kapi.kazandigin')), altin(cevap!.kazanc))),
    el('section', { className: 'kfilo kutu' }, bas(t(e.filo ? 'kapi.filoRekorlari' : 'kapi.enIyilerin'), t('kapi.keyfine')), el('div', { className: 'ksatirlar' }, ...(e.filo ? filo() : enler()))),
    ...sonuc);
}
