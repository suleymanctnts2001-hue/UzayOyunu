import type { Materyal } from '../../mantik/ekonomi';
import { gorselAdresi } from '../gorseller';

const MATERYAL: Record<Materyal, string> = {
  disli: 'disli', kristalMavi: 'kristal_mavi', kristalMor: 'kristal_mor',
  kartSiradisi: 'veri_karti_siradisi', kartNadir: 'veri_karti_nadir', kartEpik: 'veri_karti_epik', kartEfsanevi: 'veri_karti_efsanevi', kartKadim: 'veri_karti_kadim', kartKozmik: 'veri_karti_kozmik',
};
export const materyalGorseli = (ad: Materyal) => `materyal/${MATERYAL[ad]}.png`;

/** Görselin dosya adından materyali bulur. */
export const gorselinMateryali = (dosya: string) => (Object.keys(MATERYAL) as Materyal[]).find((ad) => MATERYAL[ad] === dosya);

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
export function resim(yol: string, sinif = ''): HTMLImageElement {
  const e = el('img', { src: gorselAdresi(yol), alt: '', className: sinif });
  if (yol.startsWith('materyal/')) e.dataset['kaynak'] = yol.slice(9, -4); // Üstüne gelince açıklaması çıkar, bkz. ipucu.ts
  return e;
}

/** Seviye elmasları: dolu, sıradaki (`acik` ise yeşil) ve boş, aralarında çizgi. */
export const elmaslar = (seviye: number, enCok: number, acik: boolean, sinif: string) => el('div', { className: `elmaslar ${sinif}` },
  ...Array.from({ length: enCok }, (_, i) => el('i', { className: i < seviye ? 'dolu' : i === seviye && acik ? 'sira' : '' })));

const NADIRLIK_TASI = ['siradan', 'sira_disi', 'nadir', 'epik', 'efsanevi', 'kadim', 'kozmik'];
export const nadirlikTasi = (nadirlik: number, sinif = 'ntas') => resim(`uretim/nadirlik/${NADIRLIK_TASI[nadirlik]}.png`, sinif);
export const makineGorseli = (hedef: number) => `uretim/makine_${NADIRLIK_TASI[hedef]}.png`;

const BASILI_BEKLEME = 350;
const BASILI_ARALIK = 70;
/**
 * Düğmeye tıklayınca bir kez, basılı tutunca bırakana ya da `islem` boş dönene kadar yineler.
 * Panel her seferinde yeniden çizildiği için bırakma düğmede değil pencerede dinlenir.
 */
export function basiliTut(islem: () => Promise<unknown>): Pick<HTMLButtonElement, 'onclick' | 'onpointerdown'> {
  let tekrarlandi = false;
  return {
    onclick: () => void (tekrarlandi || islem()),
    onpointerdown: (olay) => {
      if (olay.button !== 0) return;
      tekrarlandi = false;
      const birak = new AbortController();
      for (const ad of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(ad, () => birak.abort(), { signal: birak.signal });
      const yinele = async () => {
        if (birak.signal.aborted) return;
        tekrarlandi = true;
        if (await islem()) setTimeout(yinele, BASILI_ARALIK);
      };
      setTimeout(yinele, BASILI_BEKLEME);
    },
  };
}
