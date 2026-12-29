import { sayiYaz, type Cevir, type Dil } from '../../dil';
import { MATERYALLER, materyalKimligi, type Materyal } from '../../mantik/ekonomi';
import veri from '../../veri/esyalar.json';
import { el, materyalGorseli, resim } from './el';

const RENK: Record<Materyal, string> = { disli: '#9fb4d0', kristalMavi: '#4aa8ff', kristalMor: '#b460ff', veriKarti: '#46e0d0' };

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
      ...satir(t('kart.neIseYarar'), t(`materyalIse.${ad}`, { adet: veri.birlestirmeKristali.yerBasina })),
      ...satir(t('kart.nereden'), t(`materyalNereden.${ad}`))),
    el('div', { className: 'kdugmeler' }, git && el('button', { className: 'dugme ana kutu', onclick: git }, t(ad === 'disli' ? 'kart.desteklereGit' : 'kart.birlestirmeyeGit')),
      el('p', {}, t('kart.terfideSilinir'))));
}
