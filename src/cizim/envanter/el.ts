import type { Materyal } from '../../mantik/ekonomi';
import { gorselAdresi } from '../gorseller';

const MATERYAL: Record<Materyal, string> = {
  disli: 'disli', cevher1: 'cevher_1_hurda', cevher2: 'cevher_2_buzul', cevher3: 'cevher_3_kovan', cevher4: 'cevher_4_gunes',
  cevher5: 'cevher_5_bosluk', kristalMavi: 'kristal_mavi', kristalMor: 'kristal_mor', veriKarti: 'veri_karti',
};
export const materyalGorseli = (ad: Materyal) => `materyal/${MATERYAL[ad]}.png`;

export type Cocuk = Node | string | null | false;
export function el<K extends keyof HTMLElementTagNameMap>(
  etiket: K, ozellik: Partial<Omit<HTMLElementTagNameMap[K], 'style'>> & { stil?: string; esya?: string } = {}, ...cocuklar: Cocuk[]
): HTMLElementTagNameMap[K] {
  const { stil, esya, ...kalan } = ozellik;
  const e = Object.assign(document.createElement(etiket), kalan);
  if (stil) e.style.cssText = stil;
  if (esya) e.dataset['esya'] = esya; // Sürüklenebilir, bkz. surukle.ts
  e.append(...cocuklar.filter((c): c is Node | string => c !== null && c !== false));
  return e;
}
export const resim = (yol: string, sinif = '') => el('img', { src: gorselAdresi(yol), alt: '', className: sinif });
