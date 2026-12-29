import type { Anahtar } from '../../dil';
import { ZORLUK_BOLUMU, zorlukAdi, zorlukDurumlari, type ZorlukDurumu } from '../../mantik/bolum';
import Y from '../../../gorseller/zorluk/yerlesim.json';
import { gorselAdresi } from '../gorseller';
import { zorlukSimgesi, ZORLUK_KODU } from '../zorluk';
import { el, resim } from './el';
import type { PanelOrtak } from './yetenekler';

const KIRILMA = 1300; // Yeni zorluğun kilidi kırılırken geçen süre
const KAYIT = 'gorulenZorluk';

/** Pencere yeniden çizilse de menünün hâli burada durur. */
let acik = false;
let odak = 1;
let kirilan: { z: number; an: number } | null = null;
let sonuncu: { satirlar: readonly ZorlukDurumu[]; sec: (z: number) => void } | null = null;

const yuzde = (x: number, tam: number) => `${(x / tam) * 100}%`;
const [EN, BOY] = Y.cerceve_boyut as [number, number];
const YERLER = [
  `--simge-x:${yuzde(Y.simge_merkez[0]!, EN)}`, `--simge-y:${yuzde(Y.simge_merkez[1]!, BOY)}`, `--simge-en:${yuzde(Y.simge_boyut, EN)}`,
  `--yazi-x:${yuzde(Y.yazi_x, EN)}`, `--isaret-x:${yuzde(Y.sag_isaret_x, EN)}`, `--oran:${EN}/${BOY}`,
].join(';');

const kok = () => document.querySelector<HTMLElement>('.zmenu');

function ayarla(yeni: boolean): void {
  acik = yeni;
  const m = kok();
  m?.classList.toggle('acik', acik);
  m?.querySelector('.zana')?.setAttribute('aria-expanded', String(acik));
  if (acik && sonuncu) {
    odak = sonuncu.satirlar.find((s) => s.secili)?.z ?? 1;
    kilidiKir(sonuncu.satirlar);
  }
  odakla();
}
function odakla(): void {
  for (const x of kok()?.querySelectorAll<HTMLElement>('.zliste .zsatir') ?? []) x.classList.toggle('odak', Number(x.dataset['z']) === odak);
}
export const zorlukMenusunuKapat = (): void => { acik = false; };

/** Son bakıştan beri açılan zorluğun kilidi, listede ilk görüldüğünde kırılır. */
function kilidiKir(satirlar: readonly ZorlukDurumu[]): void {
  const acikSayisi = satirlar.filter((s) => s.acik).length;
  const gorulen = Number(localStorage.getItem(KAYIT) ?? acikSayisi);
  localStorage.setItem(KAYIT, String(acikSayisi));
  if (gorulen >= acikSayisi) return;
  kirilan = { z: acikSayisi, an: performance.now() };
  kok()?.querySelector(`.zliste [data-z="${acikSayisi}"]`)?.replaceWith(satirCiz(satirlar[acikSayisi - 1]!));
}

let satirCiz: (s: ZorlukDurumu) => HTMLElement = () => el('div');

/** Ok, tik ve kilit. */
function isaret(yol: string, sinif: string): SVGSVGElement {
  const ad = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ad, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', sinif);
  const p = document.createElementNS(ad, 'path');
  p.setAttribute('d', yol);
  svg.append(p);
  return svg;
}

