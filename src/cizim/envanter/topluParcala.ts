import type { Anahtar } from '../../dil';
import { sayiYaz } from '../../dil';
import { cantadakiler, parcalamaSanslari, parcalamaTahmini, type Esya } from '../../mantik/esya';
import veri from '../../veri/esyalar.json';
import { el, materyalGorseli, resim } from './el';
import type { EsyaOrtak } from './isleme';

/** Seçim modu (`dokuman/STARBELT.md` 3). */
export interface TopluArayuzu { secilen: Set<string>; onay: boolean }
export const yeniTopluArayuzu = (): TopluArayuzu => ({ secilen: new Set(), onay: false });

export const secilebilir = (e: Esya) => !e.kilitli && !e.zincir;
/** Kart basılmış eşya toplu düğmeyle seçilmez, tek tek seçilir. */
const topluUygun = (e: Esya, nadirlik: number) => e.nadirlik === nadirlik && secilebilir(e) && !e.ekler?.length;

/** Basılı tutup üstünden geçince de seçer. Pencere yeniden çizilse de kopmasın diye belgede dinlenir. */
export function topluSurukleKur(al: () => TopluArayuzu | null, ciz: () => void): void {
  let ekle: boolean | null = null;
  const isle = (hedef: Element | null) => {
    const a = al();
    const id = hedef?.closest<HTMLElement>('[data-sec]')?.dataset['sec'];
    if (!a || !id || ekle === null || a.secilen.has(id) === ekle) return;
    if (ekle) a.secilen.add(id);
    else a.secilen.delete(id);
    ciz();
  };
  document.addEventListener('pointerdown', (olay) => {
    const id = (olay.target as Element).closest<HTMLElement>('[data-sec]')?.dataset['sec'];
    const a = al();
    if (olay.button !== 0 || !id || !a || a.onay) return;
    ekle = !a.secilen.has(id);
    isle(olay.target as Element);
  });
  document.addEventListener('pointermove', (olay) => {
    if (ekle !== null) for (const x of olay.getCoalescedEvents()) isle(document.elementFromPoint(x.clientX, x.clientY));
  });
  const bitir = () => (ekle = null);
  for (const ad of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(ad, bitir);
}

/** Onayda ne alınacağı: altın kesindir, materyalin yalnızca adedi bellidir. */
function kazancYazisi({ d, t, dil }: EsyaOrtak, esyalar: readonly Esya[]): HTMLElement {
  const { altin, materyal: [az, cok] } = parcalamaTahmini(esyalar, d.hayatBonusu);
  return el('div', { className: 'pkazanc kutu' }, el('small', {}, t('toplu.alacaklar')),
    el('b', {}, resim('materyal/altin.png'), `+${sayiYaz(altin, dil)} ${t('toplu.altin')}`),
    el('span', {}, t('toplu.materyal', { adet: az === cok ? az : `${az}-${cok}` })));
}

/** Tek eşyanın parçalama onayı. */
export function parcalaOnayi(o: EsyaOrtak, e: Esya, { vazgec, parcala }: { vazgec(): void; parcala(): void }): HTMLElement {
  const { t, yuzde, renk, esyaStili, esyaIci, esyaAdi } = o;
  return el('div', { className: 'operde' }, el('div', { className: 'okutu kutu tehlike' },
    el('h3', {}, t('parcala.baslik')),
    el('div', { className: 'hucre kutu ekutu', stil: esyaStili(e) }, ...esyaIci(e)),
    el('b', { stil: `color:${renk(e)}` }, esyaAdi(e)),
    kazancYazisi(o, [e]),
    el('div', { className: 'psans' }, ...parcalamaSanslari(e.nadirlik).map(([ad, x]) => el('span', {}, resim(materyalGorseli(ad)), `${t(`materyal.${ad}`)} ${yuzde(x)}`))),
    el('p', {}, t('parcala.geriAlinamaz')),
    el('div', { className: 'oalt' }, el('button', { className: 'dugme kutu', onclick: vazgec }, t('dugme.vazgec')),
      el('button', { className: 'dugme uyari kutu', onclick: parcala }, t('toplu.evet')))));
}

export function topluPaneli(o: EsyaOrtak, a: TopluArayuzu, { kapat, parcala }: { kapat(): void; parcala(idler: string[]): void }): HTMLElement[] {
  const { d, t, dil, ciz, renk, esyaStili, esyaIci, esyaAdi } = o;
  const secilen = d.canta.filter((e) => a.secilen.has(e.id) && secilebilir(e));
  a.secilen = new Set(secilen.map((e) => e.id));
  const nadirlikAdi = (n: number) => t(`nadirlik.${veri.nadirlikler[n]!.ad}` as Anahtar);
  const adet = secilen.length;

  const hucre = (e: Esya) => {
    const uygun = secilebilir(e);
    const kutu = el('button', {
      className: `hucre kutu ekutu${uygun ? '' : ' sonuk'}${a.secilen.has(e.id) ? ' tikli' : ''}`, stil: esyaStili(e), title: esyaAdi(e), ariaPressed: String(a.secilen.has(e.id)),
      onclick: (olay) => { // Fare basışını topluSurukleKur işler, burası klavye içindir
        if (olay.detail !== 0 || !uygun) return;
        if (!a.secilen.delete(e.id)) a.secilen.add(e.id);
        ciz();
      },
    }, ...esyaIci(e));
    if (uygun) kutu.dataset['sec'] = e.id;
    return kutu;
  };
  const gozler: HTMLElement[] = Array.from({ length: Math.ceil(Math.max(32, d.cantaYeri, ...cantadakiler(d.canta).map((e) => e.goz! + 1)) / 8) * 8 }, () => el('div', { className: 'hucre kutu ekutu bos' }));
  for (const e of cantadakiler(d.canta)) gozler[e.goz!] = hucre(e);

  const hepsi = [0, 1, 2].map((n) => {
    const uygun = d.canta.filter((e) => topluUygun(e, n));
    const secili = uygun.length > 0 && uygun.every((e) => a.secilen.has(e.id));
    return el('button', {
      className: `kutu${secili ? ' dolu' : ''}`, stil: `--r:${renk({ nadirlik: n } as Esya)}`, disabled: uygun.length === 0, ariaPressed: String(secili),
      onclick: () => { for (const e of uygun) if (secili) a.secilen.delete(e.id); else a.secilen.add(e.id); ciz(); },
    }, nadirlikAdi(n));
  });

  const { altin, materyal: [az, cok] } = parcalamaTahmini(secilen, d.hayatBonusu);
  const dagilim = veri.nadirlikler.flatMap((_, n) => {
    const x = secilen.filter((e) => e.nadirlik === n).length;
    return x ? [`${x} ${nadirlikAdi(n)}`] : [];
  }).join(' · ');
  const panel = el('div', { className: 'toplu kutu' },
    el('h2', {}, t('toplu.baslik'), el('span', {}, t('toplu.aciklama'))),
    el('button', { className: 'dugme kutu tvazgec', onclick: kapat }, t('dugme.vazgec')),
    el('div', { className: 'thepsi' }, el('span', {}, t('toplu.hepsiniSec')), ...hepsi,
      el('button', { className: 'dugme kutu', disabled: adet === 0, onclick: () => { a.secilen.clear(); ciz(); } }, t('toplu.temizle'))),
    el('div', { className: 'izgara nisanli' }, ...gozler),
    el('div', { className: 'tozet kutu' },
      el('b', {}, adet ? t('toplu.secili', { adet }) : t('toplu.bos')), el('p', {}, dagilim),
      adet > 0 && el('div', {}, t('toplu.alacaklar'), el('span', {}, resim('materyal/altin.png'), `+${Math.floor(altin).toLocaleString(dil)}`),
        el('span', { className: 'tmat' }, t('toplu.materyal', { adet: az === cok ? az : `${az}-${cok}` }))),
      el('button', { className: 'dugme uyari kutu', disabled: adet === 0, onclick: () => { a.onay = true; ciz(); } }, adet ? t('toplu.dugme', { adet }) : t('toplu.dugmeBos'))));
  if (!a.onay || adet === 0) {
    a.onay = false;
    return [panel];
  }
  const degerli = secilen.filter((e) => e.nadirlik >= veri.satisEnAzNadirlik || e.ekler?.length).sort((x, y) => y.nadirlik - x.nadirlik);
  return [panel, el('div', { className: 'operde' }, el('div', { className: 'okutu kutu tehlike' },
    el('h3', {}, t('toplu.onay', { adet })), el('p', {}, dagilim),
    degerli.length > 0 && el('div', { className: 'tdegerli' }, ...degerli.map((e) => el('div', {}, el('div', { className: 'hucre kutu ekutu', stil: esyaStili(e) }, ...esyaIci(e)), el('span', { stil: `color:${renk(e)}` }, esyaAdi(e), el('small', {}, nadirlikAdi(e.nadirlik)))))),
    kazancYazisi(o, secilen),
    el('div', { className: 'oalt' }, el('button', { className: 'dugme kutu', onclick: () => { a.onay = false; ciz(); } }, t('dugme.vazgec')),
      el('button', { className: 'dugme uyari kutu', onclick: () => parcala([...a.secilen]) }, t('toplu.evet')))))];
}
