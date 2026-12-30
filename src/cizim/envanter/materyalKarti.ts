import { terfiVar } from '../../mantik/reset';
import { sayiYaz, type Anahtar, type Cevir, type Dil } from '../../dil';
import { KARTLAR, kartMi, MATERYALLER, materyalKimligi, type Kart, type Materyal } from '../../mantik/ekonomi';
import veri from '../../veri/esyalar.json';
import { el, materyalGorseli, resim } from './el';

const RENK: Record<Materyal, string> = { disli: '#9fb4d0', kristalMavi: '#4aa8ff', kristalMor: '#b460ff', ...(Object.fromEntries(KARTLAR.map((ad, i) => [ad, veri.nadirlikler[i + 1]!.renk])) as Record<Kart, string>) };

export const iseYarar = (t: Cevir, ad: Materyal) => kartMi(ad)
  ? t('materyalIse.veriKarti', { nadirlik: t(`nadirlik.${veri.nadirlikler[KARTLAR.indexOf(ad) + 1]!.ad}` as Anahtar) })
  : t(`materyalIse.${ad}`, { adet: veri.birlestirmeKristali.yerBasina });
export const nereden = (t: Cevir, ad: Materyal) => t(`materyalNereden.${kartMi(ad) ? 'veriKarti' : ad}`);

export const materyalBul = (kimlik: string | null) => MATERYALLER.find((ad) => materyalKimligi(ad) === kimlik) ?? null;

/** Çantada seçilen materyalin kartı: adı, sayısı, ne işe yaradığı, nereden geldiği. Eşya kartının yerinde durur. */
export function materyalKarti(t: Cevir, dil: Dil, ad: Materyal, adet: number, git: (() => void) | null): HTMLElement {
  const satir = (baslik: string, yazi: string) => [el('b', {}, baslik), el('span', {}, yazi)];
  return el('div', { className: 'ekart mkart kutu', stil: `--c:${RENK[ad]};--r:${RENK[ad]}` },
    el('div', { className: 'kresim kutu ekutu' }, resim(materyalGorseli(ad))),
    el('h3', {}, t(`materyal.${ad}`)),
    el('p', { className: 'knadirlik' }, el('b', {}, t('kart.materyal').toLocaleUpperCase(dil))),
    el('div', { className: 'kguc' }, el('b', {}, sayiYaz(adet, dil)), el('span', {}, t('kart.elinde'))),
    el('div', { className: 'maciklama' },
      ...satir(t('kart.neIseYarar'), iseYarar(t, ad)),
      ...satir(t('kart.nereden'), nereden(t, ad))),
    el('div', { className: 'kdugmeler' }, git && el('button', { className: 'dugme ana kutu', onclick: git }, t(ad === 'disli' ? 'kart.desteklereGit' : 'kart.birlestirmeyeGit')),
      terfiVar() && el('p', {}, t('kart.terfideSilinir'))));
}