/** Galaksi ve sektör ekranlarının ortak zorluk düğmesi. Liste haritanın üstünde açılır, hiçbir şeyi kaydırmaz. */
export function zorlukMenusu(o: PanelOrtak, secili: number, sec: (zorluk: number) => void): HTMLElement {
  const { d, t } = o;
  const satirlar = zorlukDurumlari(d, secili);
  const secVeKapat = (z: number) => {
    ayarla(false);
    if (z !== secili) sec(z);
  };
  sonuncu = { satirlar, sec: secVeKapat };

  const govde = (s: ZorlukDurumu, sag: (Node | false)[]) => [
    el('span', { className: 'zcerceve', stil: `background-image:url("${gorselAdresi(`zorluk/cerceve_${ZORLUK_KODU[s.z - 1]}.png`)}")` }),
    el('span', { className: 'zsimge' }, s.z === 3 && s.acik && !d.ayarlar.efektAzalt && el('i', { stil: `animation-delay:-${Math.round(performance.now() % 1900)}ms` }), resim(zorlukSimgesi(s.z))),
    el('span', { className: 'zyazi' }, el('b', {}, zorlukAdi(s.z, t)),
      el('small', {}, s.acik ? t('harita.galaksiYolu', { gecilen: s.gecilen, toplam: ZORLUK_BOLUMU }) : t('harita.zorlukSarti' as Anahtar, { zorluk: zorlukAdi(s.z - 1, t) }))),
    el('span', { className: 'zisaret' }, ...sag),
  ];
  satirCiz = (s) => {
    const yas = kirilan?.z === s.z ? performance.now() - kirilan.an : Infinity;
    const kiriliyor = yas < KIRILMA;
    const satir = el('button', {
      className: `zsatir z${s.z}${s.acik ? '' : ' kilitli'}${kiriliyor ? ' kiriliyor' : ''}${acik && s.z === odak ? ' odak' : ''}`,
      stil: kiriliyor ? `--yas:-${Math.round(yas)}ms` : '', disabled: !s.acik, tabIndex: -1, onclick: () => secVeKapat(s.z),
      onpointerenter: () => { if (s.acik) { odak = s.z; odakla(); } },
    }, ...govde(s, [
      s.bitti && isaret('M4 12.5l5.5 5.5L20 6.5', 'ztik'), s.secili && el('i', { className: 'znokta' }),
      !s.acik && resim('menu/kilit.png', 'zkilit'), kiriliyor && resim('menu/kilit.png', 'zkirik sol'), kiriliyor && resim('menu/kilit.png', 'zkirik sag'),
    ]));
    satir.dataset['z'] = String(s.z);
    return satir;
  };
  if (acik) kilidiKir(satirlar);

  const ana = el('button', { className: `zana z${secili}`, ariaExpanded: String(acik), ariaLabel: t('harita.zorlukSec'), onclick: () => ayarla(!acik) },
    ...govde(satirlar[secili - 1]!, [isaret('M5 9l7 7 7-7', 'zok')]));
  // Pencere yeniden çizilince klavye odağı kaybolmasın
  if (document.activeElement?.classList.contains('zana')) queueMicrotask(() => ana.focus({ preventScroll: true }));
  return el('div', { className: `zmenu${acik ? ' acik' : ''}`, stil: YERLER }, ana, el('div', { className: 'zliste' }, ...satirlar.map(satirCiz)));
}

window.addEventListener('pointerdown', (olay) => {
  if (acik && !(olay.target as Element).closest('.zmenu')) ayarla(false);
}, true);
window.addEventListener('keydown', (olay) => {
  if (!sonuncu || !kok()) return;
  const yon = olay.key === 'ArrowDown' ? 1 : olay.key === 'ArrowUp' ? -1 : 0;
  if (!acik) {
    if (!yon || !document.activeElement?.classList.contains('zana')) return;
    ayarla(true);
  } else if (yon) {
    const acikolanlar = sonuncu.satirlar.filter((s) => s.acik).map((s) => s.z);
    odak = acikolanlar[(acikolanlar.indexOf(odak) + yon + acikolanlar.length) % acikolanlar.length]!;
    odakla();
  } else if (olay.key === 'Enter' || olay.key === ' ') sonuncu.sec(odak);
  else if (olay.key === 'Escape') ayarla(false);
  else return;
  olay.preventDefault();
  olay.stopImmediatePropagation(); // Esc pencereyi değil listeyi kapatır
}, true);
