import { gorselAdresi } from '../gorseller';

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
